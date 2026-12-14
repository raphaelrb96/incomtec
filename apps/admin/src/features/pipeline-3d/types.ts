export type UniverseWorld = 'macro' | 'agents';

export type MacroStationId =
  | 'entry_ai'
  | 'depot_pending'
  | 'depot_analyzed'
  | 'depot_published'
  | 'depot_available'
  | 'exit_storefront';

export type AgentStationId =
  | 'agent_taxonomy'
  | 'agent_brands'
  | 'agent_architect'
  | 'agent_bestsellers'
  | 'agent_executors'
  | 'agent_validator';

export type StationId = MacroStationId | AgentStationId;

export type StackTier = 'empty' | 'low' | 'medium' | 'high' | 'very_high';

export const STACK_LEVEL_THRESHOLDS = {
  lowMax: 15,
  mediumMax: 60,
  highMax: 200,
} as const;

export function resolveStackTier(count: number): StackTier {
  if (count <= 0) return 'empty';
  if (count <= STACK_LEVEL_THRESHOLDS.lowMax) return 'low';
  if (count <= STACK_LEVEL_THRESHOLDS.mediumMax) return 'medium';
  if (count <= STACK_LEVEL_THRESHOLDS.highMax) return 'high';
  return 'very_high';
}

export const STACK_TIER_LABELS: Record<StackTier, string> = {
  empty: 'Vazio',
  low: 'Baixo',
  medium: 'Médio',
  high: 'Alto',
  very_high: 'Muito Alto',
};

export interface Pipeline3DSkuSummary {
  id: string;
  title: string;
  mpn: string;
  manufacturer: string;
  price?: number;
  costPrice?: number;
  costPriceUsd?: number;
  imageUrl?: string;
  status: string;
  isAnalyzed: boolean;
  inStock: boolean;
  departmentName: string;
  categoryName: string;
  planBrand?: string;
  planSubcategory?: string;
  planSubcollection?: string;
  expansionMode?: string;
  createdAtMs: number;
}

export interface ActivePlan3DSummary {
  id: string;
  categoryName: string;
  departmentName: string;
  totalBrands: number;
  totalSubcategories: number;
  totalSubcollections: number;
  totalBatches: number;
  completedBatches: number;
  totalGeneratedProducts: number;
  queueState: string;
  queueCurrentBatchTitle?: string;
  queueProcessedCount: number;
  queueTotalCount: number;
  queueCreatedSkus: number;
  queueLastError?: string;
  modelUsed?: string;
  updatedAtIso?: string;
}

export interface AiLog3DSummary {
  id: string;
  feature: string;
  model: string;
  status: string;
  inputSummary: string;
  outputSummary: string;
  latencyMs: number;
  totalTokens: number;
  createdAtMs: number;
}

export interface Pipeline3DTelemetry {
  loading: boolean;
  // Depósitos do Mundo 1
  depots: {
    pending: Pipeline3DSkuSummary[];
    analyzed: Pipeline3DSkuSummary[];
    published: Pipeline3DSkuSummary[];
    available: Pipeline3DSkuSummary[];
  };
  totalPipelineSkus: number;
  // Site Oficial (Saída)
  liveStorefrontProductsCount: number;
  // Sub-Universo Agentes (Mundo 2)
  totalCatalogBrands: number;
  plans: ActivePlan3DSummary[];
  runningPlans: ActivePlan3DSummary[];
  totalPlannedBatches: number;
  completedPlannedBatches: number;
  strategicAutoSkusCount: number;
  shallowFitSkusCount: number;
  recentAiLogs: AiLog3DSummary[];
  isAnyAiActive: boolean;
}

export interface ProjectedStationBadge {
  id: StationId;
  world: UniverseWorld;
  screenX: number;
  screenY: number;
  visible: boolean;
  hovered: boolean;
  selected: boolean;
}

export type LayoutMode = 'desktop_arc' | 'tablet_serpentine' | 'mobile_zigzag';
