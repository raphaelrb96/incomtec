/**
 * Tipos e utilitários globais comuns para Firestore e entidades
 */

export type TimestampISO = string; // Representação ISO 8601 (ex: 2026-11-20T23:30:00Z)
export type FirestoreTimestamp = {
  seconds: number;
  nanoseconds: number;
};

export type DateField = TimestampISO | FirestoreTimestamp | Date;

export interface BaseEntity {
  id: string;
  createdAt: DateField;
  updatedAt: DateField;
}

export interface Address {
  id?: string;
  label?: string; // Ex: "Fábrica 1", "Matriz", "Almoxarifado B"
  recipientName: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string; // UF (SP, MG, RS...)
  postalCode: string; // CEP: 00000-000
  country: string; // Ex: "BR"
  phone?: string;
  isDefaultShipping?: boolean;
  isDefaultBilling?: boolean;
}

export interface Money {
  amount: number; // Armazenado com precisão decimal ou centavos (ex: 1500.50)
  currency: 'BRL' | 'USD' | 'EUR';
}

export interface DimensionWeight {
  weightKg: number;
  widthCm: number;
  heightCm: number;
  lengthCm: number;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  lastVisibleId?: string; // Cursor do Firestore
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  lastVisibleId?: string;
}
