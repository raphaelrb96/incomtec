import { BaseEntity, DateField } from '../common';

export type ReceivableStatus = 'pending' | 'paid' | 'overdue' | 'cancelled' | 'refunded';

export interface AccountReceivable extends BaseEntity {
  invoiceNumber: string;
  orderId: string;
  orderNumber: string;
  companyId: string;
  companyName: string;
  companyCnpj: string;
  
  installmentNumber: number; // Ex: 1 de 2
  totalInstallments: number;
  
  amount: number;
  dueDate: DateField;
  paidDate?: DateField;
  status: ReceivableStatus;
  
  paymentMethod: string;
  barcode?: string;
  ourNumber?: string; // "Nosso Número" do boleto bancário
  bankSlipUrl?: string;
  
  penaltyAmount?: number; // Multa por atraso
  interestAmount?: number; // Juros
  amountReceived?: number;
}

export interface CommissionRecord extends BaseEntity {
  salespersonId: string;
  salespersonName: string;
  orderId: string;
  orderTotalAmount: number;
  grossMarginAmount: number;
  commissionPercentage: number;
  commissionAmount: number;
  isPaid: boolean;
  paidAt?: DateField;
}
