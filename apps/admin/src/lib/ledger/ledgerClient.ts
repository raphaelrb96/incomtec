import {
  collection,
  doc,
  getDoc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import type {
  CustomerMetricsLedger,
  EntityLedgerType,
  EntityMetricsLedger,
  GlobalMetricsLedger,
  LedgerDeltaPayload,
  NumericDeltaMap,
  PeriodMetricsLedger,
  UserMetricsLedger,
} from '@/types/ledger';

const GLOBAL_DOC_ID = 'global';

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 180);
}

export function getEntityLedgerDocId(entityType: EntityLedgerType, entityId: string): string {
  return sanitizeDocId(`${entityType}_${entityId}`);
}

export function subscribeGlobalLedger(
  onData: (ledger: GlobalMetricsLedger | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, COLLECTIONS.METRICS_LEDGER, GLOBAL_DOC_ID),
    (snap) => {
      onData(snap.exists() ? (snap.data() as GlobalMetricsLedger) : null);
    },
    onError
  );
}

export function subscribeEntityLedger(
  entityType: EntityLedgerType,
  entityId: string,
  onData: (ledger: EntityMetricsLedger | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const docId = getEntityLedgerDocId(entityType, entityId);
  return onSnapshot(
    doc(db, COLLECTIONS.METRICS_LEDGER_ENTITIES, docId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as EntityMetricsLedger) : null);
    },
    onError
  );
}

export function subscribePeriodLedger(
  periodDocId: string, // ex: 'daily_2026-12-14' ou 'monthly_2026-12'
  onData: (ledger: PeriodMetricsLedger | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, COLLECTIONS.METRICS_LEDGER_PERIODS, periodDocId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as PeriodMetricsLedger) : null);
    },
    onError
  );
}

export function subscribeUserLedger(
  uid: string,
  onData: (ledger: UserMetricsLedger | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, COLLECTIONS.METRICS_LEDGER_USERS, sanitizeDocId(uid)),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserMetricsLedger) : null);
    },
    onError
  );
}

export function subscribeCustomerLedger(
  customerId: string,
  onData: (ledger: CustomerMetricsLedger | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, COLLECTIONS.METRICS_LEDGER_CUSTOMERS, sanitizeDocId(customerId)),
    (snap) => {
      onData(snap.exists() ? (snap.data() as CustomerMetricsLedger) : null);
    },
    onError
  );
}

export async function getGlobalLedgerOnce(): Promise<GlobalMetricsLedger | null> {
  const snap = await getDoc(doc(db, COLLECTIONS.METRICS_LEDGER, GLOBAL_DOC_ID));
  return snap.exists() ? (snap.data() as GlobalMetricsLedger) : null;
}

function buildNestedIncrementClient(deltas: NumericDeltaMap): Record<string, unknown> | null {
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
    cursor[parts[parts.length - 1]] = increment(value);
    hasEntries = true;
  }

  if (!hasEntries) return null;
  root.updatedAt = serverTimestamp();
  return root;
}

function resolvePeriodKeysClient(dateInput?: Date | string) {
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

/**
 * Aplica incrementos atômicos no Ledger a partir de mutações client-side.
 * Falhas são logadas sem bloquear a operação principal durante a fase de transição.
 */
export async function applyLedgerDeltaClient(payload: LedgerDeltaPayload): Promise<void> {
  const batch = writeBatch(db);
  let hasWrites = false;

  if (payload.global) {
    const nested = buildNestedIncrementClient(payload.global);
    if (nested) {
      batch.set(
        doc(db, COLLECTIONS.METRICS_LEDGER, GLOBAL_DOC_ID),
        { schemaVersion: 1, ...nested },
        { merge: true }
      );
      hasWrites = true;
    }
  }

  if (payload.period) {
    const nested = buildNestedIncrementClient(payload.period.deltas);
    if (nested) {
      const { dailyId, dailyKey, monthlyId, monthlyKey } = resolvePeriodKeysClient(payload.period.date);
      batch.set(
        doc(db, COLLECTIONS.METRICS_LEDGER_PERIODS, dailyId),
        { granularity: 'daily', periodKey: dailyKey, ...nested },
        { merge: true }
      );
      batch.set(
        doc(db, COLLECTIONS.METRICS_LEDGER_PERIODS, monthlyId),
        { granularity: 'monthly', periodKey: monthlyKey, ...nested },
        { merge: true }
      );
      hasWrites = true;
    }
  }

  if (payload.entities?.length) {
    for (const entity of payload.entities) {
      if (!entity.entityId) continue;
      const nested = buildNestedIncrementClient(entity.deltas);
      if (nested) {
        const docId = getEntityLedgerDocId(entity.entityType, entity.entityId);
        batch.set(
          doc(db, COLLECTIONS.METRICS_LEDGER_ENTITIES, docId),
          {
            entityType: entity.entityType,
            entityId: entity.entityId,
            ...(entity.entityName ? { entityName: entity.entityName } : {}),
            ...nested,
          },
          { merge: true }
        );
        hasWrites = true;
      }
    }
  }

  if (payload.user?.uid) {
    const nested = buildNestedIncrementClient(payload.user.deltas);
    if (nested) {
      batch.set(
        doc(db, COLLECTIONS.METRICS_LEDGER_USERS, sanitizeDocId(payload.user.uid)),
        { uid: payload.user.uid, ...nested },
        { merge: true }
      );
      hasWrites = true;
    }
  }

  if (payload.customer?.customerId) {
    const nested = buildNestedIncrementClient(payload.customer.deltas);
    if (nested) {
      batch.set(
        doc(db, COLLECTIONS.METRICS_LEDGER_CUSTOMERS, sanitizeDocId(payload.customer.customerId)),
        { customerId: payload.customer.customerId, ...nested },
        { merge: true }
      );
      hasWrites = true;
    }
  }

  if (!hasWrites) return;
  await batch.commit();
}

export async function triggerLedgerReconcile(options?: {
  scopes?: string[];
  dryRun?: boolean;
}) {
  const res = await fetch('/api/ledger/reconcile', {
    method: options?.dryRun ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    ...(options?.dryRun ? {} : { body: JSON.stringify(options ?? {}) }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error || `Falha ao reconciliar ledger (${res.status})`);
  }
  return res.json();
}

function productStatusGlobalKey(status?: string): string {
  if (status === 'published') return 'catalog.productsPublished';
  if (status === 'quote_only') return 'catalog.productsQuoteOnly';
  if (status === 'archived') return 'catalog.productsArchived';
  return 'catalog.productsDraft';
}

function productStatusEntityKey(status?: string): string | null {
  if (status === 'published') return 'productsPublished';
  if (status === 'quote_only') return 'productsQuoteOnly';
  if (status === 'archived') return null;
  return 'productsDraft';
}

export interface ProductLedgerSummary {
  status?: string;
  previousStatus?: string;
  departmentId?: string;
  departmentName?: string;
  categoryId?: string;
  categoryName?: string;
  manufacturerId?: string;
  manufacturerName?: string;
}

/**
 * Registra delta de produto (criação, mudança de status ou exclusão) nas camadas
 * Global, Temporal e de Taxonomia (Departamento, Categoria, Marca). Não-bloqueante.
 */
export async function recordProductLedgerBatch(
  action: 'create' | 'status_change' | 'delete',
  items: ProductLedgerSummary[]
): Promise<void> {
  if (items.length === 0) return;

  try {
    const globalDeltas: NumericDeltaMap = {};
    const entityDeltasMap = new Map<
      string,
      { entityType: EntityLedgerType; entityId: string; entityName?: string; deltas: NumericDeltaMap }
    >();
    let publishedCreated = 0;

    const addGlobal = (key: string, val: number) => {
      if (val === 0) return;
      globalDeltas[key] = (globalDeltas[key] ?? 0) + val;
    };

    const addEntity = (
      entityType: EntityLedgerType,
      entityId: string | undefined,
      entityName: string | undefined,
      key: string,
      val: number
    ) => {
      if (!entityId || val === 0) return;
      const mapKey = `${entityType}:${entityId}`;
      let entry = entityDeltasMap.get(mapKey);
      if (!entry) {
        entry = { entityType, entityId, entityName, deltas: {} };
        entityDeltasMap.set(mapKey, entry);
      }
      entry.deltas[key] = (entry.deltas[key] ?? 0) + val;
    };

    for (const item of items) {
      const nextStatus = item.status || 'draft';
      const prevStatus = item.previousStatus;

      if (action === 'create') {
        addGlobal('catalog.productsTotal', 1);
        addGlobal(productStatusGlobalKey(nextStatus), 1);
        if (nextStatus === 'published') publishedCreated += 1;

        const entKey = productStatusEntityKey(nextStatus);
        for (const [eType, eId, eName] of [
          ['department', item.departmentId, item.departmentName],
          ['category', item.categoryId, item.categoryName],
          ['brand', item.manufacturerId, item.manufacturerName],
        ] as const) {
          addEntity(eType, eId, eName, 'productsTotal', 1);
          if (entKey) addEntity(eType, eId, eName, entKey, 1);
        }
      } else if (action === 'delete') {
        addGlobal('catalog.productsTotal', -1);
        addGlobal(productStatusGlobalKey(nextStatus), -1);

        const entKey = productStatusEntityKey(nextStatus);
        for (const [eType, eId, eName] of [
          ['department', item.departmentId, item.departmentName],
          ['category', item.categoryId, item.categoryName],
          ['brand', item.manufacturerId, item.manufacturerName],
        ] as const) {
          addEntity(eType, eId, eName, 'productsTotal', -1);
          if (entKey) addEntity(eType, eId, eName, entKey, -1);
        }
      } else if (action === 'status_change' && prevStatus && prevStatus !== nextStatus) {
        addGlobal(productStatusGlobalKey(prevStatus), -1);
        addGlobal(productStatusGlobalKey(nextStatus), 1);
        if (nextStatus === 'published') publishedCreated += 1;

        const prevEntKey = productStatusEntityKey(prevStatus);
        const nextEntKey = productStatusEntityKey(nextStatus);
        for (const [eType, eId, eName] of [
          ['department', item.departmentId, item.departmentName],
          ['category', item.categoryId, item.categoryName],
          ['brand', item.manufacturerId, item.manufacturerName],
        ] as const) {
          if (prevEntKey) addEntity(eType, eId, eName, prevEntKey, -1);
          if (nextEntKey) addEntity(eType, eId, eName, nextEntKey, 1);
        }
      }
    }

    await applyLedgerDeltaClient({
      global: globalDeltas,
      ...(publishedCreated > 0
        ? { period: { deltas: { productsPublished: publishedCreated } } }
        : {}),
      entities: Array.from(entityDeltasMap.values()),
    });
  } catch (err) {
    console.warn('[ledgerClient] Falha não-bloqueante ao atualizar ledger de produtos:', err);
  }
}

export function subscribeEntityLedgersByTypes(
  entityTypes: EntityLedgerType[],
  onData: (map: Map<string, EntityMetricsLedger>) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, COLLECTIONS.METRICS_LEDGER_ENTITIES),
    where('entityType', 'in', entityTypes)
  );
  return onSnapshot(
    q,
    (snap) => {
      const map = new Map<string, EntityMetricsLedger>();
      snap.docs.forEach((d) => {
        const data = d.data() as EntityMetricsLedger;
        if (data.entityId) {
          map.set(`${data.entityType}:${data.entityId}`, data);
        }
      });
      onData(map);
    },
    onError
  );
}

// Helper opcional para leitura pontual de entidade
export async function getEntityLedgerOnce(
  entityType: EntityLedgerType,
  entityId: string
): Promise<EntityMetricsLedger | null> {
  const docId = getEntityLedgerDocId(entityType, entityId);
  const snap = await getDoc(doc(db, COLLECTIONS.METRICS_LEDGER_ENTITIES, docId));
  return snap.exists() ? (snap.data() as EntityMetricsLedger) : null;
}

export { setDoc };
