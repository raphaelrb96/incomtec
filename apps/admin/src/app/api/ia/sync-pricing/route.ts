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

interface InteractionsStep {
  type?: string;
  content?: Array<{
    type?: string;
    text?: string;
    data?: string;
  }>;
}

interface InteractionsResponse {
  output_text?: string;
  outputs?: InteractionsOutputItem[];
  steps?: InteractionsStep[];
  usage?: InteractionsUsage;
  error?: { message?: string };
}

function extractTextOutputs(data: InteractionsResponse): {
  textCandidates: string[];
  outputTypes: string[];
} {
  const textCandidates: string[] = [];
  const outputTypes: string[] = [];

  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    textCandidates.push(data.output_text.trim());
    outputTypes.push('output_text');
  }

  if (Array.isArray(data.steps)) {
    for (const step of data.steps) {
      if (Array.isArray(step.content)) {
        for (const part of step.content) {
          outputTypes.push(`step:${part.type || 'unknown'}`);
          if (
            part.type === 'thought' ||
            part.type === 'google_search_call' ||
            part.type === 'google_search_result'
          ) {
            continue;
          }
          if (typeof part.text === 'string' && part.text.trim()) {
            textCandidates.push(part.text.trim());
          }
        }
      }
    }
  }

  if (Array.isArray(data.outputs)) {
    for (const item of data.outputs) {
      outputTypes.push(item.type || 'unknown');
      if (
        item.type === 'thought' ||
        item.type === 'google_search_call' ||
        item.type === 'google_search_result'
      ) {
        continue;
      }
      if (typeof item.text === 'string' && item.text.trim()) {
        textCandidates.push(item.text.trim());
      } else if (typeof item.content === 'string' && item.content.trim()) {
        textCandidates.push(item.content.trim());
      } else if (Array.isArray(item.content)) {
        for (const c of item.content) {
          if (typeof c?.text === 'string' && c.text.trim()) {
            textCandidates.push(c.text.trim());
          }
        }
      }
    }
  }

  return { textCandidates, outputTypes };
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
    const firstBracket = cleaned.indexOf('[');

    // Caso 1: Array JSON no nível raiz: [ { provider, model, ... }, ... ]
    if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
      const lastBracket = cleaned.lastIndexOf(']');
      if (lastBracket > firstBracket) {
        const arrSlice = cleaned
          .slice(firstBracket, lastBracket + 1)
          .replace(/,\s*([}\]])/g, '$1');
        const arr = JSON.parse(arrSlice) as Array<
          NonNullable<ParsedPricingPayload['models']>[number] & { sourceNote?: string }
        >;
        if (Array.isArray(arr) && arr.length > 0 && arr[0]?.model) {
          return {
            models: arr,
            sourceNote: arr.find((x) => x.sourceNote)?.sourceNote,
          };
        }
      }
    }

    // Caso 2: Objeto JSON: { models: [...], sourceNote: "..." }
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace <= firstBrace) return null;

    const jsonSlice = cleaned
      .slice(firstBrace, lastBrace + 1)
      .replace(/,\s*([}\]])/g, '$1');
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
  outputTypes: string[];
} {
  const { textCandidates, outputTypes } = extractTextOutputs(data);

  for (let i = textCandidates.length - 1; i >= 0; i--) {
    const parsed = tryParseJsonResponse(textCandidates[i]);
    if (parsed) return { parsed, rawPreview: textCandidates[i], outputTypes };
  }

  const combined = textCandidates.join('\n');
  const parsedCombined = tryParseJsonResponse(combined);
  if (parsedCombined) return { parsed: parsedCombined, rawPreview: combined, outputTypes };

  return {
    parsed: null,
    rawPreview: textCandidates[textCandidates.length - 1] || '',
    outputTypes,
  };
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

  let debugPayload: Record<string, unknown> | undefined;
  let capturedTokens:
    | {
        input: number;
        output: number;
        thinking: number;
        cached: number;
        total: number;
      }
    | undefined;
  let capturedMedia: { searchQueriesCount: number } | undefined;
  let capturedRawText = '';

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

CONTRATO OBRIGATÓRIO DE SAÍDA (JSON ESTRITO):
- Retorne EXCLUSIVAMENTE um objeto JSON puro e válido.
- NÃO use blocos de código markdown (\`\`\`json ou \`\`\`).
- NÃO inclua nenhum texto, saudação ou explicação antes ou depois do JSON.
- O objeto raiz DEVE seguir exatamente esta estrutura:
{
  "models": [
    {
      "provider": "gemini",
      "model": "gemini-3.8-flash",
      "displayName": "Gemini 3.8 Flash",
      "workTopic": "conversations",
      "inputPer1MUsd": 0.30,
      "outputPer1MUsd": 2.50
    }
  ],
  "sourceNote": "Referência: ${currentMonthYear} (${currentYearMonthIso}) - resumo das fontes oficiais"
}

Regras dos campos:
- provider: empresa em minúsculas (gemini, openai, anthropic, deepseek, xai, groq).
- model: ID exato do modelo na API.
- displayName: nome amigável do modelo.
- workTopic: exatamente um de: conversations, documents, image, video, audio, other.
- inputPer1MUsd: número, preço por 1M tokens de entrada em USD (0 se for exclusivo de mídia).
- outputPer1MUsd: número, preço por 1M tokens de saída em USD (0 se for exclusivo de mídia).
- imagePerUnitUsd: número opcional, preço por imagem em USD.
- videoPerSecondUsd: número opcional, preço por segundo de vídeo em USD.
- sourceNote: string iniciando com "Referência: ${currentMonthYear} (${currentYearMonthIso})" citando as fontes oficiais consultadas.`;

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

    // Captura tokens e busca imediatamente antes de qualquer parsing para garantir custo real mesmo em caso de erro
    const usage = data.usage;
    capturedTokens = {
      input: usage?.total_input_tokens ?? 0,
      output: usage?.total_output_tokens ?? 0,
      thinking: usage?.total_thought_tokens ?? 0,
      cached: usage?.total_cached_tokens ?? 0,
      total: usage?.total_tokens ?? 0,
    };
    capturedMedia = { searchQueriesCount: 1 };

    const { parsed, rawPreview, outputTypes } = extractParsedFromInteraction(data);
    capturedRawText = rawPreview;

    if (!parsed || !parsed.models || parsed.models.length === 0) {
      debugPayload = {
        responseKeys: Object.keys(data),
        outputTypes,
        rawAiText: rawPreview,
      };
      throw new Error(
        `A API respondeu (chaves: [${Object.keys(data).join(', ')}], tipos: [${outputTypes.join(', ') || 'nenhum'}]), mas não foi possível extrair JSON válido de modelos. Trecho de texto: ${rawPreview.slice(0, 300) || '(nenhum bloco de texto retornado)'}`
      );
    }

    const rawModels = parsed.models;

    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'search',
      feature: mode === 'discover' ? 'ai_market_discovery' : 'ai_pricing_sync',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: capturedTokens,
      media: capturedMedia,
      inputSummary:
        mode === 'discover'
          ? 'Consulta Inteligente: listar modelos de IA mais recentes'
          : `Consulta Inteligente: atualizar ${existingList.length} modelos existentes`,
      outputSummary: `${rawModels.length} modelos retornados.`,
      outputPayload: {
        modelsCount: rawModels.length,
        sourceNote: parsed.sourceNote,
        rawAiText: rawPreview,
      },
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
      ...(capturedTokens ? { tokens: capturedTokens } : {}),
      ...(capturedMedia ? { media: capturedMedia } : {}),
      inputSummary: 'Consulta Inteligente de modelos e preços',
      outputSummary: 'Falha na interpretação (tokens e resposta bruta preservados)',
      ...(debugPayload || capturedRawText
        ? {
            outputPayload: {
              ...(debugPayload || {}),
              ...(capturedRawText ? { rawAiText: capturedRawText } : {}),
            },
          }
        : {}),
      errorMessage: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
