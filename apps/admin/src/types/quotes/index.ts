import { BaseEntity, Address, DateField } from '../common';

export type QuoteStatus = 
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'awaiting_supplier'
  | 'responded'
  | 'negotiating'
  | 'approved'
  | 'rejected'
  | 'expired'
  | 'converted_to_order';

export interface QuoteItemRequest {
  id: string;
  isCatalogProduct: boolean;
  productId?: string;
  sku?: string;
  partNumber: string;
  productName: string;
  manufacturerName?: string;
  requestedQuantity: number;
  targetPrice?: number; // Preço-alvo desejado pelo cliente
  specNotes?: string;
  attachmentUrls?: string[];
}

export interface QuoteItemProposal {
  itemId: string; // Id correspondente ao QuoteItemRequest
  offeredSku?: string;
  offeredPartNumber: string;
  offeredProductName: string;
  offeredManufacturerName: string;
  isAlternative: boolean; // Se for substituto equivalente
  quantity: number;
  unitCost: number; // Visível apenas no Admin
  unitPrice: number; // Preço ofertado ao cliente
  totalPrice: number;
  sourcingType?: 'local_stock' | 'supplier_crossdock' | 'supplier_dropship';
  leadTimeDays: number;
  notes?: string;
}

export interface QuoteMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'client' | 'admin';
  message: string;
  attachmentUrls?: string[];
  sentAt: DateField;
}

export interface QuoteHistoryEvent {
  id: string;
  timestamp: DateField;
  status: QuoteStatus;
  actorId: string;
  actorName: string;
  description: string;
}

export interface Quote extends BaseEntity {
  quoteNumber: string; // Ex: "RFQ-2026-00124"
  userId: string;
  userEmail: string;
  userName: string;
  companyId: string;
  companyName: string;
  companyCnpj: string;
  
  status: QuoteStatus;
  assignedSalespersonId?: string;
  assignedSalespersonName?: string;

  // Itens
  requestedItems: QuoteItemRequest[];
  proposedItems?: QuoteItemProposal[];

  // Condições Comerciais
  deliveryAddress: Address;
  paymentTermsRequested?: string; // Ex: "Boleto 30/60 dias"
  paymentTermsOffered?: string;
  shippingTerms?: 'CIF' | 'FOB' | 'client_carrier';
  
  // Datas e SLAs
  expiresAt?: DateField; // Data de validade da proposta
  slaDeadline?: DateField; // SLA de resposta da equipe comercial

  // Valores Totais
  totalProposedAmount?: number;
  totalCostAmount?: number; // Apenas no Admin
  grossMarginPercent?: number; // Apenas no Admin

  // Anexos, Notas e Histórico
  attachments?: string[];
  projectReference?: string; // Ex: "Projeto Retrofit Linha 4"
  messages?: QuoteMessage[];
  history: QuoteHistoryEvent[];
}
