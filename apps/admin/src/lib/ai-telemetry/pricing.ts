import type {
  AiExecutionMode,
  AiMediaUsage,
  AiModelPricing,
  AiProvider,
  AiTokenUsage,
} from '@/types/ai';

export const DEFAULT_USD_TO_BRL = 5.8;
export const DEFAULT_BRL_VARIANCE_MARGIN = 0.3;

export function getBrlCostRange(
  costBrl: number,
  margin = DEFAULT_BRL_VARIANCE_MARGIN
): { min: number; base: number; max: number } {
  const safe = Math.max(0, costBrl);
  return {
    min: Number((safe * (1 - margin)).toFixed(4)),
    base: Number(safe.toFixed(4)),
    max: Number((safe * (1 + margin)).toFixed(4)),
  };
}

/**
 * Catálogo inicial de preços e especificações Multi-Plataforma (USD).
 * Valores por 1M tokens ou por unidade de mídia/busca.
 */
export const DEFAULT_AI_PRICING_CATALOG: AiModelPricing[] = [
  // --- GOOGLE GEMINI ---
  {
    id: 'gemini:gemini-3.5-flash-lite',
    provider: 'gemini',
    model: 'gemini-3.5-flash-lite',
    displayName: 'Gemini 3.5 Flash-Lite',
    description: 'Modelo econômico de alta vazão para extração, catálogo e automações.',
    speedRating: 'ultra-fast',
    qualityRating: 'high',
    contextWindowTokens: 1_000_000,
    rateLimits: { rpm: 1000, tpm: 4_000_000 },
    pricing: {
      inputPer1MUsd: 0.30,
      outputPer1MUsd: 2.50,
      thinkingPer1MUsd: 2.50,
      cachedInputPer1MUsd: 0.03,
      searchPerQueryUsd: 0.014,
    },
    supportsFlex50PercentOff: true,
    isActive: true,
  },
  {
    id: 'gemini:gemini-3.8-flash',
    provider: 'gemini',
    model: 'gemini-3.8-flash',
    displayName: 'Gemini 3.8 Flash',
    description: 'Modelo rápido e multimodal de última geração para texto, visão e ferramentas.',
    speedRating: 'ultra-fast',
    qualityRating: 'high',
    contextWindowTokens: 1_000_000,
    rateLimits: { rpm: 1000, tpm: 4_000_000 },
    pricing: {
      inputPer1MUsd: 0.30,
      outputPer1MUsd: 2.50,
      thinkingPer1MUsd: 2.50,
      cachedInputPer1MUsd: 0.03,
      searchPerQueryUsd: 0.014,
    },
    supportsFlex50PercentOff: true,
    isActive: true,
  },
  {
    id: 'gemini:gemini-4-hydrogen',
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    displayName: 'Gemini 4 Hydrogen',
    description: 'Modelo flagship para raciocínio complexo, engenharia e análise B2B.',
    speedRating: 'deep-reasoning',
    qualityRating: 'flagship',
    contextWindowTokens: 2_000_000,
    rateLimits: { rpm: 150, tpm: 2_000_000 },
    pricing: {
      inputPer1MUsd: 1.25,
      outputPer1MUsd: 10.0,
      thinkingPer1MUsd: 10.0,
      cachedInputPer1MUsd: 0.31,
      searchPerQueryUsd: 0.014,
    },
    supportsFlex50PercentOff: true,
    isActive: true,
  },
  {
    id: 'gemini:gemini-nano-banana-3',
    provider: 'gemini',
    model: 'gemini-nano-banana-3',
    displayName: 'Nano Banana 3',
    description: 'Transparência alfa nativa, camadas, segmentação e resoluções até 8K.',
    speedRating: 'fast',
    qualityRating: 'flagship',
    contextWindowTokens: 131_072,
    pricing: {
      inputPer1MUsd: 1.5,
      outputPer1MUsd: 30.0,
      thinkingPer1MUsd: 7.5,
      imagePerUnitUsd: 0.0336,
    },
    isActive: true,
  },
  {
    id: 'gemini:gemini-nano-banana-2.1',
    provider: 'gemini',
    model: 'gemini-nano-banana-2.1',
    displayName: 'Nano Banana 2.1',
    description: 'Principal modelo de alta eficiência para geração e edição de imagens (1K–4K).',
    speedRating: 'fast',
    qualityRating: 'flagship',
    contextWindowTokens: 131_072,
    pricing: {
      inputPer1MUsd: 1.5,
      outputPer1MUsd: 30.0,
      thinkingPer1MUsd: 7.5,
      imagePerUnitUsd: 0.0336,
    },
    isActive: true,
  },
  {
    id: 'gemini:gemini-3.1-flash-lite-image',
    provider: 'gemini',
    model: 'gemini-3.1-flash-lite-image',
    displayName: 'Nano Banana 2 Lite',
    description: 'Modelo de imagem mais rápido (<2s) e econômico para 1K em alta escala.',
    speedRating: 'ultra-fast',
    qualityRating: 'standard',
    contextWindowTokens: 65_536,
    pricing: {
      inputPer1MUsd: 0.25,
      outputPer1MUsd: 30.0,
      thinkingPer1MUsd: 1.5,
      imagePerUnitUsd: 0.0336,
    },
    isActive: true,
  },
  {
    id: 'gemini:gemini-3.1-flash-image',
    provider: 'gemini',
    model: 'gemini-3.1-flash-image',
    displayName: 'Nano Banana 2',
    description: 'Geração de alta eficiência (0.5K–4K) com Image Search Grounding.',
    speedRating: 'fast',
    qualityRating: 'high',
    contextWindowTokens: 131_072,
    pricing: {
      inputPer1MUsd: 0.5,
      outputPer1MUsd: 60.0,
      thinkingPer1MUsd: 3.0,
      imagePerUnitUsd: 0.067,
    },
    isActive: true,
  },
  {
    id: 'gemini:gemini-3-pro-image',
    provider: 'gemini',
    model: 'gemini-3-pro-image',
    displayName: 'Nano Banana Pro',
    description: 'Qualidade máxima com raciocínio (Thinking) para instruções visuais complexas.',
    speedRating: 'balanced',
    qualityRating: 'flagship',
    contextWindowTokens: 65_536,
    pricing: {
      inputPer1MUsd: 2.0,
      outputPer1MUsd: 120.0,
      thinkingPer1MUsd: 12.0,
      imagePerUnitUsd: 0.134,
    },
    isActive: true,
  },
  {
    id: 'gemini:gemini-2.5-flash-image',
    provider: 'gemini',
    model: 'gemini-2.5-flash-image',
    displayName: 'Nano Banana (Legado)',
    description: 'Modelo legado da série Nano Banana.',
    speedRating: 'fast',
    qualityRating: 'standard',
    contextWindowTokens: 65_536,
    pricing: {
      inputPer1MUsd: 0.3,
      outputPer1MUsd: 30.0,
      thinkingPer1MUsd: 2.5,
      imagePerUnitUsd: 0.039,
    },
    isActive: true,
  },
  {
    id: 'gemini:veo-2.0-generate-001',
    provider: 'gemini',
    model: 'veo-2.0-generate-001',
    displayName: 'Veo 2',
    description: 'Geração de vídeos em alta definição a partir de texto ou imagem.',
    speedRating: 'balanced',
    qualityRating: 'flagship',
    contextWindowTokens: 4096,
    pricing: {
      inputPer1MUsd: 0,
      outputPer1MUsd: 0,
      videoPerSecondUsd: 0.35,
    },
    isActive: true,
  },
  {
    id: 'gemini:gemini-omni-1.2-flash',
    provider: 'gemini',
    model: 'gemini-omni-1.2-flash',
    displayName: 'Gemini Omni 1.2 Flash',
    description: 'Edição e geração de vídeo multimodal com áudio integrado.',
    speedRating: 'fast',
    qualityRating: 'high',
    contextWindowTokens: 128_000,
    pricing: {
      inputPer1MUsd: 0.30,
      outputPer1MUsd: 1.20,
      videoPerSecondUsd: 0.25,
    },
    isActive: true,
  },

  // --- OPENAI ---
  {
    id: 'openai:gpt-4o',
    provider: 'openai',
    model: 'gpt-4o',
    displayName: 'GPT-4o',
    description: 'Modelo flagship multimodal da OpenAI.',
    speedRating: 'fast',
    qualityRating: 'flagship',
    contextWindowTokens: 128_000,
    rateLimits: { rpm: 500, tpm: 800_000 },
    pricing: {
      inputPer1MUsd: 2.50,
      outputPer1MUsd: 10.0,
      cachedInputPer1MUsd: 1.25,
    },
    supportsFlex50PercentOff: true,
    isActive: true,
  },
  {
    id: 'openai:gpt-4o-mini',
    provider: 'openai',
    model: 'gpt-4o-mini',
    displayName: 'GPT-4o Mini',
    description: 'Modelo econômico da OpenAI para tarefas rápidas.',
    speedRating: 'ultra-fast',
    qualityRating: 'standard',
    contextWindowTokens: 128_000,
    pricing: {
      inputPer1MUsd: 0.15,
      outputPer1MUsd: 0.60,
      cachedInputPer1MUsd: 0.075,
    },
    supportsFlex50PercentOff: true,
    isActive: true,
  },
  {
    id: 'openai:gpt-image-1',
    provider: 'openai',
    model: 'gpt-image-1',
    displayName: 'GPT Image 1',
    description: 'Geração de imagens OpenAI.',
    speedRating: 'balanced',
    qualityRating: 'flagship',
    contextWindowTokens: 4096,
    pricing: {
      inputPer1MUsd: 5.0,
      outputPer1MUsd: 0,
      imagePerUnitUsd: 0.04,
    },
    isActive: true,
  },

  // --- ANTHROPIC ---
  {
    id: 'anthropic:claude-3-7-sonnet',
    provider: 'anthropic',
    model: 'claude-3-7-sonnet',
    displayName: 'Claude 3.7 Sonnet',
    description: 'Alta precisão em textos técnicos, código e raciocínio.',
    speedRating: 'balanced',
    qualityRating: 'flagship',
    contextWindowTokens: 200_000,
    pricing: {
      inputPer1MUsd: 3.0,
      outputPer1MUsd: 15.0,
      cachedInputPer1MUsd: 0.30,
    },
    supportsFlex50PercentOff: true,
    isActive: true,
  },
];

export function findModelPricing(
  provider: AiProvider,
  model: string,
  catalog: AiModelPricing[] = DEFAULT_AI_PRICING_CATALOG
): AiModelPricing | undefined {
  const normalized = model.replace(/^models\//, '').toLowerCase();
  return catalog.find(
    (item) =>
      item.provider === provider &&
      (item.model.toLowerCase() === normalized ||
        normalized.startsWith(item.model.toLowerCase()))
  );
}

export function calculateAiCostUsd(params: {
  provider: AiProvider;
  model: string;
  mode?: AiExecutionMode;
  tokens?: Partial<AiTokenUsage>;
  media?: AiMediaUsage;
  catalog?: AiModelPricing[];
}): number {
  const pricingEntry = findModelPricing(
    params.provider,
    params.model,
    params.catalog
  );
  if (!pricingEntry) return 0;

  const p = pricingEntry.pricing;
  const t = params.tokens ?? {};
  const inputTokens = Math.max(0, t.input ?? 0);
  const outputTokens = Math.max(0, t.output ?? 0);
  const thinkingTokens = Math.max(0, t.thinking ?? 0);
  const cachedTokens = Math.max(0, t.cached ?? 0);

  let tokenCost =
    (inputTokens / 1_000_000) * p.inputPer1MUsd +
    (outputTokens / 1_000_000) * p.outputPer1MUsd +
    (thinkingTokens / 1_000_000) * (p.thinkingPer1MUsd ?? p.outputPer1MUsd) +
    (cachedTokens / 1_000_000) * (p.cachedInputPer1MUsd ?? p.inputPer1MUsd);

  if (
    (params.mode === 'flex' || params.mode === 'batch') &&
    pricingEntry.supportsFlex50PercentOff
  ) {
    tokenCost *= 0.5;
  }

  const m = params.media ?? {};
  // Se o modelo ja reportou tokens de saida e possui tarifa de tokens, nao cobra imagePerUnitUsd em duplicidade
  const shouldBillImageUnit = !(outputTokens > 0 && p.outputPer1MUsd > 0);
  const mediaCost =
    (shouldBillImageUnit ? (m.imagesCount ?? 0) * (p.imagePerUnitUsd ?? 0) : 0) +
    (m.videoSeconds ?? 0) * (p.videoPerSecondUsd ?? 0) +
    (m.searchQueriesCount ?? 0) * (p.searchPerQueryUsd ?? 0);

  return Number((tokenCost + mediaCost).toFixed(6));
}
