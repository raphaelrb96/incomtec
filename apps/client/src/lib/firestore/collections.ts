import { collection, doc, CollectionReference, DocumentReference } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { UserProfile } from '@/types/auth';

export const COLLECTIONS = {
  USERS: 'users',
  CUSTOMERS: 'customers',
  PRODUCTS: 'products',
  CATEGORIES: 'categories',
  BRANDS: 'brands',
  QUOTES: 'quotes',
  ORDERS: 'orders',
  INVENTORY: 'inventory',
  FINANCE: 'finance',
  SUPPORT_TICKETS: 'supportTickets',
  CMS: 'cms',
  AUDIT_LOGS: 'auditLogs',
  METRICS_LEDGER: 'metrics_ledger',
  METRICS_LEDGER_ENTITIES: 'metrics_ledger_entities',
  METRICS_LEDGER_CUSTOMERS: 'metrics_ledger_customers',
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

export const usersCollection = () =>
  collection(db, COLLECTIONS.USERS) as CollectionReference<UserProfile>;

export const userDoc = (uid: string) =>
  doc(db, COLLECTIONS.USERS, uid) as DocumentReference<UserProfile>;
