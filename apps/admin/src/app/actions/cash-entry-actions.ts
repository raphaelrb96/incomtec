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
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (use YYYY-MM-DD).'),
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

function parseDateNoonLocal(dateIso: string): Timestamp {
  const [yearStr, monthStr, dayStr] = dateIso.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const dateObj = new Date(year, month - 1, day, 12, 0, 0);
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
    const entryTimestamp = parseDateNoonLocal(input.entryDate);
    const dueTimestamp = input.dueDate ? parseDateNoonLocal(input.dueDate) : null;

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
