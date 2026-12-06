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

export type CashDirection = 'inflow' | 'outflow';

export type OutflowCategory =
  | 'cmv_fornecedores'
  | 'marketing_aquisicao'
  | 'pessoal_folha'
  | 'comissoes_vendas'
  | 'ocupacao_cd'
  | 'logistica_fretes'
  | 'impostos_tributos'
  | 'taxas_financeiras'
  | 'devolucoes_rma'
  | 'pro_labore_socios'
  | 'outros_operacionais';

export type InflowCategory =
  | 'venda_pedido'
  | 'aporte_socios'
  | 'capital_giro'
  | 'reembolso_fornecedor'
  | 'rendimentos_financeiros'
  | 'receita_avulsa'
  | 'outros_recebimentos';

export type CashEntryCategory = OutflowCategory | InflowCategory;

export type CashPaymentMethod =
  | 'pix'
  | 'boleto'
  | 'transferencia'
  | 'cartao_credito'
  | 'cartao_debito'
  | 'debito_automatico'
  | 'dinheiro'
  | 'outro';

export type CostCenter =
  | 'compras'
  | 'logistica_cd'
  | 'comercial'
  | 'engenharia'
  | 'marketing'
  | 'administrativo'
  | 'societario';

export type CashEntryStatus = 'paid' | 'pending';

export interface CashEntry extends BaseEntity {
  direction: CashDirection;
  description: string;
  amount: number;
  category: CashEntryCategory;
  costCenter?: CostCenter;
  paymentMethod: CashPaymentMethod;
  status: CashEntryStatus;
  entryDate: DateField;
  paidAt?: DateField | null;
  dueDate?: DateField | null;
  counterparty?: string; // Fornecedor, Sócio, Banco ou Pagador
  relatedOrderNumber?: string;
  invoiceOrDocNumber?: string;
  notes?: string;
  createdByUid: string;
  createdByName?: string;
}
