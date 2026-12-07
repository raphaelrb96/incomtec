export type AiProvider = 'gemini' | 'openai' | 'anthropic' | (string & {});

export type AiWorkTopic =
  | 'conversations'
  | 'documents'
  | 'image'
  | 'video'
  | 'audio'
  | 'other';

export type AiActivityCategory =
  | 'video'
  | 'image'
  | 'products'
  | 'seo'
  | 'text'
  | 'search'
  | 'embedding'
  | 'other';

export type AiExecutionMode = 'standard' | 'flex' | 'batch' | 'live';

export interface AiTokenUsage {
  input: number;
  output: number;
  thinking: number;
  cached: number;
  total: number;
}

export interface AiMediaUsage {
  imagesCount?: number;
  videoSeconds?: number;
  searchQueriesCount?: number;
}

export interface AiUsageLog {
  id?: string;
  createdAt?: unknown;
  timestampIso: string;
  provider: AiProvider;
  model: string;
  category: AiActivityCategory;
  feature: string;
  mode: AiExecutionMode;
  status: 'success' | 'error';
  latencyMs: number;
  tokens: AiTokenUsage;
  media?: AiMediaUsage;
  costUsd: number;
  exchangeRateBrl: number;
  costBrl: number;
  inputSummary: string;
  outputSummary: string;
  inputPayload?: Record<string, unknown>;
  outputPayload?: Record<string, unknown>;
  errorMessage?: string;
  triggeredBy?: string;
}

export interface AiModelPricing {
  id: string;
  provider: AiProvider;
  model: string;
  displayName: string;
  workTopic?: AiWorkTopic;
  generatableTypes?: AiWorkTopic[];
  description: string;
  speedRating: 'ultra-fast' | 'fast' | 'balanced' | 'deep-reasoning';
  qualityRating: 'standard' | 'high' | 'flagship';
  contextWindowTokens: number;
  rateLimits?: {
    rpm?: number;
    tpm?: number;
  };
  pricing: {
    inputPer1MUsd: number;
    outputPer1MUsd: number;
    thinkingPer1MUsd?: number;
    cachedInputPer1MUsd?: number;
    imagePerUnitUsd?: number;
    videoPerSecondUsd?: number;
    searchPerQueryUsd?: number;
  };
  supportsFlex50PercentOff?: boolean;
  isActive: boolean;
}
