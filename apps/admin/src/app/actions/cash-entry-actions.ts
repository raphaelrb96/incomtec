'use server';

import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { z } from 'zod';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import type {
  CashDirection,
  CashEntryCategory,
  CashEntryStatus,
  CashPaymentMethod,
  CostCenter,
} from '@/types/finance';

const ALLOWED_CASH_MUTATION_ROLES = new Set([
  'super_admin',
  'sub_admin',
  'financial_analyst',
]);

const createCashEntrySchema = z.object({
  idToken: z.string().min(10, 'Sessão inválida. Faça login novamente.'),
  direction: z.enum(['inflow', 'outflow']),
  description: z.string().trim().min(2, 'Informe uma descrição válida.').max(180),
  amount: z.number().positive('O valor deve ser maior que zero.'),
  category: z.string().min(1, 'Selecione uma categoria contábil.'),
  costCenter: z.string().optional(),
  paymentMethod: z.enum([
    'pix',
    'boleto',
    'transferencia',
    'cartao_credito',
    'cartao_debito',
    'debito_automatico',
    'dinheiro',
    'outro',
  ]),
  status: z.enum(['paid', 'pending']),
  entryDate: z
    .string()
    .regex(
      /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/,
      'Data/hora inválida (use YYYY-MM-DDTHH:mm).'
    ),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal('')),
  counterparty: z.string().trim().max(160).optional(),
  relatedOrderNumber: z.string().trim().max(60).optional(),
  invoiceOrDocNumber: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(600).optional(),
});

export type CreateCashEntryInput = z.infer<typeof createCashEntrySchema>;

export interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

function parseDateTimeLocal(dateInput: string): Timestamp {
  const [datePart, timePart] = dateInput.split('T');
  const [yearStr, monthStr, dayStr] = datePart.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  let hour = 12;
  let minute = 0;
  if (timePart) {
    const [hStr, mStr] = timePart.split(':');
    hour = Number(hStr);
    minute = Number(mStr);
  }

  const dateObj = new Date(year, month - 1, day, hour, minute, 0);
  return Timestamp.fromDate(dateObj);
}

async function authenticateFinancialOperator(idToken: string) {
  const auth = getAdminAuth();
  const db = getAdminDb();

  const decoded = await auth.verifyIdToken(idToken);
  const userSnap = await db.collection('users').doc(decoded.uid).get();
  const userData = userSnap.exists ? userSnap.data() : null;

  const role = String(userData?.role || decoded.role || '');
  const isActive = userData ? userData.isActive !== false : true;

  if (!isActive || !ALLOWED_CASH_MUTATION_ROLES.has(role)) {
    throw new Error(
      'Permissão insuficiente. Apenas Super Admin, Sub-Admin ou Analista Financeiro podem alterar o Controle de Caixa.'
    );
  }

  return {
    uid: decoded.uid,
    displayName: String(
      userData?.displayName || decoded.name || decoded.email || 'Operador'
    ),
    role,
  };
}

export async function createCashEntryAction(
  rawInput: CreateCashEntryInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = createCashEntrySchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || 'Dados inválidos para lançamento.',
      };
    }

    const input = parsed.data;
    const actor = await authenticateFinancialOperator(input.idToken);
    const db = getAdminDb();

    const docRef = db.collection('cashEntries').doc();
    const entryTimestamp = parseDateTimeLocal(input.entryDate);
    const dueTimestamp = input.dueDate ? parseDateTimeLocal(input.dueDate) : null;

    const payload = {
      id: docRef.id,
      direction: input.direction as CashDirection,
      description: input.description,
      amount: Number(input.amount.toFixed(2)),
      category: input.category as CashEntryCategory,
      costCenter: (input.costCenter || 'administrativo') as CostCenter,
      paymentMethod: input.paymentMethod as CashPaymentMethod,
      status: input.status as CashEntryStatus,
      entryDate: entryTimestamp,
      paidAt: input.status === 'paid' ? entryTimestamp : null,
      dueDate: dueTimestamp,
      counterparty: input.counterparty || '',
      relatedOrderNumber: input.relatedOrderNumber || '',
      invoiceOrDocNumber: input.invoiceOrDocNumber || '',
      notes: input.notes || '',
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    const auditRef = db.collection('auditLogs').doc();
    const batch = db.batch();
    batch.set(docRef, payload);
    batch.set(auditRef, {
      actor: actor.displayName,
      actorUid: actor.uid,
      role: actor.role,
      action: input.direction === 'inflow' ? 'cash_inflow_create' : 'cash_outflow_create',
      entity: 'cashEntries',
      entityId: docRef.id,
      summary: `${input.direction === 'inflow' ? 'Entrada' : 'Saída'} registrada: ${input.description} (R$ ${input.amount.toFixed(2)})`,
      severity: 'info',
      unread: false,
      href: '/controle-de-caixa/movimentacoes',
      after: {
        direction: input.direction,
        description: input.description,
        amount: payload.amount,
        category: input.category,
        status: input.status,
      },
      createdAt: FieldValue.serverTimestamp(),
      createdAtLabel: new Date().toLocaleString('pt-BR'),
    });

    await batch.commit();

    return { success: true, data: { id: docRef.id } };
  } catch (err) {
    console.error('[createCashEntryAction] erro:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Falha ao registrar lançamento no caixa.',
    };
  }
}

export async function updateCashEntryAction(
  rawInput: CreateCashEntryInput & { entryId: string }
): Promise<ActionResult> {
  try {
    if (!rawInput.entryId) {
      return { success: false, error: 'ID do lançamento é obrigatório.' };
    }
    const parsed = createCashEntrySchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || 'Dados inválidos para atualização.',
      };
    }

    const input = parsed.data;
    const actor = await authenticateFinancialOperator(input.idToken);
    const db = getAdminDb();

    const docRef = db.collection('cashEntries').doc(rawInput.entryId);
    const snap = await docRef.get();
    if (!snap.exists) {
      return { success: false, error: 'Lançamento não encontrado.' };
    }

    const current = snap.data() || {};
    const entryTimestamp = parseDateTimeLocal(input.entryDate);
    const dueTimestamp = input.dueDate ? parseDateTimeLocal(input.dueDate) : null;

    const updates = {
      direction: input.direction as CashDirection,
      description: input.description,
      amount: Number(input.amount.toFixed(2)),
      category: input.category as CashEntryCategory,
      costCenter: (input.costCenter || 'administrativo') as CostCenter,
      paymentMethod: input.paymentMethod as CashPaymentMethod,
      status: input.status as CashEntryStatus,
      entryDate: entryTimestamp,
      paidAt: input.status === 'paid' ? entryTimestamp : null,
      dueDate: dueTimestamp,
      counterparty: input.counterparty || '',
      relatedOrderNumber: input.relatedOrderNumber || '',
      invoiceOrDocNumber: input.invoiceOrDocNumber || '',
      notes: input.notes || '',
      updatedAt: FieldValue.serverTimestamp(),
    };

    const auditRef = db.collection('auditLogs').doc();
    const batch = db.batch();
    batch.update(docRef, updates);
    batch.set(auditRef, {
      actor: actor.displayName,
      actorUid: actor.uid,
      role: actor.role,
      action: 'update',
      entity: 'cashEntries',
      entityId: rawInput.entryId,
      summary: `Lançamento atualizado: "${input.description}" (R$ ${updates.amount.toFixed(2)})`,
      severity: 'info',
      unread: false,
      href: `/controle-de-caixa/movimentacoes?edit=${rawInput.entryId}`,
      before: {
        direction: current.direction,
        description: current.description,
        amount: current.amount,
        category: current.category,
        status: current.status,
      },
      after: {
        direction: updates.direction,
        description: updates.description,
        amount: updates.amount,
        category: updates.category,
        status: updates.status,
      },
      createdAt: FieldValue.serverTimestamp(),
      createdAtLabel: new Date().toLocaleString('pt-BR'),
    });

    await batch.commit();
    return { success: true };
  } catch (err) {
    console.error('[updateCashEntryAction] erro:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Falha ao atualizar lançamento.',
    };
  }
}

export async function updateCashEntryStatusAction(input: {
  idToken: string;
  entryId: string;
  status: CashEntryStatus;
}): Promise<ActionResult> {
  try {
    if (!input.entryId) {
      return { success: false, error: 'ID do lançamento é obrigatório.' };
    }
    const actor = await authenticateFinancialOperator(input.idToken);
    const db = getAdminDb();

    const docRef = db.collection('cashEntries').doc(input.entryId);
    const snap = await docRef.get();
    if (!snap.exists) {
      return { success: false, error: 'Lançamento não encontrado.' };
    }

    const current = snap.data() || {};
    const auditRef = db.collection('auditLogs').doc();
    const batch = db.batch();

    batch.update(docRef, {
      status: input.status,
      paidAt: input.status === 'paid' ? FieldValue.serverTimestamp() : null,
      updatedAt: FieldValue.serverTimestamp(),
    });

    batch.set(auditRef, {
      actor: actor.displayName,
      actorUid: actor.uid,
      role: actor.role,
      action: 'status_change',
      entity: 'cashEntries',
      entityId: input.entryId,
      summary: `Status do lançamento "${current.description || input.entryId}" alterado para ${input.status === 'paid' ? 'Liquidado' : 'Pendente'}`,
      severity: 'info',
      unread: false,
      href: '/controle-de-caixa/movimentacoes',
      before: { status: current.status },
      after: { status: input.status },
      createdAt: FieldValue.serverTimestamp(),
      createdAtLabel: new Date().toLocaleString('pt-BR'),
    });

    await batch.commit();
    return { success: true };
  } catch (err) {
    console.error('[updateCashEntryStatusAction] erro:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Falha ao atualizar status.',
    };
  }
}

export async function deleteCashEntryAction(input: {
  idToken: string;
  entryId: string;
}): Promise<ActionResult> {
  try {
    if (!input.entryId) {
      return { success: false, error: 'ID do lançamento é obrigatório.' };
    }
    const actor = await authenticateFinancialOperator(input.idToken);
    const db = getAdminDb();

    const docRef = db.collection('cashEntries').doc(input.entryId);
    const snap = await docRef.get();
    if (!snap.exists) {
      return { success: false, error: 'Lançamento não encontrado.' };
    }

    const current = snap.data() || {};
    const auditRef = db.collection('auditLogs').doc();
    const batch = db.batch();

    batch.delete(docRef);
    batch.set(auditRef, {
      actor: actor.displayName,
      actorUid: actor.uid,
      role: actor.role,
      action: 'cash_entry_delete',
      entity: 'cashEntries',
      entityId: input.entryId,
      summary: `Lançamento removido do Controle de Caixa: "${current.description || input.entryId}" (R$ ${Number(current.amount || 0).toFixed(2)})`,
      severity: 'warning',
      unread: true,
      href: '/controle-de-caixa/movimentacoes',
      before: {
        direction: current.direction,
        description: current.description,
        amount: current.amount,
        category: current.category,
        status: current.status,
      },
      createdAt: FieldValue.serverTimestamp(),
      createdAtLabel: new Date().toLocaleString('pt-BR'),
    });

    await batch.commit();
    return { success: true };
  } catch (err) {
    console.error('[deleteCashEntryAction] erro:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Falha ao excluir lançamento.',
    };
  }
}

const recordOrderPaymentSchema = z.object({
  idToken: z.string().min(10, 'Sessão inválida. Faça login novamente.'),
  orderId: z.string().min(1, 'ID do pedido é obrigatório.'),
});

function mapOrderPaymentMethodToCash(raw?: unknown): CashPaymentMethod {
  const normalized = String(raw || '').toLowerCase().trim();
  if (normalized === 'pix' || normalized.includes('pix')) return 'pix';
  if (
    normalized === 'bank_slip' ||
    normalized === 'b2b_credit_invoice' ||
    normalized.includes('boleto') ||
    normalized.includes('faturad')
  ) {
    return 'boleto';
  }
  if (
    normalized === 'wire_transfer' ||
    normalized.includes('transfer') ||
    normalized.includes('ted') ||
    normalized.includes('doc')
  ) {
    return 'transferencia';
  }
  if (
    normalized === 'credit_card' ||
    normalized.includes('cart') ||
    normalized.includes('crédito') ||
    normalized.includes('credito')
  ) {
    return 'cartao_credito';
  }
  return 'outro';
}

export async function recordOrderPaymentInCashAction(input: {
  idToken: string;
  orderId: string;
}): Promise<
  ActionResult<{
    alreadyRecorded: boolean;
    cashEntryId: string;
    amount: number;
  }>
> {
  try {
    const parsed = recordOrderPaymentSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || 'Dados inválidos.',
      };
    }

    const { idToken, orderId } = parsed.data;
    const actor = await authenticateFinancialOperator(idToken);
    const db = getAdminDb();

    const orderRef = db.collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
      return { success: false, error: 'Pedido não encontrado no Firestore.' };
    }

    const orderData = orderSnap.data() || {};
    const amount = Number(orderData.grandTotal ?? orderData.total ?? 0);
    if (!(amount > 0)) {
      return {
        success: false,
        error: 'O pedido não possui valor válido (grandTotal > 0) para lançar no caixa.',
      };
    }

    const orderNumber = String(orderData.orderNumber || orderId);
    const companyName = String(orderData.companyName || 'Cliente B2B');
    const existingCashEntryId =
      typeof orderData.cashEntryId === 'string' && orderData.cashEntryId
        ? orderData.cashEntryId
        : null;

    let duplicatedId = existingCashEntryId;
    if (!duplicatedId) {
      const existingSnap = await db
        .collection('cashEntries')
        .where('relatedOrderId', '==', orderId)
        .limit(1)
        .get();
      if (!existingSnap.empty) {
        duplicatedId = existingSnap.docs[0].id;
      }
    }

    if (duplicatedId) {
      const patch: Record<string, unknown> = {
        paymentStatus: 'paid',
        cashEntryId: duplicatedId,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (orderData.status === 'pending_payment') {
        patch.status = 'payment_approved';
      }
      if (!orderData.paidAt) {
        patch.paidAt = FieldValue.serverTimestamp();
      }
      await orderRef.update(patch);
      return {
        success: true,
        data: {
          alreadyRecorded: true,
          cashEntryId: duplicatedId,
          amount,
        },
      };
    }

    const paymentMethod = mapOrderPaymentMethodToCash(orderData.paymentMethod);
    const cashEntryRef = db.collection('cashEntries').doc();
    const auditRef = db.collection('auditLogs').doc();
    const now = Timestamp.now();
    const batch = db.batch();

    batch.set(cashEntryRef, {
      direction: 'inflow' satisfies CashDirection,
      description: `Recebimento Pedido ${orderNumber} — ${companyName}`,
      amount,
      category: 'venda_pedido' satisfies CashEntryCategory,
      costCenter: 'comercial' satisfies CostCenter,
      paymentMethod,
      status: 'paid' satisfies CashEntryStatus,
      entryDate: now,
      paidAt: FieldValue.serverTimestamp(),
      counterparty: companyName,
      relatedOrderId: orderId,
      relatedOrderNumber: orderNumber,
      notes: `Lançamento automático ao definir o pedido ${orderNumber} como pago.`,
      createdBy: actor.uid,
      createdByName: actor.displayName,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const orderUpdate: Record<string, unknown> = {
      paymentStatus: 'paid',
      paidAt: FieldValue.serverTimestamp(),
      cashEntryId: cashEntryRef.id,
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (orderData.status === 'pending_payment') {
      orderUpdate.status = 'payment_approved';
    }
    batch.update(orderRef, orderUpdate);

    batch.set(auditRef, {
      actor: actor.displayName,
      actorUid: actor.uid,
      role: actor.role,
      action: 'order_payment_recorded_in_cash',
      entity: 'orders',
      entityId: orderId,
      summary: `Pedido ${orderNumber} marcado como pago e lançado no Caixa (+R$ ${amount.toFixed(2)})`,
      severity: 'info',
      unread: true,
      href: `/pedidos/${orderId}`,
      after: {
        cashEntryId: cashEntryRef.id,
        amount,
        paymentStatus: 'paid',
        paymentMethod,
      },
      createdAt: FieldValue.serverTimestamp(),
      createdAtLabel: new Date().toLocaleString('pt-BR'),
    });

    await batch.commit();

    return {
      success: true,
      data: {
        alreadyRecorded: false,
        cashEntryId: cashEntryRef.id,
        amount,
      },
    };
  } catch (err) {
    console.error('[recordOrderPaymentInCashAction] erro:', err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : 'Falha ao registrar pagamento do pedido no caixa.',
    };
  }
}
