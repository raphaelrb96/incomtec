import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import type {
  CustomerMetricsLedger,
  EntityLedgerType,
  EntityMetricsLedger,
  GlobalMetricsLedger,
  LedgerAuditDiff,
  LedgerAuditReport,
  LedgerDeltaPayload,
  LedgerScope,
  NumericDeltaMap,
  PeriodMetricsLedger,
  UserMetricsLedger,
} from '@/types/ledger';

const GLOBAL_DOC_ID = 'global';
const PAGE_SIZE = 500;
const BATCH_CHUNK_LIMIT = 400;

const COLLECTIONS = {
  USERS: 'users',
  CUSTOMERS: 'customers',
  LEADS: 'leads',
  PRODUCTS: 'products',
  CATEGORIES: 'categories',
  BRANDS: 'brands',
  QUOTES: 'quotes',
  ORDERS: 'orders',
  INVENTORY: 'inventory',
  CASH_ENTRIES: 'cashEntries',
  SUPPORT_TICKETS: 'supportTickets',
  AUDIT_LOGS: 'auditLogs',
  AI_USAGE_LOGS: 'aiUsageLogs',
  AI_CATEGORY_PLANS: 'ai_category_plans',
  IMPORT_PIPELINE: 'import_pipeline',
  METRICS_LEDGER: 'metrics_ledger',
  METRICS_LEDGER_PERIODS: 'metrics_ledger_periods',
  METRICS_LEDGER_ENTITIES: 'metrics_ledger_entities',
  METRICS_LEDGER_USERS: 'metrics_ledger_users',
  METRICS_LEDGER_CUSTOMERS: 'metrics_ledger_customers',
  METRICS_LEDGER_EVENTS: 'metrics_ledger_events',
} as const;

export function createEmptyGlobalLedger(): GlobalMetricsLedger {
  return {
    schemaVersion: 1,
    catalog: {
      productsTotal: 0,
      productsPublished: 0,
      productsDraft: 0,
      productsQuoteOnly: 0,
      productsArchived: 0,
      productsEnriched: 0,
      brandsTotal: 0,
      brandsActive: 0,
      departmentsTotal: 0,
      categoriesTotal: 0,
      subcategoriesTotal: 0,
    },
    importQueue: {
      pipelinePending: 0,
      pipelineProcessing: 0,
      pipelineReady: 0,
      pipelinePublished: 0,
      pipelineError: 0,
      batchesActive: 0,
      batchesCompleted: 0,
      plansActive: 0,
    },
    commercial: {
      leadsTotal: 0,
      leadsByStage: {},
      customersTotal: 0,
      customersActive: 0,
      quotesTotal: 0,
      quotesByStatus: {},
      quotesCriticalSla: 0,
      ordersTotal: 0,
      ordersByStatus: {},
    },
    inventory: {
      skusTracked: 0,
      unitsAvailable: 0,
      unitsReserved: 0,
      stockRuptures: 0,
      lowStockItems: 0,
    },
    finance: {
      revenueTotal: 0,
      ordersCountForAvgTicket: 0,
      cashInflowTotal: 0,
      cashOutflowTotal: 0,
      cashBalance: 0,
      receivablesOpen: 0,
      payablesOpen: 0,
    },
    aiAndMedia: {
      aiRequestsTotal: 0,
      aiTokensTotal: 0,
      aiCostUsdTotal: 0,
      mediaAssetsTotal: 0,
      mediaBytesTotal: 0,
    },
    operations: {
      supportTicketsOpen: 0,
      supportTicketsTotal: 0,
      auditEventsTotal: 0,
    },
  };
}

function buildNestedIncrementObject(deltas: NumericDeltaMap): Record<string, unknown> | null {
  const root: Record<string, unknown> = {};
  let hasEntries = false;

  for (const [rawPath, rawValue] of Object.entries(deltas)) {
    const value = Number(rawValue);
    if (!Number.isFinite(value) || value === 0) continue;

    const parts = rawPath.split('.').filter(Boolean);
    if (parts.length === 0) continue;

    let cursor = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!cursor[part] || typeof cursor[part] !== 'object') {
        cursor[part] = {};
      }
      cursor = cursor[part] as Record<string, unknown>;
    }
    const leaf = parts[parts.length - 1];
    cursor[leaf] = FieldValue.increment(value);
    hasEntries = true;
  }

  if (!hasEntries) return null;
  root.updatedAt = FieldValue.serverTimestamp();
  return root;
}

function resolvePeriodKeys(dateInput?: Date | string): { dailyId: string; dailyKey: string; monthlyId: string; monthlyKey: string } {
  const date = dateInput instanceof Date
    ? dateInput
    : typeof dateInput === 'string' && dateInput.trim()
      ? new Date(dateInput)
      : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const yyyy = safeDate.getUTCFullYear();
  const mm = String(safeDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(safeDate.getUTCDate()).padStart(2, '0');
  const dailyKey = `${yyyy}-${mm}-${dd}`;
  const monthlyKey = `${yyyy}-${mm}`;
  return {
    dailyId: `daily_${dailyKey}`,
    dailyKey,
    monthlyId: `monthly_${monthlyKey}`,
    monthlyKey,
  };
}

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 180);
}

export function entityLedgerDocId(entityType: EntityLedgerType, entityId: string): string {
  return sanitizeDocId(`${entityType}_${entityId}`);
}

/**
 * Aplica incrementos atômicos nas 4 camadas de Ledger usando Firebase Admin SDK.
 * Quando `eventKey` é informado, garante idempotência via transação.
 */
export async function applyLedgerDeltaServer(
  payload: LedgerDeltaPayload
): Promise<{ applied: boolean; reason?: string }> {
  const db = getAdminDb();

  const writes: Array<{ ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown> }> = [];

  if (payload.global) {
    const nested = buildNestedIncrementObject(payload.global);
    if (nested) {
      writes.push({
        ref: db.collection(COLLECTIONS.METRICS_LEDGER).doc(GLOBAL_DOC_ID),
        data: { schemaVersion: 1, ...nested },
      });
    }
  }

  if (payload.period) {
    const nested = buildNestedIncrementObject(payload.period.deltas);
    if (nested) {
      const { dailyId, dailyKey, monthlyId, monthlyKey } = resolvePeriodKeys(payload.period.date);
      writes.push({
        ref: db.collection(COLLECTIONS.METRICS_LEDGER_PERIODS).doc(dailyId),
        data: { granularity: 'daily', periodKey: dailyKey, ...nested },
      });
      writes.push({
        ref: db.collection(COLLECTIONS.METRICS_LEDGER_PERIODS).doc(monthlyId),
        data: { granularity: 'monthly', periodKey: monthlyKey, ...nested },
      });
    }
  }

  if (payload.entities?.length) {
    for (const entity of payload.entities) {
      if (!entity.entityId) continue;
      const nested = buildNestedIncrementObject(entity.deltas);
      if (nested) {
        const docId = entityLedgerDocId(entity.entityType, entity.entityId);
        writes.push({
          ref: db.collection(COLLECTIONS.METRICS_LEDGER_ENTITIES).doc(docId),
          data: {
            entityType: entity.entityType,
            entityId: entity.entityId,
            ...(entity.entityName ? { entityName: entity.entityName } : {}),
            ...nested,
          },
        });
      }
    }
  }

  if (payload.user?.uid) {
    const nested = buildNestedIncrementObject(payload.user.deltas);
    if (nested) {
      writes.push({
        ref: db.collection(COLLECTIONS.METRICS_LEDGER_USERS).doc(sanitizeDocId(payload.user.uid)),
        data: { uid: payload.user.uid, ...nested },
      });
    }
  }

  if (payload.customer?.customerId) {
    const nested = buildNestedIncrementObject(payload.customer.deltas);
    if (nested) {
      writes.push({
        ref: db.collection(COLLECTIONS.METRICS_LEDGER_CUSTOMERS).doc(sanitizeDocId(payload.customer.customerId)),
        data: { customerId: payload.customer.customerId, ...nested },
      });
    }
  }

  if (writes.length === 0) {
    return { applied: false, reason: 'empty_delta' };
  }

  if (payload.eventKey) {
    const eventRef = db
      .collection(COLLECTIONS.METRICS_LEDGER_EVENTS)
      .doc(sanitizeDocId(payload.eventKey));

    const applied = await db.runTransaction(async (tx) => {
      const snap = await tx.get(eventRef);
      if (snap.exists) {
        return false;
      }
      tx.set(eventRef, {
        eventKey: payload.eventKey,
        createdAt: FieldValue.serverTimestamp(),
      });
      for (const w of writes) {
        tx.set(w.ref, w.data, { merge: true });
      }
      return true;
    });

    return applied
      ? { applied: true }
      : { applied: false, reason: 'duplicate_event' };
  }

  const batch = db.batch();
  for (const w of writes) {
    batch.set(w.ref, w.data, { merge: true });
  }
  await batch.commit();
  return { applied: true };
}

/* ============================================================================
 * RECONCILIADOR / BACKFILL IDEMPOTENTE & SHADOW AUDIT
 * ============================================================================ */

async function scanCollectionPaginated(
  collectionName: string,
  onDoc: (id: string, data: Record<string, unknown>) => void
): Promise<void> {
  const db = getAdminDb();
  let lastDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;

  while (true) {
    let q = db.collection(collectionName).orderBy('__name__').limit(PAGE_SIZE);
    if (lastDoc) {
      q = q.startAfter(lastDoc);
    }
    const snap = await q.get();
    if (snap.empty) break;

    for (const docSnap of snap.docs) {
      onDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
    }

    if (snap.size < PAGE_SIZE) break;
    lastDoc = snap.docs[snap.docs.length - 1];
  }
}

async function commitBatchedWrites(
  ops: Array<{ ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown>; merge?: boolean }>
): Promise<void> {
  const db = getAdminDb();
  for (let i = 0; i < ops.length; i += BATCH_CHUNK_LIMIT) {
    const batch = db.batch();
    const chunk = ops.slice(i, i + BATCH_CHUNK_LIMIT);
    for (const op of chunk) {
      batch.set(op.ref, op.data, { merge: op.merge ?? true });
    }
    await batch.commit();
  }
}

function emptyEntityLedger(
  entityType: EntityLedgerType,
  entityId: string,
  entityName?: string
): EntityMetricsLedger {
  return {
    entityType,
    entityId,
    ...(entityName ? { entityName } : {}),
    productsTotal: 0,
    productsPublished: 0,
    productsDraft: 0,
    productsQuoteOnly: 0,
    categoriesCount: 0,
    subcategoriesCount: 0,
    brandsCount: 0,
    pipelineQueueCount: 0,
    stockRuptures: 0,
    plannedCount: 0,
    queuedCount: 0,
    processingCount: 0,
    readyCount: 0,
    publishedCount: 0,
    errorCount: 0,
  };
}

function toIsoDateOrNow(raw: unknown): Date {
  if (!raw) return new Date();
  if (typeof raw === 'object' && raw !== null && 'toDate' in raw && typeof (raw as { toDate: () => Date }).toDate === 'function') {
    return (raw as { toDate: () => Date }).toDate();
  }
  if (typeof raw === 'string' || typeof raw === 'number') {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

function flattenNumericLeafs(obj: Record<string, unknown>, prefix = ''): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'number') {
      result[path] = value;
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenNumericLeafs(value as Record<string, unknown>, path));
    }
  }
  return result;
}

const ALL_SCOPES: LedgerScope[] = [
  'catalog',
  'import_queue',
  'commercial',
  'inventory',
  'finance',
  'ai_media',
  'operations',
];

export async function reconcileLedgersServer(options?: {
  scopes?: LedgerScope[];
  dryRun?: boolean;
}): Promise<LedgerAuditReport> {
  const startedAt = Date.now();
  const db = getAdminDb();
  const scopes = options?.scopes?.length ? options.scopes : ALL_SCOPES;
  const scopeSet = new Set<LedgerScope>(scopes);
  const dryRun = options?.dryRun ?? false;

  const actualGlobal = createEmptyGlobalLedger();
  const entityMap = new Map<string, EntityMetricsLedger>();
  const periodMap = new Map<string, PeriodMetricsLedger>();
  const userMap = new Map<string, UserMetricsLedger>();
  const customerMap = new Map<string, CustomerMetricsLedger>();

  const getOrCreateEntity = (type: EntityLedgerType, id: string, name?: string) => {
    const docId = entityLedgerDocId(type, id);
    let item = entityMap.get(docId);
    if (!item) {
      item = emptyEntityLedger(type, id, name);
      entityMap.set(docId, item);
    } else if (name && !item.entityName) {
      item.entityName = name;
    }
    return item;
  };

  const getOrCreatePeriod = (dateInput: unknown) => {
    const { dailyId, dailyKey, monthlyId, monthlyKey } = resolvePeriodKeys(toIsoDateOrNow(dateInput));
    const ensure = (id: string, granularity: 'daily' | 'monthly', periodKey: string) => {
      let item = periodMap.get(id);
      if (!item) {
        item = {
          granularity,
          periodKey,
          revenue: 0,
          quotedValue: 0,
          ordersCount: 0,
          quotesCount: 0,
          quotesApprovedCount: 0,
          leadsCreated: 0,
          customersCreated: 0,
          cashInflow: 0,
          cashOutflow: 0,
          cashInflowByCategory: {},
          cashOutflowByCategory: {},
          productsImported: 0,
          productsPublished: 0,
          aiCostUsd: 0,
          aiTokens: 0,
        };
        periodMap.set(id, item);
      }
      return item;
    };
    return [
      ensure(dailyId, 'daily', dailyKey),
      ensure(monthlyId, 'monthly', monthlyKey),
    ] as const;
  };

  const getOrCreateUser = (uid: string) => {
    const key = sanitizeDocId(uid);
    let item = userMap.get(key);
    if (!item) {
      item = {
        uid,
        leadsAssigned: 0,
        leadsByStage: {},
        quotesAssigned: 0,
        quotesApproved: 0,
        quotesValueTotal: 0,
        ordersClosed: 0,
        revenueGenerated: 0,
        commissionAccrued: 0,
        importBatchesOwned: 0,
        tasksPending: 0,
      };
      userMap.set(key, item);
    }
    return item;
  };

  const getOrCreateCustomer = (customerId: string) => {
    const key = sanitizeDocId(customerId);
    let item = customerMap.get(key);
    if (!item) {
      item = {
        customerId,
        ordersTotal: 0,
        ordersOpen: 0,
        quotesTotal: 0,
        quotesPending: 0,
        quotesApproved: 0,
        totalSpent: 0,
        openInvoicesAmount: 0,
        favoritesCount: 0,
        cartItemsCount: 0,
        openTickets: 0,
      };
      customerMap.set(key, item);
    }
    return item;
  };

  // 1. CATÁLOGO (categories, brands, products)
  if (scopeSet.has('catalog')) {
    await scanCollectionPaginated(COLLECTIONS.CATEGORIES, (id, data) => {
      const nodeType = String(data.nodeType || '');
      const level = Number(data.level ?? 1);
      const name = String(data.name || '');

      if (nodeType === 'department' || (!data.departmentId && level === 0)) {
        actualGlobal.catalog.departmentsTotal += 1;
        getOrCreateEntity('department', id, name);
      } else if (data.parentId || nodeType === 'subcategory' || level >= 2) {
        actualGlobal.catalog.subcategoriesTotal += 1;
        getOrCreateEntity('category', id, name);
        if (data.departmentId) {
          getOrCreateEntity('department', String(data.departmentId)).subcategoriesCount += 1;
        }
      } else {
        actualGlobal.catalog.categoriesTotal += 1;
        getOrCreateEntity('category', id, name);
        if (data.departmentId) {
          getOrCreateEntity('department', String(data.departmentId)).categoriesCount += 1;
        }
      }
    });

    const brandNameToId = new Map<string, string>();
    await scanCollectionPaginated(COLLECTIONS.BRANDS, (id, data) => {
      actualGlobal.catalog.brandsTotal += 1;
      if (data.isActive !== false) {
        actualGlobal.catalog.brandsActive += 1;
      }
      const bName = String(data.name || '').trim();
      if (bName) {
        brandNameToId.set(bName.toLowerCase(), id);
      }
      const brandEntity = getOrCreateEntity('brand', id, bName);
      const deptIds = Array.isArray(data.departmentIds) ? data.departmentIds : [];
      const catIds = Array.isArray(data.categoryIds) ? data.categoryIds : [];
      brandEntity.categoriesCount = catIds.length;
      for (const deptId of deptIds) {
        getOrCreateEntity('department', String(deptId)).brandsCount += 1;
      }
    });

    await scanCollectionPaginated(COLLECTIONS.PRODUCTS, (_id, data) => {
      const status = String(data.status || 'draft');
      actualGlobal.catalog.productsTotal += 1;
      if (status === 'published') actualGlobal.catalog.productsPublished += 1;
      else if (status === 'quote_only') actualGlobal.catalog.productsQuoteOnly += 1;
      else if (status === 'archived') actualGlobal.catalog.productsArchived += 1;
      else actualGlobal.catalog.productsDraft += 1;

      if (data.enrichmentStatus === 'enriched' || data.aiEnriched === true) {
        actualGlobal.catalog.productsEnriched += 1;
      }

      const deptId = data.departmentId ? String(data.departmentId) : '';
      const catId = data.categoryId ? String(data.categoryId) : '';
      const rawMfgName = String(data.manufacturerName || data.manufacturer || '').trim();
      const brandId = data.manufacturerId
        ? String(data.manufacturerId)
        : rawMfgName
          ? brandNameToId.get(rawMfgName.toLowerCase()) || ''
          : '';

      const bumpProd = (ent: EntityMetricsLedger) => {
        ent.productsTotal += 1;
        if (status === 'published') ent.productsPublished += 1;
        else if (status === 'quote_only') ent.productsQuoteOnly += 1;
        else ent.productsDraft += 1;
      };

      if (deptId) bumpProd(getOrCreateEntity('department', deptId, String(data.departmentName || '')));
      if (catId) bumpProd(getOrCreateEntity('category', catId, String(data.categoryName || '')));
      if (brandId) bumpProd(getOrCreateEntity('brand', brandId, String(data.manufacturerName || '')));

      if (status === 'published') {
        const periods = getOrCreatePeriod(data.publishedAt || data.createdAt);
        periods.forEach((p) => { p.productsPublished += 1; });
      }
    });
  }

  // 2. FILA DE IMPORTAÇÃO & PLANOS
  if (scopeSet.has('import_queue')) {
    await scanCollectionPaginated(COLLECTIONS.IMPORT_PIPELINE, (_id, data) => {
      const status = String(data.status || 'pending');
      if (status === 'processing' || status === 'enriching') {
        actualGlobal.importQueue.pipelineProcessing += 1;
      } else if (status === 'ready' || status === 'approved') {
        actualGlobal.importQueue.pipelineReady += 1;
      } else if (status === 'published') {
        actualGlobal.importQueue.pipelinePublished += 1;
      } else if (status === 'error' || status === 'failed') {
        actualGlobal.importQueue.pipelineError += 1;
      } else {
        actualGlobal.importQueue.pipelinePending += 1;
      }

      if (data.categoryId) {
        getOrCreateEntity('category', String(data.categoryId)).pipelineQueueCount += 1;
      }
      if (data.manufacturerId) {
        getOrCreateEntity('brand', String(data.manufacturerId)).pipelineQueueCount += 1;
      }
      if (data.batchId) {
        const batchEnt = getOrCreateEntity('batch', String(data.batchId));
        if (status === 'processing' || status === 'enriching') batchEnt.processingCount += 1;
        else if (status === 'ready' || status === 'approved') batchEnt.readyCount += 1;
        else if (status === 'published') batchEnt.publishedCount += 1;
        else if (status === 'error' || status === 'failed') batchEnt.errorCount += 1;
        else batchEnt.queuedCount += 1;
      }
      const periods = getOrCreatePeriod(data.createdAt);
      periods.forEach((p) => { p.productsImported += 1; });
    });

    await scanCollectionPaginated(COLLECTIONS.AI_CATEGORY_PLANS, (id, data) => {
      const status = String(data.status || 'draft');
      if (status === 'completed' || status === 'done') {
        actualGlobal.importQueue.batchesCompleted += 1;
      } else {
        actualGlobal.importQueue.batchesActive += 1;
        actualGlobal.importQueue.plansActive += 1;
      }
      const planEnt = getOrCreateEntity('plan', id, String(data.name || data.categoryName || ''));
      planEnt.plannedCount = Number(data.totalTargetProducts ?? data.targetCount ?? 0);
      if (data.createdBy) {
        getOrCreateUser(String(data.createdBy)).importBatchesOwned += 1;
      }
    });
  }

  // 3. COMERCIAL & FINANCEIRO (leads, customers, quotes, orders, cashEntries)
  if (scopeSet.has('commercial') || scopeSet.has('finance')) {
    if (scopeSet.has('commercial')) {
      await scanCollectionPaginated(COLLECTIONS.LEADS, (_id, data) => {
        const stage = String(data.stage || 'new_lead');
        actualGlobal.commercial.leadsTotal += 1;
        actualGlobal.commercial.leadsByStage[stage] =
          (actualGlobal.commercial.leadsByStage[stage] ?? 0) + 1;

        if (data.assignedTo) {
          const u = getOrCreateUser(String(data.assignedTo));
          u.leadsAssigned += 1;
          u.leadsByStage[stage] = (u.leadsByStage[stage] ?? 0) + 1;
        }
        getOrCreatePeriod(data.createdAt).forEach((p) => { p.leadsCreated += 1; });
      });

      await scanCollectionPaginated(COLLECTIONS.CUSTOMERS, (id, data) => {
        actualGlobal.commercial.customersTotal += 1;
        if (data.status !== 'inactive' && data.isActive !== false) {
          actualGlobal.commercial.customersActive += 1;
        }
        getOrCreateCustomer(id);
        getOrCreatePeriod(data.createdAt).forEach((p) => { p.customersCreated += 1; });
      });

      await scanCollectionPaginated(COLLECTIONS.QUOTES, (_id, data) => {
        const status = String(data.status || 'submitted');
        const value = Number(data.total ?? data.estimatedTotal ?? 0);
        actualGlobal.commercial.quotesTotal += 1;
        actualGlobal.commercial.quotesByStatus[status] =
          (actualGlobal.commercial.quotesByStatus[status] ?? 0) + 1;

        if (Number(data.slaRemainingHours ?? 24) <= 2 && status !== 'approved' && status !== 'rejected') {
          actualGlobal.commercial.quotesCriticalSla += 1;
        }

        if (data.assignedTo) {
          const u = getOrCreateUser(String(data.assignedTo));
          u.quotesAssigned += 1;
          u.quotesValueTotal += value;
          if (status === 'approved') u.quotesApproved += 1;
        }
        if (data.customerId) {
          const c = getOrCreateCustomer(String(data.customerId));
          c.quotesTotal += 1;
          if (status === 'approved') c.quotesApproved += 1;
          else if (status !== 'rejected' && status !== 'expired') c.quotesPending += 1;
        }

        getOrCreatePeriod(data.createdAt).forEach((p) => {
          p.quotesCount += 1;
          p.quotedValue += value;
          if (status === 'approved') p.quotesApprovedCount += 1;
        });
      });
    }

    await scanCollectionPaginated(COLLECTIONS.ORDERS, (_id, data) => {
      const status = String(data.status || 'pending');
      const total = Number(data.total ?? 0);

      if (scopeSet.has('commercial')) {
        actualGlobal.commercial.ordersTotal += 1;
        actualGlobal.commercial.ordersByStatus[status] =
          (actualGlobal.commercial.ordersByStatus[status] ?? 0) + 1;
      }

      if (scopeSet.has('finance')) {
        actualGlobal.finance.revenueTotal += total;
        actualGlobal.finance.ordersCountForAvgTicket += 1;
      }

      if (data.sellerId || data.assignedTo) {
        const u = getOrCreateUser(String(data.sellerId || data.assignedTo));
        u.ordersClosed += 1;
        u.revenueGenerated += total;
      }
      if (data.customerId) {
        const c = getOrCreateCustomer(String(data.customerId));
        c.ordersTotal += 1;
        c.totalSpent += total;
        if (status !== 'delivered' && status !== 'cancelled') {
          c.ordersOpen += 1;
        }
      }

      getOrCreatePeriod(data.createdAt).forEach((p) => {
        p.ordersCount += 1;
        p.revenue += total;
      });
    });

    if (scopeSet.has('finance')) {
      await scanCollectionPaginated(COLLECTIONS.CASH_ENTRIES, (_id, data) => {
        const direction = String(data.direction || 'inflow');
        const amount = Number(data.amount ?? 0);
        const category = String(data.category || 'outros');
        const status = String(data.status || 'settled');

        if (status === 'cancelled') return;

        if (direction === 'inflow') {
          if (status === 'settled' || status === 'paid') {
            actualGlobal.finance.cashInflowTotal += amount;
          } else {
            actualGlobal.finance.receivablesOpen += amount;
          }
          getOrCreatePeriod(data.competenceDate || data.createdAt).forEach((p) => {
            p.cashInflow += amount;
            p.cashInflowByCategory[category] = (p.cashInflowByCategory[category] ?? 0) + amount;
          });
        } else {
          if (status === 'settled' || status === 'paid') {
            actualGlobal.finance.cashOutflowTotal += amount;
          } else {
            actualGlobal.finance.payablesOpen += amount;
          }
          getOrCreatePeriod(data.competenceDate || data.createdAt).forEach((p) => {
            p.cashOutflow += amount;
            p.cashOutflowByCategory[category] = (p.cashOutflowByCategory[category] ?? 0) + amount;
          });
        }
      });

      actualGlobal.finance.cashBalance =
        actualGlobal.finance.cashInflowTotal - actualGlobal.finance.cashOutflowTotal;
    }
  }

  // 4. ESTOQUE
  if (scopeSet.has('inventory')) {
    await scanCollectionPaginated(COLLECTIONS.INVENTORY, (_id, data) => {
      const available = Number(data.available ?? 0);
      const reserved = Number(data.reserved ?? 0);
      const minStock = Number(data.minStock ?? 0);

      actualGlobal.inventory.skusTracked += 1;
      actualGlobal.inventory.unitsAvailable += available;
      actualGlobal.inventory.unitsReserved += reserved;

      if (available <= 0) {
        actualGlobal.inventory.stockRuptures += 1;
        if (data.categoryId) {
          getOrCreateEntity('category', String(data.categoryId)).stockRuptures += 1;
        }
      } else if (available <= minStock) {
        actualGlobal.inventory.lowStockItems += 1;
      }
    });
  }

  // 5. IA & MÍDIA
  if (scopeSet.has('ai_media')) {
    await scanCollectionPaginated(COLLECTIONS.AI_USAGE_LOGS, (_id, data) => {
      const tokens = Number(data.totalTokens ?? (Number(data.inputTokens ?? 0) + Number(data.outputTokens ?? 0)));
      const cost = Number(data.costUsd ?? data.estimatedCostUsd ?? 0);
      actualGlobal.aiAndMedia.aiRequestsTotal += 1;
      actualGlobal.aiAndMedia.aiTokensTotal += tokens;
      actualGlobal.aiAndMedia.aiCostUsdTotal += cost;

      getOrCreatePeriod(data.createdAt).forEach((p) => {
        p.aiTokens += tokens;
        p.aiCostUsd += cost;
      });
    });
  }

  // 6. OPERAÇÕES (SUPORTE & AUDITORIA)
  if (scopeSet.has('operations')) {
    await scanCollectionPaginated(COLLECTIONS.SUPPORT_TICKETS, (_id, data) => {
      actualGlobal.operations.supportTicketsTotal += 1;
      const status = String(data.status || 'open');
      if (status !== 'closed' && status !== 'resolved') {
        actualGlobal.operations.supportTicketsOpen += 1;
        if (data.customerId) {
          getOrCreateCustomer(String(data.customerId)).openTickets += 1;
        }
      }
    });

    const auditCountSnap = await db.collection(COLLECTIONS.AUDIT_LOGS).count().get();
    actualGlobal.operations.auditEventsTotal = auditCountSnap.data().count;
  }

  // 7. SHADOW AUDIT: comparar Global atual vs calculado
  const currentGlobalSnap = await db.collection(COLLECTIONS.METRICS_LEDGER).doc(GLOBAL_DOC_ID).get();
  const currentGlobal = currentGlobalSnap.exists
    ? (currentGlobalSnap.data() as Record<string, unknown>)
    : {};

  const diffs: LedgerAuditDiff[] = [];
  const scopeKeyMap: Record<LedgerScope, keyof GlobalMetricsLedger> = {
    catalog: 'catalog',
    import_queue: 'importQueue',
    commercial: 'commercial',
    inventory: 'inventory',
    finance: 'finance',
    ai_media: 'aiAndMedia',
    operations: 'operations',
  };

  for (const scope of scopes) {
    const sectionKey = scopeKeyMap[scope];
    const actualFlat = flattenNumericLeafs(
      actualGlobal[sectionKey] as unknown as Record<string, unknown>,
      sectionKey
    );
    const currentFlat = flattenNumericLeafs(
      ((currentGlobal[sectionKey] as Record<string, unknown>) || {}),
      sectionKey
    );

    const allKeys = new Set([...Object.keys(actualFlat), ...Object.keys(currentFlat)]);
    for (const path of allKeys) {
      const ledgerVal = currentFlat[path] ?? 0;
      const actualVal = actualFlat[path] ?? 0;
      if (Math.abs(ledgerVal - actualVal) > 0.0001) {
        diffs.push({
          path,
          ledgerValue: ledgerVal,
          actualValue: actualVal,
          delta: actualVal - ledgerVal,
        });
      }
    }
  }

  const checkedAt = new Date().toISOString();

  // 8. GRAVAÇÃO IDEMPOTENTE (quando dryRun = false)
  if (!dryRun) {
    const globalPatch: Record<string, unknown> = {
      schemaVersion: 1,
      lastReconciledAt: checkedAt,
      updatedAt: FieldValue.serverTimestamp(),
    };
    for (const scope of scopes) {
      const sectionKey = scopeKeyMap[scope];
      globalPatch[sectionKey] = actualGlobal[sectionKey];
    }

    const writeOps: Array<{
      ref: FirebaseFirestore.DocumentReference;
      data: Record<string, unknown>;
      merge?: boolean;
    }> = [
      {
        ref: db.collection(COLLECTIONS.METRICS_LEDGER).doc(GLOBAL_DOC_ID),
        data: globalPatch,
        merge: true,
      },
    ];

    for (const [docId, ent] of entityMap.entries()) {
      writeOps.push({
        ref: db.collection(COLLECTIONS.METRICS_LEDGER_ENTITIES).doc(docId),
        data: { ...ent, updatedAt: FieldValue.serverTimestamp() },
        merge: false,
      });
    }

    for (const [docId, per] of periodMap.entries()) {
      writeOps.push({
        ref: db.collection(COLLECTIONS.METRICS_LEDGER_PERIODS).doc(docId),
        data: { ...per, updatedAt: FieldValue.serverTimestamp() },
        merge: false,
      });
    }

    for (const [docId, usr] of userMap.entries()) {
      writeOps.push({
        ref: db.collection(COLLECTIONS.METRICS_LEDGER_USERS).doc(docId),
        data: { ...usr, updatedAt: FieldValue.serverTimestamp() },
        merge: false,
      });
    }

    for (const [docId, cust] of customerMap.entries()) {
      writeOps.push({
        ref: db.collection(COLLECTIONS.METRICS_LEDGER_CUSTOMERS).doc(docId),
        data: { ...cust, updatedAt: FieldValue.serverTimestamp() },
        merge: false,
      });
    }

    await commitBatchedWrites(writeOps);
  }

  actualGlobal.lastReconciledAt = checkedAt;

  return {
    checkedAt,
    dryRun,
    scopes,
    driftCount: diffs.length,
    diffs,
    globalSnapshot: actualGlobal,
    entitiesUpdated: dryRun ? 0 : entityMap.size,
    periodsUpdated: dryRun ? 0 : periodMap.size,
    usersUpdated: dryRun ? 0 : userMap.size,
    customersUpdated: dryRun ? 0 : customerMap.size,
    durationMs: Date.now() - startedAt,
  };
}
