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

function collectStrings(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') {
    if (node.trim()) out.push(node);
    return out;
  }
  if (Array.isArray(node)) {
    for (const item of node) collectStrings(item, out);
    return out;
  }
  if (node && typeof node === 'object') {
    for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
      if (
        key === 'id' ||
        key === 'status' ||
        key === 'usage' ||
        key === 'model' ||
        key === 'input' ||
        key === 'thought' ||
        key === 'thoughts'
      ) {
        continue;
      }
      collectStrings(val, out);
    }
  }
  return out;
}

interface ParsedPricingPayload {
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
}

function tryParseJsonResponse(raw: string): ParsedPricingPayload | null {
  try {
    const cleaned = raw
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '')
      .trim();

    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace <= firstBrace) return null;

    const jsonSlice = cleaned.slice(firstBrace, lastBrace + 1);
    const parsed = JSON.parse(jsonSlice) as ParsedPricingPayload;
    if (parsed && Array.isArray(parsed.models) && parsed.models.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function extractParsedFromInteraction(data: InteractionsResponse): {
  parsed: ParsedPricingPayload | null;
  rawPreview: string;
} {
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    const parsed = tryParseJsonResponse(data.output_text);
    if (parsed) return { parsed, rawPreview: data.output_text };
  }

  const strings = collectStrings(data);
  for (let i = strings.length - 1; i >= 0; i--) {
    const candidate = strings[i];
    if (!candidate.includes('models')) continue;
    const parsed = tryParseJsonResponse(candidate);
    if (parsed) return { parsed, rawPreview: candidate };
  }

  return { parsed: null, rawPreview: strings[strings.length - 1] || '' };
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

    const now = new Date();
    const currentMonthYear = now.toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
    const currentYearMonthIso = now.toISOString().slice(0, 7);

    const targetPrompt =
      mode === 'existing'
        ? `Data de referência obrigatória: ${currentMonthYear} (${currentYearMonthIso}). Pesquise na web os preços públicos oficiais mais recentes em USD vigentes em ${currentMonthYear} e novidades para os seguintes modelos já cadastrados:\n${existingList.join('\n')}`
        : `Data de referência obrigatória: ${currentMonthYear} (${currentYearMonthIso}). Pesquise na web os modelos de IA MAIS RECENTES e ATIVOS em ${currentMonthYear} das principais empresas (Google Gemini 3.5/3.8/4, Nano Banana, Gemini Omni/Veo; OpenAI; Anthropic Claude; DeepSeek; xAI Grok; Groq), cobrindo todos os tópicos de trabalho:
- conversations (Conversas e Texto)
- documents (Documentos e Análise)
- image (Imagem)
- video (Vídeo)
- audio (Áudio e Voz)

PROIBIDO retornar modelos antigos ou descontinuados (como Gemini 1.0, 1.5, 2.0, 2.5, GPT-3.5, Claude 2 ou 3.0). Retorne APENAS modelos atuais e ativos em ${currentMonthYear}.`;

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
- sourceNote: breve nota iniciando com "Referência: ${currentMonthYear} (${currentYearMonthIso})" e citando as fontes oficiais consultadas.`;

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
        }),
      }
    );

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Gemini Interactions API (${res.status}): ${errBody.slice(0, 300)}`);
    }

    const data = (await res.json()) as InteractionsResponse;
    const { parsed, rawPreview } = extractParsedFromInteraction(data);

    if (!parsed || !parsed.models || parsed.models.length === 0) {
      throw new Error(
        `Não foi possível extrair os modelos do JSON retornado. Trecho recebido: ${rawPreview.slice(0, 260) || '(vazio)'}`
      );
    }

    const rawModels = parsed.models;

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
