import { BaseEntity, DateField } from '../common';

export type UserRole = 
  | 'super_admin'
  | 'sub_admin'
  | 'commercial_manager'
  | 'sales_rep'
  | 'catalog_manager'
  | 'logistics_operator'
  | 'financial_analyst'
  | 'support_agent'
  | 'customer_buyer'
  | 'customer_approver'
  | 'customer_viewer';

export interface UserCustomClaims {
  role: UserRole;
  companyId?: string; // ID da empresa no Firestore se for B2B
  permissions?: string[];
  isAdminStaff?: boolean;
}

export interface UserProfile extends BaseEntity {
  uid: string; // Firebase Auth UID
  email: string;
  displayName: string;
  phoneNumber?: string;
  photoURL?: string;
  jobTitle?: string;
  department?: string;
  role: UserRole;
  companyId?: string; // Referência à empresa B2B (customers)
  isEmailVerified: boolean;
  isActive: boolean;
  lastLoginAt?: DateField;
  customLimits?: {
    maxDiscountPercent?: number;
    maxQuoteValue?: number;
    allowedModules?: string[];
    canExportData?: boolean;
  };
  preferences?: {
    language: 'pt-BR' | 'en' | 'es';
    currency: 'BRL' | 'USD';
    notifications: {
      emailQuoteUpdates: boolean;
      emailOrderUpdates: boolean;
      emailStockAlerts: boolean;
      whatsappAlerts: boolean;
    };
  };
}
