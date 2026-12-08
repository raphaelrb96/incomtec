import type {
  CashDirection,
  CashEntry,
  CashEntryCategory,
  CashEntryStatus,
  CashPaymentMethod,
  CostCenter,
  InflowCategory,
  OutflowCategory,
} from '@/types/finance';

export type DateFilterPreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | 'this_month'
  | '30d'
  | '90d'
  | '1y'
  | 'custom';

export interface DateRangeFilter {
  preset: DateFilterPreset;
  customStart?: string; // YYYY-MM-DD
  customEnd?: string;   // YYYY-MM-DD
}

export interface CategoryMeta {
  key: CashEntryCategory;
  label: string;
  shortLabel: string;
  color: string;
  direction: CashDirection;
  nature: 'investment' | 'expense' | 'operating_inflow' | 'non_operating_inflow';
}

export const OUTFLOW_CATEGORY_META: Record<OutflowCategory, CategoryMeta> = {
  cmv_fornecedores: {
    key: 'cmv_fornecedores',
    label: 'Mercadorias, Reposição CD & OCs Fornecedores',
    shortLabel: 'OCs / Estoque (CMV)',
    color: '#3b82f6',
    direction: 'outflow',
    nature: 'investment',
  },
  marketing_aquisicao: {
    key: 'marketing_aquisicao',
    label: 'Marketing B2B, Google Ads & Prospecção',
    shortLabel: 'Marketing & Ads',
    color: '#8b5cf6',
    direction: 'outflow',
    nature: 'investment',
  },
  pessoal_folha: {
    key: 'pessoal_folha',
    label: 'Folha, Engenharia & Encargos',
    shortLabel: 'Pessoal & Encargos',
    color: '#10b981',
    direction: 'outflow',
    nature: 'expense',
  },
  comissoes_vendas: {
    key: 'comissoes_vendas',
    label: 'Comissões Comerciais Pagas',
    shortLabel: 'Comissões Pagas',
    color: '#9b111e',
    direction: 'outflow',
    nature: 'expense',
  },
  ocupacao_cd: {
    key: 'ocupacao_cd',
    label: 'Ocupação & Infraestrutura (CD, Energia, Cloud)',
    shortLabel: 'Ocupação & Infra',
    color: '#eab308',
    direction: 'outflow',
    nature: 'expense',
  },
  logistica_fretes: {
    key: 'logistica_fretes',
    label: 'Transportadoras, Fretes CIF & Embalagens',
    shortLabel: 'Fretes & Logística',
    color: '#06b6d4',
    direction: 'outflow',
    nature: 'expense',
  },
  impostos_tributos: {
    key: 'impostos_tributos',
    label: 'Impostos & Guias (ICMS, ST, IPI, DAS, PIS/COFINS)',
    shortLabel: 'Impostos & Guias',
    color: '#ec4899',
    direction: 'outflow',
    nature: 'expense',
  },
  taxas_financeiras: {
    key: 'taxas_financeiras',
    label: 'Tarifas Bancárias, Boletos, Gateway & Antecipação',
    shortLabel: 'Taxas Financeiras',
    color: '#f97316',
    direction: 'outflow',
    nature: 'expense',
  },
  devolucoes_rma: {
    key: 'devolucoes_rma',
    label: 'Devoluções (RMA), Garantias & Estornos',
    shortLabel: 'RMA & Estornos',
    color: '#ef4444',
    direction: 'outflow',
    nature: 'expense',
  },
  pro_labore_socios: {
    key: 'pro_labore_socios',
    label: 'Pró-Labore & Retiradas Sócios',
    shortLabel: 'Pró-Labore / Sócios',
    color: '#6366f1',
    direction: 'outflow',
    nature: 'expense',
  },
  outros_operacionais: {
    key: 'outros_operacionais',
    label: 'Softwares (ERP/IA), Manutenção & Outros',
    shortLabel: 'Outros Operacionais',
    color: '#64748b',
    direction: 'outflow',
    nature: 'expense',
  },
};

export const INFLOW_CATEGORY_META: Record<InflowCategory, CategoryMeta> = {
  aporte_socios: {
    key: 'aporte_socios',
    label: 'Aporte de Sócios / Capital Próprio',
    shortLabel: 'Aporte de Sócios',
    color: '#10b981',
    direction: 'inflow',
    nature: 'non_operating_inflow',
  },
  capital_giro: {
    key: 'capital_giro',
    label: 'Capital de Giro / Empréstimo / Linha de Crédito',
    shortLabel: 'Capital de Giro',
    color: '#14b8a6',
    direction: 'inflow',
    nature: 'non_operating_inflow',
  },
  reembolso_fornecedor: {
    key: 'reembolso_fornecedor',
    label: 'Reembolso / Crédito de Fornecedor',
    shortLabel: 'Reembolso Fornecedor',
    color: '#22c55e',
    direction: 'inflow',
    nature: 'operating_inflow',
  },
  rendimentos_financeiros: {
    key: 'rendimentos_financeiros',
    label: 'Rendimentos Financeiros & Juros Recebidos',
    shortLabel: 'Rendimentos',
    color: '#84cc16',
    direction: 'inflow',
    nature: 'operating_inflow',
  },
  venda_pedido: {
    key: 'venda_pedido',
    label: 'Recebimento de Pedido / Venda B2B',
    shortLabel: 'Venda Pedido',
    color: '#10b981',
    direction: 'inflow',
    nature: 'operating_inflow',
  },
  receita_avulsa: {
    key: 'receita_avulsa',
    label: 'Receita Avulsa / Serviços Técnicos',
    shortLabel: 'Receita Avulsa',
    color: '#06b6d4',
    direction: 'inflow',
    nature: 'operating_inflow',
  },
  outros_recebimentos: {
    key: 'outros_recebimentos',
    label: 'Outras Entradas em Caixa',
    shortLabel: 'Outras Entradas',
    color: '#38bdf8',
    direction: 'inflow',
    nature: 'operating_inflow',
  },
};

export const ALL_CATEGORY_META: Record<CashEntryCategory, CategoryMeta> = {
  ...OUTFLOW_CATEGORY_META,
  ...INFLOW_CATEGORY_META,
};

export const PAYMENT_METHOD_LABELS: Record<CashPaymentMethod, string> = {
  pix: 'PIX',
  boleto: 'Boleto Bancário',
  transferencia: 'Transferência / TED',
  cartao_credito: 'Cartão Corporativo',
  cartao_debito: 'Cartão de Débito',
  debito_automatico: 'Débito Automático',
  dinheiro: 'Dinheiro em Espécie',
  outro: 'Outro',
};

export const COST_CENTER_LABELS: Record<CostCenter, string> = {
  compras: 'Compras & Estoque',
  logistica_cd: 'Logística & CD',
  comercial: 'Comercial & Vendas',
  engenharia: 'Engenharia de Aplicação',
  marketing: 'Marketing & Aquisição',
  administrativo: 'Administrativo & Fiscal',
  societario: 'Societário & Financeiro',
};

export function isInvestmentCategory(category: string): boolean {
  return category === 'cmv_fornecedores' || category === 'marketing_aquisicao';
}

export function isNonOperatingInflowCategory(category: string): boolean {
  return category === 'aporte_socios' || category === 'capital_giro';
}

export function formatSignedCurrency(val: number): string {
  const abs = Math.abs(val);
  const formatted = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(abs);
  if (val > 0) return `+ ${formatted}`;
  if (val < 0) return `- ${formatted}`;
  return formatted;
}

export function parseFirestoreDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val;
  }
  if (typeof val === 'object' && val !== null) {
    const maybeTs = val as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') {
      const d = maybeTs.toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof maybeTs.seconds === 'number') {
      const d = new Date(maybeTs.seconds * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    // Formato DD/MM/YYYY ou DD/MM/YYYY, HH:mm
    const brMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (brMatch) {
      const day = Number(brMatch[1]);
      const month = Number(brMatch[2]);
      const year = Number(brMatch[3]);
      const d = new Date(year, month - 1, day, 12, 0, 0);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const isoDateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoDateOnly) {
      const d = new Date(
        Number(isoDateOnly[1]),
        Number(isoDateOnly[2]) - 1,
        Number(isoDateOnly[3]),
        12,
        0,
        0
      );
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export function resolveDateRangeBounds(filter: DateRangeFilter): { start: Date; end: Date } {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  switch (filter.preset) {
    case 'today':
      return { start: startOfToday, end: endOfToday };
    case 'yesterday': {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 1);
      const e = new Date(endOfToday);
      e.setDate(e.getDate() - 1);
      return { start: s, end: e };
    }
    case '7d': {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 6);
      return { start: s, end: endOfToday };
    }
    case 'this_month': {
      const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      return { start: s, end: endOfToday };
    }
    case '30d': {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 29);
      return { start: s, end: endOfToday };
    }
    case '90d': {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 89);
      return { start: s, end: endOfToday };
    }
    case '1y': {
      const s = new Date(startOfToday);
      s.setDate(s.getDate() - 364);
      return { start: s, end: endOfToday };
    }
    case 'custom': {
      const s = filter.customStart
        ? parseFirestoreDate(filter.customStart) ?? startOfToday
        : startOfToday;
      const e = filter.customEnd
        ? parseFirestoreDate(filter.customEnd) ?? endOfToday
        : endOfToday;
      const startBound = new Date(s.getFullYear(), s.getMonth(), s.getDate(), 0, 0, 0, 0);
      const endBound = new Date(e.getFullYear(), e.getMonth(), e.getDate(), 23, 59, 59, 999);
      return { start: startBound, end: endBound };
    }
  }
}

export function isDateInRange(date: Date | null, filter: DateRangeFilter): boolean {
  if (!date) return false;
  const { start, end } = resolveDateRangeBounds(filter);
  return date.getTime() >= start.getTime() && date.getTime() <= end.getTime();
}

export function getAutoTimeScale(filter: DateRangeFilter): 'hour' | 'day' | 'month' {
  if (filter.preset === 'today' || filter.preset === 'yesterday') return 'hour';
  if (filter.preset === '1y') return 'month';
  if (filter.preset === 'custom') {
    const { start, end } = resolveDateRangeBounds(filter);
    const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays <= 1) return 'hour';
    if (diffDays > 90) return 'month';
  }
  return 'day';
}

export function getTimelineKeyAndLabel(
  d: Date,
  scale: 'hour' | 'day' | 'month'
): { key: string; label: string } {
  if (scale === 'hour') {
    const hh = String(d.getHours()).padStart(2, '0');
    return { key: `${hh}h`, label: `${hh}:00` };
  }
  if (scale === 'month') {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const monthNames = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    return {
      key: `${yyyy}-${mm}`,
      label: `${monthNames[d.getMonth()]}/${String(yyyy).slice(-2)}`,
    };
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return { key: `${yyyy}-${mm}-${dd}`, label: `${dd}/${mm}` };
}

export interface RawOrderDoc {
  id: string;
  orderNumber?: string;
  code?: string;
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  payment?: string;
  grandTotal?: number;
  total?: number;
  subtotal?: number;
  discountTotal?: number;
  shippingCost?: number;
  taxTotal?: number;
  createdAt?: unknown;
  paidAt?: unknown;
  updatedAt?: unknown;
  date?: string;
  createdAtLabel?: string;
  items?: Array<{
    quantity?: number;
    unitPrice?: number;
    unitCost?: number;
    cmvTotal?: number;
    cmv?: number;
  }>;
}

export interface RawFinanceDoc {
  id: string;
  type?: string;
  walletBalance?: number;
  orderId?: string;
  orderNumber?: string;
  status?: string;
  amount?: number;
  amountReceived?: number;
  paidDate?: unknown;
  dueDate?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  commissionAmount?: number;
  isPaid?: boolean;
  paidAt?: unknown;
}

export interface RealizedSaleInflow {
  id: string;
  source: 'receivable' | 'order';
  date: Date;
  grossAmount: number;
  taxAmount: number;
  shippingAmount: number;
  cmvAmount: number;
  hasCostData: boolean;
  orderRef: string;
}

const EXCLUDED_ORDER_STATUSES = new Set([
  'cancelled',
  'rma_returned',
  'cancelado',
  'devolvido',
]);

function extractOrderTotals(order: RawOrderDoc) {
  const items = Array.isArray(order.items) ? order.items : [];
  let itemsSubtotal = 0;
  let orderCmv = 0;
  let hasCostData = false;

  for (const item of items) {
    const qty = Number(item.quantity || 1);
    const unitPrice = Number(item.unitPrice || 0);
    itemsSubtotal += unitPrice * qty;

    if (typeof item.cmvTotal === 'number' && item.cmvTotal > 0) {
      orderCmv += item.cmvTotal;
      hasCostData = true;
    } else {
      const unitCost = Number(item.unitCost ?? item.cmv ?? 0);
      if (unitCost > 0) {
        orderCmv += unitCost * qty;
        hasCostData = true;
      }
    }
  }

  const discount = Number(order.discountTotal || 0);
  const shipping = Number(order.shippingCost || 0);
  const tax = Number(order.taxTotal || 0);
  const rawTotal = Number(order.grandTotal ?? order.total ?? 0);
  const gross = rawTotal > 0 ? rawTotal : Math.max(itemsSubtotal - discount + shipping + tax, 0);

  return { gross, tax, shipping, orderCmv, hasCostData };
}

function isOrderDirectlyPaid(order: RawOrderDoc): boolean {
  const st = String(order.status || '').trim().toLowerCase();
  if (EXCLUDED_ORDER_STATUSES.has(st)) return false;

  if (order.paymentStatus) {
    return order.paymentStatus === 'paid';
  }

  // Fallback para pedidos legados do checkout sem paymentStatus explícito
  const payLabel = String(order.paymentMethod || order.payment || '').toLowerCase();
  const isInstant = payLabel.includes('pix') || payLabel.includes('cartão') || payLabel.includes('cartao');
  return isInstant && st !== 'pending_payment' && st !== 'aguardando pagamento';
}

export function extractRealizedSalesInflows(
  orders: RawOrderDoc[],
  financeDocs: RawFinanceDoc[]
): RealizedSaleInflow[] {
  const ordersById = new Map<string, RawOrderDoc>();
  const ordersByNumber = new Map<string, RawOrderDoc>();

  for (const ord of orders) {
    if (ord.id) ordersById.set(ord.id, ord);
    const num = String(ord.orderNumber || ord.code || '').trim();
    if (num) ordersByNumber.set(num, ord);
  }

  const inflows: RealizedSaleInflow[] = [];
  const coveredOrderKeys = new Set<string>();

  // 1. Títulos de Contas a Receber efetivamente liquidados em 'finance'
  for (const doc of financeDocs) {
    if (doc.type === 'commission' || doc.type === 'cashflow') continue;
    if (typeof doc.walletBalance === 'number') continue; // Carteira do cliente B2B
    if (doc.status !== 'paid') continue;

    const paidDate =
      parseFirestoreDate(doc.paidDate) ??
      parseFirestoreDate(doc.updatedAt) ??
      parseFirestoreDate(doc.createdAt) ??
      parseFirestoreDate(doc.dueDate);

    if (!paidDate) continue;

    const amount = Number(doc.amountReceived ?? doc.amount ?? 0);
    if (amount <= 0) continue;

    const linkedOrder =
      (doc.orderId ? ordersById.get(doc.orderId) : undefined) ??
      (doc.orderNumber ? ordersByNumber.get(String(doc.orderNumber).trim()) : undefined);

    if (doc.orderId) coveredOrderKeys.add(doc.orderId);
    if (doc.orderNumber) coveredOrderKeys.add(String(doc.orderNumber).trim());
    if (linkedOrder?.id) coveredOrderKeys.add(linkedOrder.id);

    let taxAmount = 0;
    let shippingAmount = 0;
    let cmvAmount = 0;
    let hasCostData = false;

    if (linkedOrder) {
      const ordTotals = extractOrderTotals(linkedOrder);
      const ratio = ordTotals.gross > 0 ? Math.min(amount / ordTotals.gross, 1) : 1;
      taxAmount = ordTotals.tax * ratio;
      shippingAmount = ordTotals.shipping * ratio;
      cmvAmount = ordTotals.orderCmv * ratio;
      hasCostData = ordTotals.hasCostData;
    }

    inflows.push({
      id: `rec_${doc.id}`,
      source: 'receivable',
      date: paidDate,
      grossAmount: amount,
      taxAmount,
      shippingAmount,
      cmvAmount,
      hasCostData,
      orderRef: String(doc.orderNumber || doc.orderId || doc.id),
    });
  }

  // 2. Pedidos pagos diretamente (Pix / Cartão / À vista) ainda sem título liquidado em 'finance'
  for (const ord of orders) {
    const orderNum = String(ord.orderNumber || ord.code || '').trim();
    if (coveredOrderKeys.has(ord.id) || (orderNum && coveredOrderKeys.has(orderNum))) {
      continue;
    }
    if (!isOrderDirectlyPaid(ord)) continue;

    const paidDate =
      parseFirestoreDate(ord.paidAt) ??
      parseFirestoreDate(ord.createdAt) ??
      parseFirestoreDate(ord.createdAtLabel) ??
      parseFirestoreDate(ord.date) ??
      parseFirestoreDate(ord.updatedAt);

    if (!paidDate) continue;

    const totals = extractOrderTotals(ord);
    if (totals.gross <= 0) continue;

    inflows.push({
      id: `ord_${ord.id}`,
      source: 'order',
      date: paidDate,
      grossAmount: totals.gross,
      taxAmount: totals.tax,
      shippingAmount: totals.shipping,
      cmvAmount: totals.orderCmv,
      hasCostData: totals.hasCostData,
      orderRef: orderNum || ord.id,
    });
  }

  return inflows;
}

export interface NormalizedCashEntry {
  id: string;
  direction: CashDirection;
  description: string;
  amount: number;
  category: CashEntryCategory;
  costCenter: CostCenter;
  paymentMethod: CashPaymentMethod;
  status: CashEntryStatus;
  entryDate: Date;
  dueDate: Date | null;
  counterparty: string;
  relatedOrderNumber: string;
  invoiceOrDocNumber: string;
  notes: string;
  createdByName: string;
}

export function normalizeCashEntry(raw: Partial<CashEntry> & { id: string }): NormalizedCashEntry {
  const entryDate =
    parseFirestoreDate(raw.entryDate) ??
    parseFirestoreDate(raw.createdAt) ??
    new Date();

  const dueDate = parseFirestoreDate(raw.dueDate);

  return {
    id: raw.id,
    direction: raw.direction === 'inflow' ? 'inflow' : 'outflow',
    description: String(raw.description || 'Lançamento sem descrição'),
    amount: Number(raw.amount || 0),
    category: (raw.category ||
      (raw.direction === 'inflow' ? 'outros_recebimentos' : 'outros_operacionais')) as CashEntryCategory,
    costCenter: (raw.costCenter || 'administrativo') as CostCenter,
    paymentMethod: (raw.paymentMethod || 'pix') as CashPaymentMethod,
    status: raw.status === 'pending' ? 'pending' : 'paid',
    entryDate,
    dueDate,
    counterparty: String(raw.counterparty || ''),
    relatedOrderNumber: String(raw.relatedOrderNumber || ''),
    invoiceOrDocNumber: String(raw.invoiceOrDocNumber || ''),
    notes: String(raw.notes || ''),
    createdByName: String(raw.createdByName || 'Operador'),
  };
}

export interface CashControlMetrics {
  // Entradas
  salesCashInflows: number;
  salesCount: number;
  salesMissingCostCount: number;
  avgTicketPaid: number;
  manualInflowsPaid: number;
  manualInflowsPending: number;
  nonOperatingInflowsPaid: number; // Aportes + Capital de Giro
  operatingManualInflowsPaid: number; // Reembolsos + Rendimentos + Avulsos
  totalCashInflows: number; // Vendas Liquidadas + Entradas Manuais Recebidas

  // Saídas & Naturezas
  paidOutflows: number;
  pendingOutflows: number;
  totalRegisteredOutflows: number;
  totalInvestments: number;
  cmvFornecedoresManual: number;
  marketingManual: number;
  totalDespesas: number;
  categoryTotals: Record<string, number>;

  // Raio-X B2B
  ordersTaxesSum: number;
  impostosManual: number;
  totalTaxesOutflow: number;
  commissionsPaidInFinance: number;
  commissionsManual: number;
  totalCommissionsOutflow: number;
  ordersShippingSum: number;
  logisticaManual: number;
  totalLogisticsOutflow: number;
  ordersItemsCmvSum: number;

  // Lucro & Caixa
  grossProfit: number;
  grossMargin: number;
  netProfit: number;
  netMargin: number;
  cashFlowBalance: number; // Saldo Real: Entradas Totais Recebidas - Saídas Pagas
  cashFlowCommitted: number; // Entradas Totais - Total Saídas Registradas (Pagas + Pendentes)
  cashFlowMargin: number;

  // Estratégicos
  breakEvenTarget: number;
  isBreakEvenAchieved: boolean;
  breakEvenProgress: number;
  breakEvenDistance: number;
  marketingRoas: number | null;
  cmvRoas: number | null;
  structuralExpenseRatio: number;
  diagnostic: {
    level: 'healthy' | 'warning' | 'danger';
    title: string;
    description: string;
  };
}

export function computeCashControlMetrics(params: {
  salesInflows: RealizedSaleInflow[];
  cashEntries: NormalizedCashEntry[];
  financeDocs: RawFinanceDoc[];
  filter: DateRangeFilter;
  settings?: {
    maxExpenseRatioPercent?: number;
    targetNetMarginPercent?: number;
  };
}): CashControlMetrics {
  const { salesInflows, cashEntries, financeDocs, filter, settings } = params;
  const maxExpenseRatio = settings?.maxExpenseRatioPercent ?? 40;
  const targetNetMargin = settings?.targetNetMarginPercent ?? 12;

  const periodSales = salesInflows.filter((s) => isDateInRange(s.date, filter));
  const periodEntries = cashEntries.filter((e) => isDateInRange(e.entryDate, filter));

  let salesCashInflows = 0;
  let ordersTaxesSum = 0;
  let ordersShippingSum = 0;
  let ordersItemsCmvSum = 0;
  let salesMissingCostCount = 0;

  for (const s of periodSales) {
    salesCashInflows += s.grossAmount;
    ordersTaxesSum += s.taxAmount;
    ordersShippingSum += s.shippingAmount;
    ordersItemsCmvSum += s.cmvAmount;
    if (!s.hasCostData) salesMissingCostCount += 1;
  }

  let manualInflowsPaid = 0;
  let manualInflowsPending = 0;
  let nonOperatingInflowsPaid = 0;
  let operatingManualInflowsPaid = 0;

  let paidOutflows = 0;
  let pendingOutflows = 0;
  let totalInvestments = 0;
  let cmvFornecedoresManual = 0;
  let marketingManual = 0;
  let impostosManual = 0;
  let commissionsManual = 0;
  let logisticaManual = 0;
  const categoryTotals: Record<string, number> = {};

  for (const entry of periodEntries) {
    if (entry.direction === 'inflow') {
      if (entry.status === 'paid') {
        manualInflowsPaid += entry.amount;
        if (isNonOperatingInflowCategory(entry.category)) {
          nonOperatingInflowsPaid += entry.amount;
        } else {
          operatingManualInflowsPaid += entry.amount;
        }
      } else {
        manualInflowsPending += entry.amount;
      }
      continue;
    }

    // Saída manual (outflow)
    if (entry.status === 'paid') {
      paidOutflows += entry.amount;
    } else {
      pendingOutflows += entry.amount;
    }

    categoryTotals[entry.category] = (categoryTotals[entry.category] || 0) + entry.amount;

    if (isInvestmentCategory(entry.category)) {
      totalInvestments += entry.amount;
    }
    if (entry.category === 'cmv_fornecedores') cmvFornecedoresManual += entry.amount;
    if (entry.category === 'marketing_aquisicao') marketingManual += entry.amount;
    if (entry.category === 'impostos_tributos') impostosManual += entry.amount;
    if (entry.category === 'comissoes_vendas') commissionsManual += entry.amount;
    if (entry.category === 'logistica_fretes') logisticaManual += entry.amount;
  }

  // Comissões pagas na coleção finance no período
  let commissionsPaidInFinance = 0;
  for (const doc of financeDocs) {
    if (doc.type !== 'commission' || !doc.isPaid) continue;
    const paidDate = parseFirestoreDate(doc.paidAt ?? doc.updatedAt ?? doc.createdAt);
    if (isDateInRange(paidDate, filter)) {
      commissionsPaidInFinance += Number(doc.commissionAmount || 0);
    }
  }

  const totalCashInflows = salesCashInflows + manualInflowsPaid;
  const totalRegisteredOutflows = paidOutflows + pendingOutflows;
  const totalDespesas = Math.max(totalRegisteredOutflows - totalInvestments, 0);

  // DRE Operacional (exclui aportes societários e empréstimos para não mascarar prejuízo/lucro)
  const grossProfit = Math.max(salesCashInflows - ordersTaxesSum, 0) - ordersItemsCmvSum;
  const grossMargin = salesCashInflows > 0 ? (grossProfit / salesCashInflows) * 100 : 0;

  const netProfit = grossProfit + operatingManualInflowsPaid - totalInvestments - totalDespesas;
  const operatingBase = salesCashInflows + operatingManualInflowsPaid;
  const netMargin = operatingBase > 0 ? (netProfit / operatingBase) * 100 : 0;

  // Saldo Real de Caixa (inclui aportes, capital de giro e reembolsos vs saídas efetivamente pagas)
  const cashFlowBalance = totalCashInflows - paidOutflows;
  const cashFlowCommitted = totalCashInflows - totalRegisteredOutflows;
  const cashFlowMargin = totalCashInflows > 0 ? (cashFlowBalance / totalCashInflows) * 100 : 0;

  const breakEvenTarget = ordersTaxesSum + ordersItemsCmvSum + totalInvestments + totalDespesas;
  const isBreakEvenAchieved =
    operatingBase >= breakEvenTarget && breakEvenTarget > 0;
  const breakEvenProgress =
    breakEvenTarget > 0 ? Math.min((operatingBase / breakEvenTarget) * 100, 100) : 0;
  const breakEvenDistance = operatingBase - breakEvenTarget;

  const marketingRoas = marketingManual > 0 ? salesCashInflows / marketingManual : null;
  const cmvRoas = cmvFornecedoresManual > 0 ? salesCashInflows / cmvFornecedoresManual : null;

  const structuralExpenseRatio =
    totalCashInflows > 0 ? (totalRegisteredOutflows / totalCashInflows) * 100 : 0;
  const allPeriodCosts = ordersTaxesSum + ordersItemsCmvSum + totalRegisteredOutflows;

  let diagnostic: CashControlMetrics['diagnostic'];
  if (totalCashInflows === 0 && allPeriodCosts > 0) {
    diagnostic = {
      level: 'danger',
      title: 'Saídas sem Entradas no Período',
      description:
        'Há desembolsos ou compromissos registrados sem recebimentos liquidados no intervalo selecionado.',
    };
  } else if (cashFlowBalance < 0) {
    diagnostic = {
      level: 'danger',
      title: 'Saldo de Caixa Negativo no Período',
      description:
        'As saídas efetivamente pagas superaram o total de entradas recebidas no período.',
    };
  } else if (netProfit < 0) {
    diagnostic = {
      level: 'warning',
      title: 'Caixa Sustentado por Recursos Externos ou Déficit Operacional',
      description:
        'O saldo de caixa está positivo (ou neutro), porém o resultado operacional líquido está negativo.',
    };
  } else if (structuralExpenseRatio >= maxExpenseRatio || netMargin < targetNetMargin) {
    diagnostic = {
      level: 'warning',
      title: 'Atenção à Margem e Custos Operacionais',
      description: `As saídas operacionais consomem ${structuralExpenseRatio.toFixed(1)}% das entradas (limite ${maxExpenseRatio}%) ou a margem líquida está abaixo de ${targetNetMargin}%.`,
    };
  } else {
    diagnostic = {
      level: 'healthy',
      title: 'Fluxo de Caixa Saudável e Positivo',
      description:
        'Entradas liquidadas cobrem os custos operacionais com folga de caixa e margem líquida saudável.',
    };
  }

  return {
    salesCashInflows,
    salesCount: periodSales.length,
    salesMissingCostCount,
    avgTicketPaid: periodSales.length > 0 ? salesCashInflows / periodSales.length : 0,
    manualInflowsPaid,
    manualInflowsPending,
    nonOperatingInflowsPaid,
    operatingManualInflowsPaid,
    totalCashInflows,
    paidOutflows,
    pendingOutflows,
    totalRegisteredOutflows,
    totalInvestments,
    cmvFornecedoresManual,
    marketingManual,
    totalDespesas,
    categoryTotals,
    ordersTaxesSum,
    impostosManual,
    totalTaxesOutflow: ordersTaxesSum + impostosManual,
    commissionsPaidInFinance,
    commissionsManual,
    totalCommissionsOutflow: commissionsPaidInFinance + commissionsManual,
    ordersShippingSum,
    logisticaManual,
    totalLogisticsOutflow: ordersShippingSum + logisticaManual,
    ordersItemsCmvSum,
    grossProfit,
    grossMargin,
    netProfit,
    netMargin,
    cashFlowBalance,
    cashFlowCommitted,
    cashFlowMargin,
    breakEvenTarget,
    isBreakEvenAchieved,
    breakEvenProgress,
    breakEvenDistance,
    marketingRoas,
    cmvRoas,
    structuralExpenseRatio,
    diagnostic,
  };
}

export function buildCashControlChartSeries(params: {
  salesInflows: RealizedSaleInflow[];
  cashEntries: NormalizedCashEntry[];
  metrics: CashControlMetrics;
  filter: DateRangeFilter;
}) {
  const { salesInflows, cashEntries, metrics, filter } = params;
  const scale = getAutoTimeScale(filter);

  const periodSales = salesInflows.filter((s) => isDateInRange(s.date, filter));
  const periodEntries = cashEntries.filter((e) => isDateInRange(e.entryDate, filter));

  const timelineMap = new Map<
    string,
    {
      key: string;
      label: string;
      entradas: number;
      saidasPagas: number;
      saldoLiquido: number;
      investimentos: number;
      despesas: number;
    }
  >();

  const ensureBucket = (d: Date) => {
    const { key, label } = getTimelineKeyAndLabel(d, scale);
    let bucket = timelineMap.get(key);
    if (!bucket) {
      bucket = {
        key,
        label,
        entradas: 0,
        saidasPagas: 0,
        saldoLiquido: 0,
        investimentos: 0,
        despesas: 0,
      };
      timelineMap.set(key, bucket);
    }
    return bucket;
  };

  for (const s of periodSales) {
    const b = ensureBucket(s.date);
    b.entradas += s.grossAmount;
  }

  for (const e of periodEntries) {
    const b = ensureBucket(e.entryDate);
    if (e.direction === 'inflow') {
      if (e.status === 'paid') {
        b.entradas += e.amount;
      }
    } else {
      if (e.status === 'paid') {
        b.saidasPagas += e.amount;
      }
      if (isInvestmentCategory(e.category)) {
        b.investimentos += e.amount;
      } else {
        b.despesas += e.amount;
      }
    }
  }

  const timelineSorted = Array.from(timelineMap.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((item) => ({
      ...item,
      saldoLiquido: Number((item.entradas - item.saidasPagas).toFixed(2)),
      entradas: Number(item.entradas.toFixed(2)),
      saidasPagas: Number(item.saidasPagas.toFixed(2)),
      investimentos: Number(item.investimentos.toFixed(2)),
      despesas: Number(item.despesas.toFixed(2)),
    }));

  const pieData = Object.entries(metrics.categoryTotals)
    .filter(([, value]) => value > 0)
    .map(([key, value]) => {
      const meta = OUTFLOW_CATEGORY_META[key as OutflowCategory];
      const percent =
        metrics.totalRegisteredOutflows > 0
          ? (value / metrics.totalRegisteredOutflows) * 100
          : 0;
      return {
        key,
        name: meta?.shortLabel || key,
        fullName: meta?.label || key,
        value: Number(value.toFixed(2)),
        percent: Number(percent.toFixed(1)),
        color: meta?.color || '#64748b',
      };
    })
    .sort((a, b) => b.value - a.value);

  const consolidatedDreData = [
    {
      name: 'Entradas',
      value: Number(metrics.totalCashInflows.toFixed(2)),
      fill: '#10b981',
    },
    {
      name: 'Saídas Pagas',
      value: Number(metrics.paidOutflows.toFixed(2)),
      fill: '#f43f5e',
    },
    {
      name: 'Investimentos',
      value: Number(metrics.totalInvestments.toFixed(2)),
      fill: '#3b82f6',
    },
    {
      name: 'Lucro Bruto',
      value: Number(metrics.grossProfit.toFixed(2)),
      fill: '#9b111e',
    },
    {
      name: 'Saldo Caixa',
      value: Number(metrics.cashFlowBalance.toFixed(2)),
      fill: metrics.cashFlowBalance >= 0 ? '#22c55e' : '#ef4444',
    },
  ];

  return {
    timelineData: timelineSorted,
    pieData,
    consolidatedDreData,
  };
}
