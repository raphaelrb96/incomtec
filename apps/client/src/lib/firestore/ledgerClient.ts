import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from './collections';

export interface ClientGlobalLedger {
  catalog?: {
    productsTotal?: number;
    productsPublished?: number;
    brandsTotal?: number;
    brandsActive?: number;
    departmentsTotal?: number;
    categoriesTotal?: number;
    subcategoriesTotal?: number;
  };
}

export interface ClientEntityLedger {
  entityType: 'department' | 'category' | 'brand' | 'batch' | 'plan';
  entityId: string;
  productsTotal?: number;
  productsPublished?: number;
  categoriesCount?: number;
  subcategoriesCount?: number;
  brandsCount?: number;
}

export interface ClientCustomerLedger {
  customerId: string;
  ordersTotal?: number;
  ordersOpen?: number;
  quotesTotal?: number;
  quotesPending?: number;
  quotesApproved?: number;
  totalSpent?: number;
  openInvoicesAmount?: number;
  favoritesCount?: number;
  cartItemsCount?: number;
  openTickets?: number;
}

export async function getClientGlobalLedger(): Promise<ClientGlobalLedger | null> {
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.METRICS_LEDGER, 'global'));
    return snap.exists() ? (snap.data() as ClientGlobalLedger) : null;
  } catch {
    return null;
  }
}

export async function getEntityLedgerMap(
  entityType: 'department' | 'category' | 'brand'
): Promise<Map<string, ClientEntityLedger>> {
  const map = new Map<string, ClientEntityLedger>();
  try {
    const q = query(
      collection(db, COLLECTIONS.METRICS_LEDGER_ENTITIES),
      where('entityType', '==', entityType)
    );
    const snap = await getDocs(q);
    snap.docs.forEach((d) => {
      const data = d.data() as ClientEntityLedger;
      if (data.entityId) {
        map.set(data.entityId, data);
      }
    });
  } catch {
    // fallback silencioso para contadores do documento original
  }
  return map;
}

export async function getClientCustomerLedger(
  customerId: string
): Promise<ClientCustomerLedger | null> {
  if (!customerId) return null;
  try {
    const safeId = customerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 180);
    const snap = await getDoc(doc(db, COLLECTIONS.METRICS_LEDGER_CUSTOMERS, safeId));
    return snap.exists() ? (snap.data() as ClientCustomerLedger) : null;
  } catch {
    return null;
  }
}
