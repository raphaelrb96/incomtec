import { NextRequest, NextResponse } from 'next/server';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';

export interface DiscoveredProviderModel {
  id: string;
  displayName: string;
  description?: string;
  methods?: string[];
  inputLimit?: number;
  outputLimit?: number;
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  let provider = 'gemini';

  try {
    const body = (await req.json()) as {
      provider?: string;
      apiKey?: string;
    };
    provider = (body.provider || 'gemini').trim().toLowerCase();
    const rawKey = (body.apiKey || '').trim();

    if (provider === 'gemini') {
      const key =
        rawKey ||
        process.env.GEMINI_API_KEY ||
        process.env.GOOGLE_GENAI_API_KEY ||
        process.env.GOOGLE_API_KEY;

      if (!key) {
        return NextResponse.json(
          { error: 'Informe ou configure a Gemini API Key para consultar os modelos.' },
          { status: 400 }
        );
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(
          key
        )}`
      );
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Gemini API (${res.status}): ${errText.slice(0, 260)}`);
      }

      const payload = (await res.json()) as {
        models?: Array<{
          name?: string;
          displayName?: string;
          description?: string;
          supportedGenerationMethods?: string[];
          inputTokenLimit?: number;
          outputTokenLimit?: number;
        }>;
      };

      const models: DiscoveredProviderModel[] = (payload.models || [])
        .map((m) => ({
          id: (m.name || '').replace(/^models\//, ''),
          displayName: m.displayName || (m.name || '').replace(/^models\//, ''),
          description: m.description,
          methods: m.supportedGenerationMethods,
          inputLimit: m.inputTokenLimit,
          outputLimit: m.outputTokenLimit,
        }))
        .filter((m) => m.id);

      await recordAiUsage({
        provider: 'gemini',
        model: 'v1beta/models',
        category: 'search',
        feature: 'provider_models_discovery',
        status: 'success',
        latencyMs: Date.now() - startedAt,
        inputSummary: `Consulta Inteligente de motores na API oficial do ${provider}`,
        outputSummary: `${models.length} modelos/motores retornados.`,
      });

      return NextResponse.json({ provider, models });
    }

    if (provider === 'openai') {
      const key = rawKey || process.env.OPENAI_API_KEY;
      if (!key) {
        return NextResponse.json(
          { error: 'Informe ou configure a OpenAI API Key para consultar os modelos.' },
          { status: 400 }
        );
      }

      const res = await fetch('https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`OpenAI API (${res.status}): ${errText.slice(0, 260)}`);
      }

      const payload = (await res.json()) as {
        data?: Array<{ id: string; owned_by?: string }>;
      };

      const models: DiscoveredProviderModel[] = (payload.data || [])
        .map((m) => ({
          id: m.id,
          displayName: m.id,
          description: m.owned_by ? `Owned by: ${m.owned_by}` : undefined,
        }))
        .sort((a, b) => a.id.localeCompare(b.id));

      await recordAiUsage({
        provider: 'openai',
        model: 'v1/models',
        category: 'search',
        feature: 'provider_models_discovery',
        status: 'success',
        latencyMs: Date.now() - startedAt,
        inputSummary: `Consulta Inteligente de motores na API oficial da OpenAI`,
        outputSummary: `${models.length} modelos/motores retornados.`,
      });

      return NextResponse.json({ provider, models });
    }

    return NextResponse.json(
      {
        error: `Consulta direta de modelos ainda não configurada para o provedor "${provider}".`,
      },
      { status: 400 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao consultar modelos na API.';
    await recordAiUsage({
      provider,
      model: 'models-list',
      category: 'search',
      feature: 'provider_models_discovery',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      inputSummary: `Consulta Inteligente de motores (${provider})`,
      outputSummary: 'Falha na consulta',
      errorMessage: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
