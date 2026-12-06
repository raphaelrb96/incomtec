import { NextRequest, NextResponse } from 'next/server';

type AiProvider = 'gemini' | 'openai';
type MediaKind = 'image' | 'video';

interface GenerateMediaBody {
  mediaKind?: MediaKind;
  provider?: AiProvider;
  model?: string;
  prompt?: string;
  aspectRatio?: string;
  referenceImageUrl?: string;
  apiKey?: string;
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
  referenceImageUrl?: string;
  apiKey?: string;
}): Promise<{ base64: string; mimeType: string }> {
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

  if (mediaPart.data) {
    return {
      base64: mediaPart.data,
      mimeType:
        mediaPart.mime_type ||
        (params.mediaKind === 'video' ? 'video/mp4' : 'image/png'),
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
    };
  }

  throw new Error('Dados da mídia gerada não encontrados na resposta.');
}

async function generateImageWithOpenAI(params: {
  model: string;
  prompt: string;
  aspectRatio: string;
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
  try {
    const body = (await request.json()) as GenerateMediaBody;
    const mediaKind: MediaKind = body.mediaKind === 'video' ? 'video' : 'image';
    const provider: AiProvider = body.provider === 'openai' ? 'openai' : 'gemini';
    const prompt = (body.prompt || '').trim();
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
      const videoModel = body.model || 'gemini-omni-1.2-flash';
      const result = await generateWithGeminiInteractions({
        mediaKind: 'video',
        model: videoModel,
        prompt,
        aspectRatio,
        referenceImageUrl: body.referenceImageUrl,
        apiKey: body.apiKey,
      });
      return NextResponse.json(result);
    }

    if (provider === 'openai') {
      const result = await generateImageWithOpenAI({
        model: body.model || 'gpt-image-2.6-sunburst',
        prompt,
        aspectRatio,
        referenceImageUrl: body.referenceImageUrl,
        apiKey: body.apiKey,
      });
      return NextResponse.json(result);
    }

    const imageModel = body.model || 'gemini-nano-banana-2.1';
    const result = await generateWithGeminiInteractions({
      mediaKind: 'image',
      model: imageModel,
      prompt,
      aspectRatio,
      referenceImageUrl: body.referenceImageUrl,
      apiKey: body.apiKey,
    });
    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro interno ao gerar mídia com IA.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
