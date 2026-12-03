import { BaseEntity } from '../common';
import { TierPrice } from '../catalog';

export interface CartItem {
  id: string; // SKU ou SKU_Custom
  productId: string;
  sku: string;
  partNumber: string;
  name: string;
  imageUrl?: string;
  manufacturerName: string;
  quantity: number;
  unitPrice: number; // Preço unitário ajustado pela faixa
  tierPrices: TierPrice[];
  moq: number;
  orderMultiple: number;
  customerReference?: string; // Código de referência interna do cliente / Centro de Custo
  leadTimeDays?: number;
  inStock: boolean;
  addedAt: string;
}

export interface CartCoupon {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  appliedDiscount: number;
}

export interface CartShippingEstimate {
  postalCode: string;
  carrierName: string;
  serviceName: string; // Ex: "Sedex", "Transportadora Jadlog", "Rodonaves"
  cost: number;
  deliveryDays: number;
}

export interface Cart extends BaseEntity {
  userId?: string; // UID do Firebase se logado
  companyId?: string; // ID da empresa B2B
  sessionId?: string; // Cookie ID se anônimo no localStorage/sessão temporária
  items: CartItem[];
  coupon?: CartCoupon;
  shippingEstimate?: CartShippingEstimate;
  
  // Totais Calculados
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  taxTotal: number;
  grandTotal: number;
}
