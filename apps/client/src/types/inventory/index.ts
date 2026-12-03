import { BaseEntity, DateField } from '../common';
import { FulfillmentMode } from '../catalog';

export type InventoryMovementType = 
  | 'purchase_entry' // Entrada por compra
  | 'sales_reservation' // Reserva por pedido emitido
  | 'sales_dispatch' // Saída efetiva pós faturamento
  | 'manual_adjustment' // Ajuste de inventário
  | 'rma_return' // Retorno por devolução
  | 'transfer'; // Transferência entre depósitos

export interface WarehouseLocation {
  warehouseId: string;
  warehouseName: string; // Ex: "CD Principal - Joinville", "Almoxarifado SP"
  aisle?: string; // Corredor
  shelf?: string; // Prateleira
  bin?: string; // Gaveta
  quantityOnHand: number; // Físico
  quantityReserved: number; // Reservado para pedidos
  quantityAvailable: number; // Disponível para venda (onHand - reserved)
}

export interface InventoryMovement extends BaseEntity {
  sku: string;
  movementType: InventoryMovementType;
  quantity: number; // Positivo para entrada, negativo para saída
  previousQuantity: number;
  newQuantity: number;
  warehouseId: string;
  orderId?: string;
  reason?: string;
  performedByUserId: string;
  performedByUserName: string;
}

export interface ProductInventory extends BaseEntity {
  productId: string;
  sku: string;
  
  // Totais
  totalOnHand: number;
  totalReserved: number;
  totalAvailable: number;
  
  // Parâmetros de Gestão
  minStockLevel: number; // Ponto de ressuprimento / reposição
  maxStockLevel?: number;
  leadTimeDays: number; // Prazo de fornecedor
  isLowStockAlertActive: boolean;

  // Localizações
  locations: WarehouseLocation[];

  // Estoque do Fornecedor / Fabricante (Operação Híbrida / Cross-Docking / Backorder)
  fulfillmentMode: FulfillmentMode;
  allowDirectPurchaseFromSupplier: boolean; // Mantém venda em tempo real ativa mesmo com saldo local = 0
  primarySupplierName?: string;
  supplierStockQuantity?: number;
  supplierLeadTimeDays?: number;
  supplierSyncUpdatedAt?: DateField;
  
  lastRestockedAt?: DateField;
}
