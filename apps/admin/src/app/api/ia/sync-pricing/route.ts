import { NextRequest, NextResponse } from 'next/server';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import type { AiModelPricing, AiWorkTopic } from '@/types/ai';

interface InteractionsUsage {
  total_input_tokens?: number;
  total_output_tokens?: number;
  total_thought_tokens?: number;
  total_cached_tokens?: number;
  total_tokens?: number;
}

interface InteractionsOutputItem {
  type?: string;
  text?: string;
  content?: string | Array<{ type?: string; text?: string }>;
}

interface InteractionsResponse {
  output_text?: string;
  outputs?: InteractionsOutputItem[];
  usage?: InteractionsUsage;
  error?: { message?: string };
}

function extractTextFromInteraction(data: InteractionsResponse): string {
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  if (!Array.isArray(data.outputs)) return '';

  const parts: string[] = [];
  for (const item of data.outputs) {
    if (typeof item.text === 'string' && item.text.trim()) {
      parts.push(item.text);
    } else if (typeof item.content === 'string' && item.content.trim()) {
      parts.push(item.content);
    } else if (Array.isArray(item.content)) {
      for (const c of item.content) {
        if (typeof c?.text === 'string' && c.text.trim()) {
          parts.push(c.text);
        }
      }
    }
  }
  return parts.join('\n').trim();
}

function parseJsonResponse(raw: string): {
  models?: Array<{
    provider: string;
    model: string;
    displayName: string;
    workTopic: AiWorkTopic;
    inputPer1MUsd: number;
    outputPer1MUsd: number;
    imagePerUnitUsd?: number;
    videoPerSecondUsd?: number;
  }>;
  sourceNote?: string;
} {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const jsonSlice =
    firstBrace !== -1 && lastBrace > firstBrace
      ? cleaned.slice(firstBrace, lastBrace + 1)
      : cleaned;

  return JSON.parse(jsonSlice || '{}');
}

export async function POST(req: NextRequest) {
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
    const body = (await req.json().catch(() => ({}))) as {
      mode?: 'existing' | 'discover';
      existingModels?: Array<{ provider: string; model: string }>;
    };
    const mode = body.mode === 'discover' ? 'discover' : 'existing';
    const existingList = (body.existingModels || [])
      .map((m) => `${m.provider}:${m.model}`)
      .filter(Boolean);

    if (mode === 'existing' && existingList.length === 0) {
      return NextResponse.json(
        {
          error:
            'Nenhum modelo cadastrado no sistema ainda. Use o modo "Procurar Atualizações" para descobrir modelos do mercado.',
        },
        { status: 400 }
      );
    }

    const targetPrompt =
      mode === 'existing'
        ? `Informe os preços atuais em USD e detalhes para os seguintes modelos já cadastrados:\n${existingList.join('\n')}`
        : `Liste os principais modelos de IA mais recentes e seus motores das grandes empresas (Google Gemini, OpenAI, Anthropic, DeepSeek, xAI, Groq), cobrindo todos os tópicos de trabalho:
- conversations (Conversas e Texto)
- documents (Documentos e Análise)
- image (Imagem)
- video (Vídeo)
- audio (Áudio e Voz)`;

    const prompt = `${targetPrompt}

Retorne um JSON válido seguindo exatamente o schema solicitado:
- provider: empresa em minúsculas (gemini, openai, anthropic, deepseek, xai, groq).
- model: ID exato do modelo na API.
- displayName: nome amigável do modelo.
- workTopic: exatamente um de: conversations, documents, image, video, audio, other.
- inputPer1MUsd: preço por 1M tokens de entrada em USD (0 se for exclusivo de mídia).
- outputPer1MUsd: preço por 1M tokens de saída em USD (0 se for exclusivo de mídia).
- imagePerUnitUsd: opcional, preço por imagem em USD.
- videoPerSecondUsd: opcional, preço por segundo de vídeo em USD.
- sourceNote: breve nota sobre a referência dos preços.`;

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
                      provider: { type: 'string' },
                      model: { type: 'string' },
                      displayName: { type: 'string' },
                      workTopic: {
                        type: 'string',
                        enum: ['conversations', 'documents', 'image', 'video', 'audio', 'other'],
                      },
                      inputPer1MUsd: { type: 'number' },
                      outputPer1MUsd: { type: 'number' },
                      imagePerUnitUsd: { type: 'number' },
                      videoPerSecondUsd: { type: 'number' },
                    },
                    required: [
                      'provider',
                      'model',
                      'displayName',
                      'workTopic',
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
    const rawText = extractTextFromInteraction(data);

    if (!rawText) {
      throw new Error(
        `A API do Gemini retornou resposta vazia. Payload recebido: ${JSON.stringify(data).slice(0, 300)}`
      );
    }

    const parsed = parseJsonResponse(rawText);
    const rawModels = parsed.models ?? [];

    if (rawModels.length === 0) {
      throw new Error(
        `A consulta foi executada, mas nenhum modelo veio no JSON. Retorno: ${rawText.slice(0, 250)}`
      );
    }

    const usage = data.usage;
    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'search',
      feature: mode === 'discover' ? 'ai_market_discovery' : 'ai_pricing_sync',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: {
        input: usage?.total_input_tokens ?? 0,
        output: usage?.total_output_tokens ?? 0,
        thinking: usage?.total_thought_tokens ?? 0,
        cached: usage?.total_cached_tokens ?? 0,
        total: usage?.total_tokens ?? 0,
      },
      inputSummary:
        mode === 'discover'
          ? 'Consulta Inteligente: listar modelos de IA mais recentes'
          : `Consulta Inteligente: atualizar ${existingList.length} modelos existentes`,
      outputSummary: `${rawModels.length} modelos retornados.`,
    });

    const models: AiModelPricing[] = rawModels.map((item) => {
      const cleanProvider = item.provider.trim().toLowerCase();
      return {
        id: `${cleanProvider}:${item.model}`,
        provider: cleanProvider,
        model: item.model,
        displayName: item.displayName,
        workTopic: item.workTopic || 'other',
        description: '',
        speedRating: 'fast',
        qualityRating: 'high',
        contextWindowTokens: 1_000_000,
        pricing: {
          inputPer1MUsd: Number(item.inputPer1MUsd) || 0,
          outputPer1MUsd: Number(item.outputPer1MUsd) || 0,
          ...(item.imagePerUnitUsd !== undefined
            ? { imagePerUnitUsd: Number(item.imagePerUnitUsd) || 0 }
            : {}),
          ...(item.videoPerSecondUsd !== undefined
            ? { videoPerSecondUsd: Number(item.videoPerSecondUsd) || 0 }
            : {}),
        },
        isActive: true,
      };
    });

    return NextResponse.json({
      models,
      sourceNote: parsed.sourceNote || 'Atualizado via Gemini Interactions API',
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro na Consulta Inteligente.';
    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'search',
      feature: 'ai_pricing_sync',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      inputSummary: 'Consulta Inteligente de modelos e preços',
      outputSummary: 'Falha na consulta',
      errorMessage: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
