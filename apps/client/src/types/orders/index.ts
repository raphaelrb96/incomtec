import { BaseEntity, Address, DateField } from '../common';

export type OrderStatus = 
  | 'pending_payment'
  | 'payment_approved'
  | 'awaiting_supplier_po' // Compra em tempo real de item sem estoque local — aguardando OC ao fornecedor
  | 'in_transit_from_supplier' // Item vindo do fornecedor (cross-docking) para expedição
  | 'in_separation'
  | 'invoiced'
  | 'shipped'
  | 'partially_shipped'
  | 'delivered'
  | 'cancelled'
  | 'rma_returned';

export type OrderItemSourcingType = 'local_stock' | 'supplier_crossdock' | 'supplier_dropship';

export type PaymentMethod = 
  | 'credit_card'
  | 'pix'
  | 'bank_slip' // Boleto bancário à vista
  | 'b2b_credit_invoice' // Boleto a prazo faturado (28/56 dias)
  | 'wire_transfer';

export interface OrderItem {
  id: string;
  productId: string;
  sku: string;
  partNumber: string;
  name: string;
  manufacturerName: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number; // Custo unitário (CMV) herdado da cotação ou catálogo
  cmvTotal?: number;
  subtotal: number;
  ncm: string;
  customerReference?: string;
  fulfilledQuantity: number; // Suporte a envio fracionado/parcial
  // Rastreabilidade Híbrida (CD Local vs Compra no Fornecedor)
  sourcingType: OrderItemSourcingType;
  estimatedLeadTimeDays?: number;
  supplierName?: string;
  supplierPurchaseOrderNumber?: string; // Número da OC emitida para o fornecedor
  supplierStatus?: 'pending_po' | 'po_sent' | 'in_transit_to_cd' | 'arrived_at_cd' | 'dropshipped';
}

export interface OrderInvoice {
  nfeNumber: string;
  nfeSeries: string;
  nfeAccessKey: string; // Chave de 44 dígitos
  xmlUrl: string;
  danfePdfUrl: string;
  issuedAt: DateField;
}

export interface OrderShipment {
  id: string;
  carrierName: string;
  trackingNumber: string;
  trackingUrl?: string;
  shippedAt: DateField;
  deliveredAt?: DateField;
  items: { sku: string; quantity: number }[];
}

export interface OrderHistoryEvent {
  status: OrderStatus;
  timestamp: DateField;
  description: string;
  actorId?: string;
}

export interface Order extends BaseEntity {
  orderNumber: string; // Ex: "PED-2026-0842"
  userId: string;
  companyId: string;
  companyName: string;
  companyCnpj: string;
  
  status: OrderStatus;
  
  // Origem da Venda
  sourceQuoteId?: string; // Se converteu de uma Cotação
  salespersonId?: string; // Vendedor responsável
  purchaseOrderNumber?: string; // Número da Ordem de Compra (PO) do cliente
  purchaseOrderDocumentUrl?: string; // Anexo do PO do cliente

  // Itens e Totais
  items: OrderItem[];
  subtotal: number;
  discountTotal: number;
  shippingCost: number;
  taxTotal: number; // ICMS, ST, IPI
  grandTotal: number;

  // Endereços
  shippingAddress: Address;
  billingAddress: Address;

  // Pagamento
  paymentMethod: PaymentMethod;
  paymentStatus: 'pending' | 'authorized' | 'paid' | 'failed' | 'refunded';
  paymentDetails?: {
    gatewayTransactionId?: string;
    pixQrCode?: string;
    pixCode?: string;
    boletoBarcode?: string;
    boletoPdfUrl?: string;
    installmentsCount?: number;
    dueDate?: string;
  };

  // Faturamento e Logística
  invoices: OrderInvoice[];
  shipments: OrderShipment[];
  history: OrderHistoryEvent[];
  internalNotes?: string;
}
