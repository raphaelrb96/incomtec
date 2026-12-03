import { BaseEntity, DateField } from '../common';

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketStatus = 'open' | 'in_progress' | 'waiting_client' | 'resolved' | 'closed';
export type TicketCategory = 'technical_application' | 'commercial' | 'shipping_logistics' | 'finance' | 'rma_return';

export interface TicketMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderType: 'client' | 'agent';
  isInternalNote: boolean; // Comentário visível apenas para equipe interna
  message: string;
  attachmentUrls?: string[];
  createdAt: DateField;
}

export interface SupportTicket extends BaseEntity {
  ticketNumber: string; // Ex: "TK-2026-0521"
  userId: string;
  userName: string;
  userEmail: string;
  companyId?: string;
  companyName?: string;
  
  orderId?: string; // Se vinculado a um pedido específico
  quoteId?: string; // Se vinculado a uma cotação

  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;

  subject: string;
  assignedAgentId?: string;
  assignedAgentName?: string;

  messages: TicketMessage[];

  firstResponseAt?: DateField;
  resolvedAt?: DateField;
  satisfactionRating?: number; // CSAT 1 a 5
  feedbackComment?: string;
}
