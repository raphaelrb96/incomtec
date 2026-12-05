export type ConversionProvider = 'meta' | 'google';

export interface Pipeline {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  isDefault?: boolean;
  order?: number;
  createdAt?: string | Date;
  updatedAt?: string | Date;
  config?: {
    sorting?: {
      field: 'createdAt' | 'name' | 'value' | 'updatedAt';
      direction: 'asc' | 'desc';
    };
    display?: {
      showAvatar?: boolean;
      showEmail?: boolean;
      showPhone?: boolean;
      showTags?: boolean;
      showValue?: boolean;
      showDocument?: boolean;
    };
  };
}

export interface Stage {
  id: string;
  tenantId: string;
  pipelineId: string;
  name: string;
  color?: string;
  order: number;
  // Eventos de conversão vinculados à etapa (Meta Ads e Google Ads / GA4)
  metaConversionEventName?: string;
  googleConversionEventName?: string;
  conversionEventValue?: number;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface LeadAddress {
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  zipCode?: string;
}

export interface AdReferral {
  source_url?: string;
  source_id?: string;
  source_type?: string;
  headline?: string;
  body?: string;
  ctwa_clid?: string;
  media_type?: string;
  image_url?: string;
  thumbnail_url?: string;
}

export interface Lead {
  id: string;
  tenantId: string;
  name: string;
  companyName?: string;
  email?: string;
  phone?: string;
  document?: string;
  profileImageUrl?: string;

  // Posicionamento no Funil
  status: string; // ID da Stage atual
  pipelineId: string;
  globalOrder?: number;
  stageOrder?: number;

  // Segmentação e Valores Dinâmicos
  tags?: string[];
  acceptsQuotes?: boolean;
  customValues?: {
    value?: number;
    [key: string]: unknown;
  };
  address?: LeadAddress;

  // Contexto Comercial
  lastInterestedProductId?: string;
  lastInterestedProductName?: string;
  lastInterestedProductValue?: number;

  // Atribuição e Rastreamento (Meta CAPI + Google Ads)
  lastAdReferral?: AdReferral;
  adId?: string;
  ctwa_clid?: string;
  fbc?: string;
  fbp?: string;
  gclid?: string;
  ip?: string;
  userAgent?: string;
  lastConversionEvent?: string;
  lastConversionEventAt?: string | Date;
  trackingHistory?: Record<string, unknown>;

  // Automação
  activeFlowId?: string | null;
  currentStepId?: string | null;
  isAutomationPaused?: boolean;

  // Timestamps
  initialContactAt?: string | Date;
  lastInteraction?: string | Date;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface LeadNote {
  id: string;
  leadId: string;
  content: string;
  type: 'system' | 'user';
  metadata?: Record<string, unknown>;
  createdAt: string | Date;
}

export interface MetadataCounters {
  totalLeads: number;
  updatedAt: string | Date;
}
