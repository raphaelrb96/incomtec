import { collection, doc, CollectionReference, DocumentReference } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { UserProfile } from '@/types/auth';

export const COLLECTIONS = {
  USERS: 'users',
  CUSTOMERS: 'customers',
  LEADS: 'leads',
  PIPELINES: 'pipelines',
  STAGES: 'stages',
  PRODUCTS: 'products',
  CATEGORIES: 'categories',
  BRANDS: 'brands',
  QUOTES: 'quotes',
  ORDERS: 'orders',
  INVENTORY: 'inventory',
  FINANCE: 'finance',
  CASH_ENTRIES: 'cashEntries',
  SUPPORT_TICKETS: 'supportTickets',
  CMS: 'cms',
  AUDIT_LOGS: 'auditLogs',
  SETTINGS: 'settings',
  AI_USAGE_LOGS: 'aiUsageLogs',
  AI_PRICING_CATALOG: 'aiPricingCatalog',
  AI_CATEGORY_PLANS: 'ai_category_plans',
  IMPORT_PIPELINE: 'import_pipeline',
  METRICS_LEDGER: 'metrics_ledger',
  METRICS_LEDGER_PERIODS: 'metrics_ledger_periods',
  METRICS_LEDGER_ENTITIES: 'metrics_ledger_entities',
  METRICS_LEDGER_USERS: 'metrics_ledger_users',
  METRICS_LEDGER_CUSTOMERS: 'metrics_ledger_customers',
  METRICS_LEDGER_EVENTS: 'metrics_ledger_events',
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

export const usersCollection = () =>
  collection(db, COLLECTIONS.USERS) as CollectionReference<UserProfile>;

export const userDoc = (uid: string) =>
  doc(db, COLLECTIONS.USERS, uid) as DocumentReference<UserProfile>;
