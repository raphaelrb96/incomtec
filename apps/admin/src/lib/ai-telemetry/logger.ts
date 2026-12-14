import { createDocData, queryDocs } from '@/lib/firestore/db';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { applyLedgerDeltaClient } from '@/lib/ledger/ledgerClient';
import type {
  AiActivityCategory,
  AiExecutionMode,
  AiMediaUsage,
  AiModelPricing,
  AiProvider,
  AiTokenUsage,
  AiUsageLog,
} from '@/types/ai';
import { calculateAiCostUsd, DEFAULT_USD_TO_BRL } from './pricing';

let cachedCatalog: AiModelPricing[] | null = null;
let cachedCatalogAt = 0;
const CATALOG_TTL_MS = 60_000;

async function getLivePricingCatalog(): Promise<AiModelPricing[] | undefined> {
  const now = Date.now();
  if (cachedCatalog && now - cachedCatalogAt < CATALOG_TTL_MS) {
    return cachedCatalog.length > 0 ? cachedCatalog : undefined;
  }
  try {
    const docs = await queryDocs<AiModelPricing>(COLLECTIONS.AI_PRICING_CATALOG);
    cachedCatalog = docs;
    cachedCatalogAt = now;
    return docs.length > 0 ? docs : undefined;
  } catch {
    return undefined;
  }
}

export interface RecordAiUsageInput {
  provider: AiProvider;
  model: string;
  category: AiActivityCategory;
  feature: string;
  mode?: AiExecutionMode;
  status: 'success' | 'error';
  latencyMs: number;
  tokens?: Partial<AiTokenUsage>;
  media?: AiMediaUsage;
  exchangeRateBrl?: number;
  inputSummary: string;
  outputSummary: string;
  inputPayload?: Record<string, unknown>;
  outputPayload?: Record<string, unknown>;
  errorMessage?: string;
  triggeredBy?: string;
}

function truncateText(text: string, max = 500): string {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}...` : text;
}

/**
 * Remove strings base64 extensas para evitar estourar o limite de 1MB do Firestore.
 */
function sanitizePayload(
  payload?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!payload) return undefined;
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (typeof value === 'string') {
      if (value.startsWith('data:') && value.length > 300) {
        sanitized[key] = `[base64_omitted len=${value.length}]`;
      } else {
        sanitized[key] = truncateText(value, 15000);
      }
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export async function recordAiUsage(
  input: RecordAiUsageInput
): Promise<string | null> {
  try {
    const mode: AiExecutionMode = input.mode ?? 'standard';
    const exchangeRateBrl = input.exchangeRateBrl ?? DEFAULT_USD_TO_BRL;

    const tokens: AiTokenUsage = {
      input: input.tokens?.input ?? 0,
      output: input.tokens?.output ?? 0,
      thinking: input.tokens?.thinking ?? 0,
      cached: input.tokens?.cached ?? 0,
      total:
        input.tokens?.total ??
        (input.tokens?.input ?? 0) +
          (input.tokens?.output ?? 0) +
          (input.tokens?.thinking ?? 0),
    };

    const liveCatalog = await getLivePricingCatalog();
    const costUsd = calculateAiCostUsd({
      provider: input.provider,
      model: input.model,
      mode,
      tokens,
      media: input.media,
      catalog: liveCatalog,
    });

    const costBrl = Number((costUsd * exchangeRateBrl).toFixed(6));

    const logEntry: AiUsageLog = {
      timestampIso: new Date().toISOString(),
      provider: input.provider,
      model: input.model,
      category: input.category,
      feature: input.feature,
      mode,
      status: input.status,
      latencyMs: Math.max(0, Math.round(input.latencyMs)),
      tokens,
      ...(input.media ? { media: input.media } : {}),
      costUsd,
      exchangeRateBrl,
      costBrl,
      inputSummary: truncateText(input.inputSummary, 400),
      outputSummary: truncateText(input.outputSummary, 400),
      ...(input.inputPayload
        ? { inputPayload: sanitizePayload(input.inputPayload) }
        : {}),
      ...(input.outputPayload
        ? { outputPayload: sanitizePayload(input.outputPayload) }
        : {}),
      ...(input.errorMessage
        ? { errorMessage: truncateText(input.errorMessage, 500) }
        : {}),
      ...(input.triggeredBy ? { triggeredBy: input.triggeredBy } : {}),
    };

    const createdId = await createDocData(COLLECTIONS.AI_USAGE_LOGS, logEntry);
    try {
      await applyLedgerDeltaClient({
        global: {
          'aiAndMedia.aiRequestsTotal': 1,
          'aiAndMedia.aiTokensTotal': tokens.total,
          'aiAndMedia.aiCostUsdTotal': costUsd,
        },
        period: {
          deltas: {
            aiTokens: tokens.total,
            aiCostUsd: costUsd,
          },
        },
      });
    } catch {
      // Não bloqueia telemetria caso ledger falhe
    }
    return createdId;
  } catch (err) {
    console.warn('[ai-telemetry] Falha ao registrar log de IA:', err);
    return null;
  }
}
