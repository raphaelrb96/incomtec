import { NextResponse } from 'next/server';
import { z } from 'genkit';
import { ai } from '@/lib/genkit';
import { googleAI } from '@genkit-ai/googleai';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import { DEFAULT_AI_PRICING_CATALOG } from '@/lib/ai-telemetry/pricing';
import type { AiModelPricing } from '@/types/ai';

const PricingUpdateSchema = z.object({
  models: z.array(
    z.object({
      provider: z.enum(['gemini', 'openai']),
      model: z.string(),
      displayName: z.string(),
      inputPer1MUsd: z.number(),
      outputPer1MUsd: z.number(),
      imagePerUnitUsd: z.number().optional(),
      videoPerSecondUsd: z.number().optional(),
    })
  ),
  sourceNote: z.string(),
});

export async function POST() {
  const startedAt = Date.now();
  const modelName = 'gemini-2.5-flash';

  try {
    const targetModels = DEFAULT_AI_PRICING_CATALOG.filter(
      (m) => m.provider === 'gemini' || m.provider === 'openai'
    ).map((m) => `${m.provider}:${m.model}`);

    const response = await ai.generate({
      model: googleAI.model(modelName),
      output: { schema: PricingUpdateSchema },
      prompt: `Você é um especialista em APIs de IA.
Retorne os preços públicos oficiais mais recentes em USD (dólares americanos) para os seguintes modelos:
${targetModels.join('\n')}

Regras:
- inputPer1MUsd: preço por 1 milhão de tokens de entrada em USD (0 se for modelo exclusivo de imagem/vídeo).
- outputPer1MUsd: preço por 1 milhão de tokens de saída em USD (0 se for modelo exclusivo de imagem/vídeo).
- imagePerUnitUsd: preço por imagem gerada em USD (apenas para modelos de imagem).
- videoPerSecondUsd: preço por segundo de vídeo em USD (apenas para modelos de vídeo).
- sourceNote: breve resumo da referência utilizada.`,
    });

    const parsed = response.output;
    const usage = response.usage;

    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'search',
      feature: 'ai_pricing_sync',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: {
        input: usage?.inputTokens ?? 0,
        output: usage?.outputTokens ?? 0,
        thinking: usage?.thoughtsTokens ?? 0,
        cached: usage?.cachedContentTokens ?? 0,
        total: usage?.totalTokens ?? 0,
      },
      inputSummary: `Sincronizar preços de ${targetModels.length} modelos (Gemini / OpenAI)`,
      outputSummary: `${parsed?.models?.length ?? 0} modelos atualizados via IA.`,
    });

    const nowIso = new Date().toISOString();
    const updatedModels: AiModelPricing[] = (parsed?.models ?? []).map((item) => ({
      id: `${item.provider}:${item.model}`,
      provider: item.provider,
      model: item.model,
      displayName: item.displayName,
      description: '',
      speedRating: 'fast',
      qualityRating: 'high',
      contextWindowTokens: 1_000_000,
      pricing: {
        inputPer1MUsd: item.inputPer1MUsd,
        outputPer1MUsd: item.outputPer1MUsd,
        ...(item.imagePerUnitUsd !== undefined
          ? { imagePerUnitUsd: item.imagePerUnitUsd }
          : {}),
        ...(item.videoPerSecondUsd !== undefined
          ? { videoPerSecondUsd: item.videoPerSecondUsd }
          : {}),
      },
      isActive: true,
    }));

    return NextResponse.json({
      models: updatedModels,
      sourceNote: parsed?.sourceNote || 'Atualizado via Gemini AI',
      syncedAt: nowIso,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao sincronizar preços com IA.';
    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'search',
      feature: 'ai_pricing_sync',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      inputSummary: 'Sincronizar preços de modelos com IA',
      outputSummary: 'Falha na sincronização',
      errorMessage: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
