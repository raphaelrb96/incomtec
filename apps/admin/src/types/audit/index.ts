import { BaseEntity, DateField } from '../common';

export type AuditActionType = 
  | 'create'
  | 'update'
  | 'delete'
  | 'login'
  | 'status_change'
  | 'price_override'
  | 'credit_approval'
  | 'impersonate_user';

export interface AuditLog extends BaseEntity {
  actorId: string;
  actorEmail: string;
  actorRole: string;
  ipAddress?: string;
  userAgent?: string;
  
  action: AuditActionType;
  entityName: 'products' | 'quotes' | 'orders' | 'customers' | 'inventory' | 'settings' | 'users';
  entityId: string;
  
  summary: string; // Ex: "Alterou limite de crédito da empresa X para R$ 50.000,00"
  previousStateDiff?: Record<string, any>;
  newStateDiff?: Record<string, any>;
  
  timestamp: DateField;
}
