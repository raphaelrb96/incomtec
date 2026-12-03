import { BaseEntity, Address, DateField } from '../common';

export type CustomerAccountType = 'PJ' | 'PF';
export type CustomerStatus = 'pending_verification' | 'active' | 'suspended' | 'blocked_credit';

export interface CompanyUserContact {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'buyer' | 'approver' | 'financial' | 'engineer';
  isPrimaryContact: boolean;
}

export interface CreditProfile {
  isApproved: boolean;
  creditLimit: number; // Ex: R$ 50.000,00
  availableLimit: number;
  paymentTermsAllowed: string[]; // Ex: ["boleto_28_dias", "boleto_28_56_dias"]
  approvedAt?: DateField;
  approvedBy?: string;
}

export interface CustomerCompany extends BaseEntity {
  accountType: CustomerAccountType;
  status: CustomerStatus;
  
  // Dados Cadastrais / Fiscais
  corporateName: string; // Razão Social
  tradeName?: string; // Nome Fantasia
  cnpj: string; // Cadastro Nacional de Pessoa Jurídica
  stateRegistration?: string; // Inscrição Estadual (IE)
  isTaxExempt?: boolean; // Isento de IE
  
  // Segmento Industrial
  industrySegment: string; // Ex: "Automotivo", "Farmacêutico", "Integrador Robótica", "Alimentos"
  website?: string;
  
  // Endereços
  addresses: Address[];
  
  // Equipe / Contatos
  contacts: CompanyUserContact[];
  
  // Comercial e Financeiro
  priceTableId?: string; // Tabela de preços diferenciada (OEM, Revenda)
  assignedSalespersonId?: string;
  creditProfile: CreditProfile;

  // Métricas B2B
  totalOrdersCount: number;
  totalSpentAmount: number;
  lastOrderDate?: DateField;
  
  // Notas e Tags
  tags?: string[];
  internalNotes?: string;
}
