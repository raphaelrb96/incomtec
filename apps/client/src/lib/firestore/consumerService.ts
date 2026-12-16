import {
  collection,
  doc,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from './collections';
import { getDocById, setDocData, updateDocData, deleteDocById, queryDocs, stripUndefined } from './db';

export interface CustomerAddress {
  id: string;
  label: string;
  cep: string;
  street: string;
  number: string;
  city: string;
  state: string;
  isDefault: boolean;
}

export interface CustomerProfileData {
  uid: string;
  accountType: 'pf' | 'pj';
  displayName: string;
  email: string;
  phone: string;
  cpf?: string;
  cnpj?: string;
  companyName?: string;
  stateRegistration?: string;
  addresses?: CustomerAddress[];
  walletBalance?: number;
  creditLimitTotal?: number;
  creditUsed?: number;
}

export async function getCustomerData(uid: string) {
  return getDocById<CustomerProfileData>(COLLECTIONS.CUSTOMERS, uid);
}

export async function saveCustomerData(uid: string, data: Partial<CustomerProfileData>) {
  return setDocData(COLLECTIONS.CUSTOMERS, uid, data, true);
}

// --- FAVORITOS ---
export interface FavoriteRecord {
  id?: string;
  userId: string;
  sku: string;
  mpn: string;
  name: string;
  manufacturer: string;
  unitPrice: number;
  inStock: boolean;
  folder: string;
}

export async function getUserFavorites(uid: string): Promise<Array<FavoriteRecord & { id: string }>> {
  const ref = collection(db, COLLECTIONS.CUSTOMERS, uid, 'favorites');
  const snap = await getDocs(ref);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as FavoriteRecord) }));
}

export async function addUserFavorite(
  uid: string,
  item: Omit<FavoriteRecord, 'id' | 'userId'>
): Promise<string> {
  const ref = collection(db, COLLECTIONS.CUSTOMERS, uid, 'favorites');
  const docRef = await addDoc(ref, {
    ...item,
    userId: uid,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function removeUserFavorite(uid: string, favoriteId: string) {
  const ref = doc(db, COLLECTIONS.CUSTOMERS, uid, 'favorites', favoriteId);
  await deleteDocById(COLLECTIONS.CUSTOMERS, `${uid}/favorites/${favoriteId}`).catch(async () => {
    const { deleteDoc } = await import('firebase/firestore');
    await deleteDoc(ref);
  });
}

// --- COTAÇÕES (RFQ) ---
export interface QuoteRecord {
  id?: string;
  userId: string;
  code: string;
  title: string;
  items: Array<{
    partNumber: string;
    description: string;
    quantity: number;
    unitPrice?: number;
    discount?: string;
    leadTime?: string;
  }>;
  targetDate?: string;
  notes?: string;
  bomFileName?: string | null;
  totalValue?: number;
  freight?: number;
  status: 'Rascunho' | 'Em Análise' | 'Orçamento Recebido' | 'Aprovada' | 'Expirada';
  validUntil?: string;
  counterOffer?: string;
  createdAt?: unknown;
}

export async function getUserQuotes(uid: string) {
  return queryDocs<QuoteRecord>(
    COLLECTIONS.QUOTES,
    where('userId', '==', uid),
    orderBy('createdAt', 'desc')
  ).catch(() =>
    queryDocs<QuoteRecord>(COLLECTIONS.QUOTES, where('userId', '==', uid))
  );
}

export async function createQuote(data: Omit<QuoteRecord, 'id' | 'createdAt'>) {
  const ref = collection(db, COLLECTIONS.QUOTES);
  const docRef = await addDoc(ref, {
    ...stripUndefined(data),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function getQuoteById(quoteId: string) {
  return getDocById<QuoteRecord>(COLLECTIONS.QUOTES, quoteId);
}

export async function updateQuoteStatus(
  quoteId: string,
  updates: Partial<QuoteRecord>
) {
  return updateDocData<QuoteRecord>(COLLECTIONS.QUOTES, quoteId, updates);
}

// --- CARRINHO ---
export interface CartItemRecord {
  id: string;
  mpn: string;
  name: string;
  unitPrice: number;
  quantity: number;
  moq: number;
}

export async function getUserCart(uid: string): Promise<CartItemRecord[]> {
  const snap = await getDocById<{ items: CartItemRecord[] }>(
    COLLECTIONS.CUSTOMERS,
    `${uid}_cart`
  );
  return snap?.items ?? [];
}

export async function saveUserCart(uid: string, items: CartItemRecord[]) {
  return setDocData(COLLECTIONS.CUSTOMERS, `${uid}_cart`, { items }, true);
}

// --- CARTEIRA & FINANÇAS ---
export interface WalletTransaction {
  id: string;
  date: string;
  description: string;
  type: 'credit' | 'debit';
  amount: number;
}

export interface FinanceRecord {
  walletBalance: number;
  creditLimitTotal: number;
  creditUsed: number;
  transactions: WalletTransaction[];
  limitIncreaseRequested?: boolean;
}

export async function getUserFinance(uid: string): Promise<FinanceRecord> {
  const data = await getDocById<FinanceRecord>(COLLECTIONS.FINANCE, uid);
  return (
    data ?? {
      walletBalance: 0,
      creditLimitTotal: 0,
      creditUsed: 0,
      transactions: [],
    }
  );
}

export async function requestCreditLimitIncrease(uid: string) {
  return setDocData(
    COLLECTIONS.FINANCE,
    uid,
    { limitIncreaseRequested: true },
    true
  );
}

// --- PEDIDOS ---
export interface OrderRecord {
  id?: string;
  userId: string;
  code: string;
  date: string;
  total: number;
  payment: string;
  status: 'Em Separação' | 'Faturado / NF-e' | 'Em Transporte' | 'Entregue';
  hasNfe: boolean;
  items?: CartItemRecord[];
  createdAt?: unknown;
}

export async function getUserOrders(uid: string) {
  return queryDocs<OrderRecord>(
    COLLECTIONS.ORDERS,
    where('userId', '==', uid),
    orderBy('createdAt', 'desc')
  ).catch(() =>
    queryDocs<OrderRecord>(COLLECTIONS.ORDERS, where('userId', '==', uid))
  );
}

export async function createOrder(data: Omit<OrderRecord, 'id' | 'createdAt'>) {
  const ref = collection(db, COLLECTIONS.ORDERS);
  const docRef = await addDoc(ref, {
    ...stripUndefined(data),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}
