import { NextResponse } from 'next/server';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import { DEFAULT_AI_PRICING_CATALOG } from '@/lib/ai-telemetry/pricing';
import type { AiModelPricing } from '@/types/ai';

interface InteractionsUsage {
  total_input_tokens?: number;
  total_output_tokens?: number;
  total_thought_tokens?: number;
  total_cached_tokens?: number;
  total_tokens?: number;
}

interface InteractionsResponse {
  output_text?: string;
  outputs?: Array<{ text?: string }>;
  usage?: InteractionsUsage;
  error?: { message?: string };
}

export async function POST() {
  const startedAt = Date.now();
  const modelName = 'gemini-3.5-flash-lite';
  const apiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENAI_API_KEY ||
    process.env.GOOGLE_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Chave GEMINI_API_KEY não configurada no servidor. Verifique seu .env ou Integrações.',
      },
      { status: 400 }
    );
  }

  try {
    const targetModels = DEFAULT_AI_PRICING_CATALOG.filter(
      (m) => m.provider === 'gemini' || m.provider === 'openai'
    ).map((m) => `${m.provider}:${m.model}`);

    const prompt = `Pesquise os preços públicos oficiais mais recentes em USD (dólares americanos) na documentação oficial da Google Gemini API e OpenAI API para os seguintes modelos:
${targetModels.join('\n')}

Retorne um JSON válido seguindo exatamente o schema solicitado:
- inputPer1MUsd: preço por 1 milhão de tokens de entrada em USD (0 se for modelo exclusivo de imagem/vídeo).
- outputPer1MUsd: preço por 1 milhão de tokens de saída em USD (0 se for modelo exclusivo de imagem/vídeo).
- imagePerUnitUsd: preço por imagem gerada em USD (apenas para modelos de imagem).
- videoPerSecondUsd: preço por segundo de vídeo em USD (apenas para modelos de vídeo).
- sourceNote: breve resumo da fonte oficial consultada.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelName,
          input: prompt,
          tools: [{ type: 'google_search' }],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                models: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      provider: { type: 'string', enum: ['gemini', 'openai'] },
                      model: { type: 'string' },
                      displayName: { type: 'string' },
                      inputPer1MUsd: { type: 'number' },
                      outputPer1MUsd: { type: 'number' },
                      imagePerUnitUsd: { type: 'number' },
                      videoPerSecondUsd: { type: 'number' },
                    },
                    required: [
                      'provider',
                      'model',
                      'displayName',
                      'inputPer1MUsd',
                      'outputPer1MUsd',
                    ],
                  },
                },
                sourceNote: { type: 'string' },
              },
              required: ['models', 'sourceNote'],
            },
          },
        }),
      }
    );

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Gemini Interactions API (${res.status}): ${errBody.slice(0, 300)}`);
    }

    const data = (await res.json()) as InteractionsResponse;
    const rawText =
      data.output_text ||
      data.outputs?.map((o) => o.text || '').join('') ||
      '{}';

    const parsed = JSON.parse(rawText) as {
      models?: Array<{
        provider: 'gemini' | 'openai';
        model: string;
        displayName: string;
        inputPer1MUsd: number;
        outputPer1MUsd: number;
        imagePerUnitUsd?: number;
        videoPerSecondUsd?: number;
      }>;
      sourceNote?: string;
    };

    const usage = data.usage;
    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'search',
      feature: 'ai_pricing_sync',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: {
        input: usage?.total_input_tokens ?? 0,
        output: usage?.total_output_tokens ?? 0,
        thinking: usage?.total_thought_tokens ?? 0,
        cached: usage?.total_cached_tokens ?? 0,
        total: usage?.total_tokens ?? 0,
      },
      media: { searchQueriesCount: 1 },
      inputSummary: `Sincronizar preços de ${targetModels.length} modelos via Interactions API + Google Search`,
      outputSummary: `${parsed.models?.length ?? 0} modelos atualizados.`,
    });

    const updatedModels: AiModelPricing[] = (parsed.models ?? []).map((item) => ({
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
      sourceNote: parsed.sourceNote || 'Atualizado via Gemini Interactions API + Google Search',
      syncedAt: new Date().toISOString(),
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
      inputSummary: 'Sincronizar preços de modelos via Interactions API',
      outputSummary: 'Falha na sincronização',
      errorMessage: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
