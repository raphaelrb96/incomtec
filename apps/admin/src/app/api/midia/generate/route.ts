import { NextRequest, NextResponse } from 'next/server';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';

type AiProvider = 'gemini' | 'openai';
type MediaKind = 'image' | 'video';

export type ImageConfigAspectRatio =
  | '1:1'
  | '2:3'
  | '3:2'
  | '3:4'
  | '4:3'
  | '4:5'
  | '5:4'
  | '9:16'
  | '16:9'
  | '21:9'
  | '1:8'
  | '8:1'
  | '1:4'
  | '4:1'
  | (string & {});

export type ImageConfigImageSize = '1K' | '2K' | '4K' | '512' | (string & {});

interface GenerateMediaBody {
  mediaKind?: MediaKind;
  provider?: AiProvider;
  model?: string;
  prompt?: string;
  aspectRatio?: ImageConfigAspectRatio;
  imageQuality?: ImageConfigImageSize;
  imageStyle?: string;
  imageColor?: string;
  imageEnvironment?: string;
  imageElements?: string;
  referenceImageUrl?: string;
  aiContext?: {
    entityType?: 'brand' | 'department' | 'category' | 'product';
    entityName?: string;
    secondaryName?: string;
  };
  apiKey?: string;
}

/**
 * Aprimora prompts de texto-para-imagem para garantir composição em 3 camadas:
 * elemento principal, elementos secundários e ambiente contextualizado,
 * incorporando estilo, paleta de cores, ambiente e densidade de elementos.
 */
function buildContextualTextToImagePrompt(
  rawPrompt: string,
  hasReference: boolean,
  aiContext?: GenerateMediaBody['aiContext'],
  styleOpts?: {
    imageStyle?: string;
    imageColor?: string;
    imageEnvironment?: string;
    imageElements?: string;
  }
): string {
  if (hasReference) return rawPrompt;

  const styleDirectives = [
    styleOpts?.imageStyle ? `Estilo visual: ${styleOpts.imageStyle}.` : '',
    styleOpts?.imageColor ? `Paleta/Cor: ${styleOpts.imageColor}.` : '',
    styleOpts?.imageEnvironment ? `Ambiente: ${styleOpts.imageEnvironment}.` : '',
    styleOpts?.imageElements ? `Densidade de elementos secundários: ${styleOpts.imageElements}.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const lower = rawPrompt.toLowerCase();
  if (lower.includes('elemento principal:') && lower.includes('elementos secundários:')) {
    return styleDirectives ? `${rawPrompt} ${styleDirectives}` : rawPrompt;
  }

  const contextHint = aiContext?.entityName
    ? `${aiContext.entityName}${aiContext.secondaryName ? ` (${aiContext.secondaryName})` : ''}`
    : '';

  return [
    rawPrompt,
    contextHint ? `Contexto de referência: ${contextHint}.` : '',
    styleDirectives,
    'Diretrizes obrigatórias de composição visual:',
    '1) Elemento principal em destaque nítido no primeiro plano, fiel ao produto/tema solicitado.',
    '2) Elementos secundários coerentes com o produto, categoria ou departamento (acessórios, conectores, módulos ou ferramentas complementares) respeitando a densidade solicitada, sem competir com o foco.',
    '3) Ambiente contextualizado apropriado à aplicação com iluminação profissional, profundidade de campo realista e sem textos ou marcas d’água.',
  ]
    .filter(Boolean)
    .join(' ');
}

interface InteractionStep {
  type?: string;
  content?: Array<{
    type?: string;
    data?: string;
    mime_type?: string;
    uri?: string;
  }>;
}

interface InteractionResponse {
  steps?: InteractionStep[];
  errors?: Array<{ message?: string }>;
  usage?: {
    total_input_tokens?: number;
    total_output_tokens?: number;
    total_thought_tokens?: number;
    total_cached_tokens?: number;
    total_tokens?: number;
  };
}

interface GeneratedMediaResult {
  base64: string;
  mimeType: string;
  tokens?: {
    input: number;
    output: number;
    thinking: number;
    cached: number;
    total: number;
  };
}

async function resolveReferenceImage(
  rawUrl?: string
): Promise<{ base64: string; mimeType: string; buffer: Buffer } | null> {
  const value = (rawUrl || '').trim();
  if (!value) return null;

  if (value.startsWith('data:')) {
    const match = value.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      throw new Error('Formato inválido para imagem de referência em base64.');
    }
    const mimeType = match[1] || 'image/png';
    const base64 = match[2];
    return {
      base64,
      mimeType,
      buffer: Buffer.from(base64, 'base64'),
    };
  }

  const res = await fetch(value);
  if (!res.ok) {
    throw new Error(
      `Não foi possível carregar a imagem de referência (${res.status}).`
    );
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  const mimeType =
    res.headers.get('content-type')?.split(';')[0].trim() || 'image/png';

  return {
    base64: buffer.toString('base64'),
    mimeType,
    buffer,
  };
}

async function generateWithGeminiInteractions(params: {
  mediaKind: MediaKind;
  model: string;
  prompt: string;
  aspectRatio: string;
  imageQuality?: ImageConfigImageSize;
  referenceImageUrl?: string;
  apiKey?: string;
}): Promise<GeneratedMediaResult> {
  const key = params.apiKey?.trim() || process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error(
      'Chave da API Gemini não configurada. Configure em Integrações & APIs → Inteligência Artificial.'
    );
  }

  const responseFormat =
    params.mediaKind === 'video'
      ? {
          type: 'video',
          aspect_ratio: params.aspectRatio === '9:16' ? '9:16' : '16:9',
        }
      : {
          type: 'image',
          aspect_ratio: params.aspectRatio || '1:1',
          ...(params.imageQuality ? { image_size: params.imageQuality } : {}),
        };

  const refImg = await resolveReferenceImage(params.referenceImageUrl);
  const inputPayload = refImg
    ? [
        { type: 'text', text: params.prompt },
        {
          type: 'image',
          data: refImg.base64,
          mime_type: refImg.mimeType,
        },
      ]
    : params.prompt;

  const res = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/interactions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      body: JSON.stringify({
        model: params.model,
        input: inputPayload,
        response_format: responseFormat,
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API retornou erro ${res.status}: ${errText.slice(0, 220)}`);
  }

  const payload = (await res.json()) as InteractionResponse;
  if (payload.errors && payload.errors.length > 0) {
    throw new Error(payload.errors[0]?.message || 'Erro na geração Gemini.');
  }

  const targetType = params.mediaKind === 'video' ? 'video' : 'image';
  const allParts = (payload.steps ?? []).flatMap((s) => s.content ?? []);
  const mediaPart = allParts.find(
    (p) => p.type === targetType && (p.data || p.uri)
  );

  if (!mediaPart) {
    throw new Error(
      `O modelo ${params.model} não retornou nenhum conteúdo de ${
        params.mediaKind === 'video' ? 'vídeo' : 'imagem'
      }.`
    );
  }

  const extractedTokens = payload.usage
    ? {
        input: payload.usage.total_input_tokens ?? 0,
        output: payload.usage.total_output_tokens ?? 0,
        thinking: payload.usage.total_thought_tokens ?? 0,
        cached: payload.usage.total_cached_tokens ?? 0,
        total: payload.usage.total_tokens ?? 0,
      }
    : undefined;

  if (mediaPart.data) {
    return {
      base64: mediaPart.data,
      mimeType:
        mediaPart.mime_type ||
        (params.mediaKind === 'video' ? 'video/mp4' : 'image/png'),
      tokens: extractedTokens,
    };
  }

  if (mediaPart.uri) {
    const downloadRes = await fetch(mediaPart.uri, {
      headers: { 'x-goog-api-key': key },
    });
    if (!downloadRes.ok) {
      throw new Error(`Falha ao baixar mídia gerada (${downloadRes.status}).`);
    }
    const buf = Buffer.from(await downloadRes.arrayBuffer());
    return {
      base64: buf.toString('base64'),
      mimeType:
        mediaPart.mime_type ||
        downloadRes.headers.get('content-type') ||
        (params.mediaKind === 'video' ? 'video/mp4' : 'image/png'),
      tokens: extractedTokens,
    };
  }

  throw new Error('Dados da mídia gerada não encontrados na resposta.');
}

async function generateImageWithOpenAI(params: {
  model: string;
  prompt: string;
  aspectRatio: string;
  imageQuality?: ImageConfigImageSize;
  referenceImageUrl?: string;
  apiKey?: string;
}): Promise<{ base64: string; mimeType: string }> {
  const key = params.apiKey?.trim() || process.env.OPENAI_API_KEY;
  if (!key) {
    throw new Error(
      'Chave da API OpenAI não configurada. Configure em Integrações & APIs → Inteligência Artificial.'
    );
  }

  const sizeMap: Record<string, string> = {
    '1:1': '1024x1024',
    '16:9': '1536x1024',
    '4:3': '1536x1024',
    '3:4': '1024x1536',
  };
  const size = sizeMap[params.aspectRatio] || '1024x1024';
  const model = params.model || 'gpt-image-2.6-sunburst';

  const refImg = await resolveReferenceImage(params.referenceImageUrl);

  let res: Response;
  if (refImg) {
    const form = new FormData();
    const ext = refImg.mimeType.includes('jpeg')
      ? 'jpg'
      : refImg.mimeType.includes('webp')
        ? 'webp'
        : 'png';
    const blob = new Blob([new Uint8Array(refImg.buffer)], { type: refImg.mimeType });
    form.append('image', blob, `reference.${ext}`);
    form.append('model', model);
    form.append('prompt', params.prompt);
    form.append('size', size);

    res = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
      },
      body: form,
    });
  } else {
    res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        prompt: params.prompt,
        size,
        quality:
          params.imageQuality === '4K'
            ? 'high'
            : params.imageQuality === '2K'
              ? 'medium'
              : 'low',
        n: 1,
      }),
    });
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenAI retornou erro ${res.status}: ${errText.slice(0, 220)}`);
  }

  const payload = (await res.json()) as {
    data?: Array<{ b64_json?: string; url?: string }>;
  };

  const first = payload.data?.[0];
  if (first?.b64_json) {
    return { base64: first.b64_json, mimeType: 'image/png' };
  }
  if (first?.url) {
    const imgRes = await fetch(first.url);
    const buf = Buffer.from(await imgRes.arrayBuffer());
    return {
      base64: buf.toString('base64'),
      mimeType: imgRes.headers.get('content-type') || 'image/png',
    };
  }

  throw new Error('A API da OpenAI não retornou dados de imagem.');
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  let mediaKind: MediaKind = 'image';
  let provider: AiProvider = 'gemini';
  let activeModel = '';
  let prompt = '';

  try {
    const body = (await request.json()) as GenerateMediaBody;
    mediaKind = body.mediaKind === 'video' ? 'video' : 'image';
    provider = body.provider === 'openai' ? 'openai' : 'gemini';
    prompt = (body.prompt || '').trim();
    const aspectRatio = body.aspectRatio || (mediaKind === 'video' ? '16:9' : '1:1');

    if (!prompt) {
      return NextResponse.json(
        { error: 'Informe um prompt para gerar a mídia.' },
        { status: 400 }
      );
    }

    if (mediaKind === 'video') {
      if (provider === 'openai') {
        return NextResponse.json(
          { error: 'A geração de vídeo está disponível apenas via Google Gemini (Omni).' },
          { status: 400 }
        );
      }
      activeModel = body.model || 'gemini-omni-1.2-flash';
      const result = await generateWithGeminiInteractions({
        mediaKind: 'video',
        model: activeModel,
        prompt,
        aspectRatio,
        referenceImageUrl: body.referenceImageUrl,
        apiKey: body.apiKey,
      });

      await recordAiUsage({
        provider,
        model: activeModel,
        category: 'video',
        feature: 'media_studio_generate',
        status: 'success',
        latencyMs: Date.now() - startedAt,
        ...(result.tokens ? { tokens: result.tokens } : {}),
        media: { videoSeconds: 5 },
        inputSummary: prompt,
        outputSummary: `Vídeo gerado (${result.mimeType})`,
        inputPayload: { aspectRatio, hasReference: Boolean(body.referenceImageUrl) },
      });

      return NextResponse.json(result);
    }

    const effectiveImagePrompt = buildContextualTextToImagePrompt(
      prompt,
      Boolean(body.referenceImageUrl?.trim()),
      body.aiContext,
      {
        imageStyle: body.imageStyle,
        imageColor: body.imageColor,
        imageEnvironment: body.imageEnvironment,
        imageElements: body.imageElements,
      }
    );

    if (provider === 'openai') {
      activeModel = body.model || 'gpt-image-2.6-sunburst';
      const result = await generateImageWithOpenAI({
        model: activeModel,
        prompt: effectiveImagePrompt,
        aspectRatio,
        imageQuality: body.imageQuality,
        referenceImageUrl: body.referenceImageUrl,
        apiKey: body.apiKey,
      });

      await recordAiUsage({
        provider,
        model: activeModel,
        category: 'image',
        feature: 'media_studio_generate',
        status: 'success',
        latencyMs: Date.now() - startedAt,
        media: { imagesCount: 1 },
        inputSummary: prompt,
        outputSummary: `Imagem gerada (${result.mimeType})`,
        inputPayload: { aspectRatio, hasReference: Boolean(body.referenceImageUrl) },
      });

      return NextResponse.json(result);
    }

    activeModel = body.model || 'gemini-nano-banana-2.1';
    const result = await generateWithGeminiInteractions({
      mediaKind: 'image',
      model: activeModel,
      prompt: effectiveImagePrompt,
      aspectRatio,
      imageQuality: body.imageQuality,
      referenceImageUrl: body.referenceImageUrl,
      apiKey: body.apiKey,
    });

    await recordAiUsage({
      provider,
      model: activeModel,
      category: 'image',
      feature: 'media_studio_generate',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      ...(result.tokens ? { tokens: result.tokens } : {}),
      media: { imagesCount: 1 },
      inputSummary: prompt,
      outputSummary: `Imagem gerada (${result.mimeType})`,
      inputPayload: { aspectRatio, hasReference: Boolean(body.referenceImageUrl) },
    });

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro interno ao gerar mídia com IA.';

    if (activeModel) {
      await recordAiUsage({
        provider,
        model: activeModel,
        category: mediaKind,
        feature: 'media_studio_generate',
        status: 'error',
        latencyMs: Date.now() - startedAt,
        inputSummary: prompt || '(sem prompt)',
        outputSummary: 'Falha na geração de mídia',
        errorMessage: message,
      });
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
