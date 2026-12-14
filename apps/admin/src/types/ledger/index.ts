/**
 * INCOMTEC - Arquitetura de Metrics Ledger (4 Camadas)
 *
 * Princípio: O(1) na leitura. Nenhuma tela soma ou conta coleções inteiras
 * no front-end. Todas as métricas são materializadas em documentos de núcleo
 * e atualizadas atomicamente (via increment/transaction) com suporte a
 * idempotência e reconciliação server-side.
 */

export type LedgerScope =
  | 'catalog'
  | 'import_queue'
  | 'commercial'
  | 'inventory'
  | 'finance'
  | 'ai_media'
  | 'operations';

export interface GlobalCatalogMetrics {
  productsTotal: number;
  productsPublished: number;
  productsDraft: number;
  productsQuoteOnly: number;
  productsArchived: number;
  productsEnriched: number;
  brandsTotal: number;
  brandsActive: number;
  departmentsTotal: number;
  categoriesTotal: number;
  subcategoriesTotal: number;
}

export interface GlobalImportQueueMetrics {
  pipelinePending: number;
  pipelineProcessing: number;
  pipelineReady: number;
  pipelinePublished: number;
  pipelineError: number;
  batchesActive: number;
  batchesCompleted: number;
  plansActive: number;
}

export interface GlobalCommercialMetrics {
  leadsTotal: number;
  leadsByStage: Record<string, number>;
  customersTotal: number;
  customersActive: number;
  quotesTotal: number;
  quotesByStatus: Record<string, number>;
  quotesCriticalSla: number;
  ordersTotal: number;
  ordersByStatus: Record<string, number>;
}

export interface GlobalInventoryMetrics {
  skusTracked: number;
  unitsAvailable: number;
  unitsReserved: number;
  stockRuptures: number;
  lowStockItems: number;
}

export interface GlobalFinanceMetrics {
  revenueTotal: number;
  ordersCountForAvgTicket: number;
  cashInflowTotal: number;
  cashOutflowTotal: number;
  cashBalance: number;
  receivablesOpen: number;
  payablesOpen: number;
}

export interface GlobalAiMediaMetrics {
  aiRequestsTotal: number;
  aiTokensTotal: number;
  aiCostUsdTotal: number;
  mediaAssetsTotal: number;
  mediaBytesTotal: number;
}

export interface GlobalOperationsMetrics {
  supportTicketsOpen: number;
  supportTicketsTotal: number;
  auditEventsTotal: number;
}

/**
 * Camada 0 — Núcleo Global (metrics_ledger/global)
 */
export interface GlobalMetricsLedger {
  schemaVersion: number;
  catalog: GlobalCatalogMetrics;
  importQueue: GlobalImportQueueMetrics;
  commercial: GlobalCommercialMetrics;
  inventory: GlobalInventoryMetrics;
  finance: GlobalFinanceMetrics;
  aiAndMedia: GlobalAiMediaMetrics;
  operations: GlobalOperationsMetrics;
  lastReconciledAt?: string;
  updatedAt?: unknown;
}

/**
 * Camada 1 — Ledgers Temporais (metrics_ledger_periods/{daily_YYYY-MM-DD | monthly_YYYY-MM})
 */
export interface PeriodMetricsLedger {
  id?: string;
  granularity: 'daily' | 'monthly';
  periodKey: string; // YYYY-MM-DD ou YYYY-MM
  revenue: number;
  quotedValue: number;
  ordersCount: number;
  quotesCount: number;
  quotesApprovedCount: number;
  leadsCreated: number;
  customersCreated: number;
  cashInflow: number;
  cashOutflow: number;
  cashInflowByCategory: Record<string, number>;
  cashOutflowByCategory: Record<string, number>;
  productsImported: number;
  productsPublished: number;
  aiCostUsd: number;
  aiTokens: number;
  updatedAt?: unknown;
}

export type EntityLedgerType = 'department' | 'category' | 'brand' | 'batch' | 'plan';

/**
 * Camada 2 — Ledgers de Taxonomia, Entidades e Filas
 * (metrics_ledger_entities/{entityType}_{entityId})
 */
export interface EntityMetricsLedger {
  id?: string;
  entityType: EntityLedgerType;
  entityId: string;
  entityName?: string;
  productsTotal: number;
  productsPublished: number;
  productsDraft: number;
  productsQuoteOnly: number;
  categoriesCount: number;
  subcategoriesCount: number;
  brandsCount: number;
  pipelineQueueCount: number;
  stockRuptures: number;
  plannedCount: number;
  queuedCount: number;
  processingCount: number;
  readyCount: number;
  publishedCount: number;
  errorCount: number;
  updatedAt?: unknown;
}

/**
 * Camada 3A — Ledger por Usuário Admin / Vendedor (metrics_ledger_users/{uid})
 */
export interface UserMetricsLedger {
  uid: string;
  leadsAssigned: number;
  leadsByStage: Record<string, number>;
  quotesAssigned: number;
  quotesApproved: number;
  quotesValueTotal: number;
  ordersClosed: number;
  revenueGenerated: number;
  commissionAccrued: number;
  importBatchesOwned: number;
  tasksPending: number;
  updatedAt?: unknown;
}

/**
 * Camada 3B — Ledger por Cliente B2B (metrics_ledger_customers/{customerId})
 */
export interface CustomerMetricsLedger {
  customerId: string;
  ordersTotal: number;
  ordersOpen: number;
  quotesTotal: number;
  quotesPending: number;
  quotesApproved: number;
  totalSpent: number;
  openInvoicesAmount: number;
  favoritesCount: number;
  cartItemsCount: number;
  openTickets: number;
  updatedAt?: unknown;
}

/**
 * Delta numérico plano para incremento atômico via dotted paths.
 * Exemplo: { 'catalog.productsTotal': 1, 'catalog.productsPublished': 1 }
 */
export type NumericDeltaMap = Record<string, number>;

export interface LedgerEntityDelta {
  entityType: EntityLedgerType;
  entityId: string;
  entityName?: string;
  deltas: NumericDeltaMap;
}

export interface LedgerPeriodDelta {
  date?: Date | string; // usado para derivar daily_YYYY-MM-DD e monthly_YYYY-MM
  deltas: NumericDeltaMap;
}

export interface LedgerDeltaPayload {
  /** Chave única opcional para garantir idempotência (evita dupla contagem em retries) */
  eventKey?: string;
  global?: NumericDeltaMap;
  period?: LedgerPeriodDelta;
  entities?: LedgerEntityDelta[];
  user?: {
    uid: string;
    deltas: NumericDeltaMap;
  };
  customer?: {
    customerId: string;
    deltas: NumericDeltaMap;
  };
}

export interface LedgerAuditDiff {
  path: string;
  ledgerValue: number;
  actualValue: number;
  delta: number;
}

export interface LedgerAuditReport {
  checkedAt: string;
  dryRun: boolean;
  scopes: LedgerScope[];
  driftCount: number;
  diffs: LedgerAuditDiff[];
  globalSnapshot: GlobalMetricsLedger;
  entitiesUpdated: number;
  periodsUpdated: number;
  usersUpdated: number;
  customersUpdated: number;
  durationMs: number;
}
