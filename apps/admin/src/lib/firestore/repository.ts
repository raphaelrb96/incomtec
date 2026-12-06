import { DocumentData, QueryConstraint, Unsubscribe } from 'firebase/firestore';
import { COLLECTIONS, CollectionName } from './collections';
import {
  createDocData,
  deleteDocById,
  getDocById,
  queryDocs,
  setDocData,
  subscribeDocs,
  updateDocData,
} from './db';

export interface Repository<T extends DocumentData> {
  getById: (id: string) => Promise<(T & { id: string }) | null>;
  list: (...constraints: QueryConstraint[]) => Promise<Array<T & { id: string }>>;
  create: (data: T) => Promise<string>;
  set: (id: string, data: T, merge?: boolean) => Promise<void>;
  update: (id: string, data: Partial<T>) => Promise<void>;
  remove: (id: string) => Promise<void>;
  subscribe: (
    onData: (items: Array<T & { id: string }>) => void,
    onError?: (error: Error) => void,
    ...constraints: QueryConstraint[]
  ) => Unsubscribe;
}

export function createRepository<T extends DocumentData>(
  collectionName: CollectionName
): Repository<T> {
  return {
    getById: (id) => getDocById<T>(collectionName, id),
    list: (...constraints) => queryDocs<T>(collectionName, ...constraints),
    create: (data) => createDocData<T>(collectionName, data),
    set: (id, data, merge = true) => setDocData<T>(collectionName, id, data, merge),
    update: (id, data) => updateDocData<T>(collectionName, id, data),
    remove: (id) => deleteDocById(collectionName, id),
    subscribe: (onData, onError, ...constraints) =>
      subscribeDocs<T>(collectionName, onData, onError, ...constraints),
  };
}

export type PipelineStage =
  | 'new_lead'
  | 'contacted'
  | 'presenting'
  | 'quote_requested'
  | 'negotiation'
  | 'won'
  | 'lost';

export interface LeadRecord extends DocumentData {
  companyName: string;
  cnpj?: string;
  contactName: string;
  contactEmail?: string;
  contactPhone?: string;
  segment?: string;
  stage: PipelineStage;
  assignedTo?: string;
  estimatedValue?: number;
  notes?: string;
  acceptsQuotes?: boolean;
  source?: string;
}

// Repositórios prontos por domínio
export const leadsRepo = createRepository<LeadRecord>(COLLECTIONS.LEADS);
export const customersRepo = createRepository<DocumentData>(COLLECTIONS.CUSTOMERS);
export const productsRepo = createRepository<DocumentData>(COLLECTIONS.PRODUCTS);
export const categoriesRepo = createRepository<DocumentData>(COLLECTIONS.CATEGORIES);
export const brandsRepo = createRepository<DocumentData>(COLLECTIONS.BRANDS);
export const quotesRepo = createRepository<DocumentData>(COLLECTIONS.QUOTES);
export const ordersRepo = createRepository<DocumentData>(COLLECTIONS.ORDERS);
export const inventoryRepo = createRepository<DocumentData>(COLLECTIONS.INVENTORY);
export const financeRepo = createRepository<DocumentData>(COLLECTIONS.FINANCE);
export const cashEntriesRepo = createRepository<DocumentData>(COLLECTIONS.CASH_ENTRIES);
export const supportRepo = createRepository<DocumentData>(COLLECTIONS.SUPPORT_TICKETS);
export const cmsRepo = createRepository<DocumentData>(COLLECTIONS.CMS);
export const auditRepo = createRepository<DocumentData>(COLLECTIONS.AUDIT_LOGS);
export const usersRepo = createRepository<DocumentData>(COLLECTIONS.USERS);
export const settingsRepo = createRepository<DocumentData>(COLLECTIONS.SETTINGS);
