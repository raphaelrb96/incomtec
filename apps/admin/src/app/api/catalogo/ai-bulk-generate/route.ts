import { NextResponse } from 'next/server';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  fetchAiIntegrationsConfig,
  resolveDefaultAiModel,
} from '@/lib/ai-telemetry/modelResolver';

interface GeneratedProductItem {
  title: string;
  mpn: string;
  manufacturer: string;
  description: string;
  priceUsd?: number;
  price?: number;
  imageUrl?: string;
  datasheetUrl?: string;
  specs: Record<string, string>;
}

interface InteractionsResponse {
  output_text?: string;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
  outputs?: Array<{
    type?: string;
    text?: string;
    content?: string | Array<{ type?: string; text?: string }>;
  }>;
  usage?: {
    total_input_tokens?: number;
    total_output_tokens?: number;
    total_thought_tokens?: number;
    total_cached_tokens?: number;
    total_tokens?: number;
  };
}

function extractProductsJson(data: InteractionsResponse): {
  products: GeneratedProductItem[];
  fallbackImageUrl?: string;
  rawText: string;
} {
  const candidates: string[] = [];
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    candidates.push(data.output_text.trim());
  }
  if (Array.isArray(data.steps)) {
    for (const s of data.steps) {
      for (const p of s.content || []) {
        if (p.type === 'thought' || p.type === 'google_search_call' || p.type === 'google_search_result') {
          continue;
        }
        if (typeof p.text === 'string' && p.text.trim()) {
          candidates.push(p.text.trim());
        }
      }
    }
  }
  if (Array.isArray(data.outputs)) {
    for (const o of data.outputs) {
      if (o.type === 'thought' || o.type === 'google_search_call' || o.type === 'google_search_result') {
        continue;
      }
      if (typeof o.text === 'string' && o.text.trim()) candidates.push(o.text.trim());
      else if (typeof o.content === 'string' && o.content.trim()) candidates.push(o.content.trim());
    }
  }

  for (let i = candidates.length - 1; i >= 0; i--) {
    const raw = candidates[i]
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '')
      .trim();
    try {
      const firstBrace = raw.indexOf('{');
      const firstBracket = raw.indexOf('[');
      if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
        const lastBracket = raw.lastIndexOf(']');
        if (lastBracket > firstBracket) {
          const arr = JSON.parse(raw.slice(firstBracket, lastBracket + 1).replace(/,\s*([}\]])/g, '$1'));
          if (Array.isArray(arr) && arr.length > 0) {
            return { products: arr, rawText: candidates[i] };
          }
        }
      }
      const lastBrace = raw.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        const obj = JSON.parse(raw.slice(firstBrace, lastBrace + 1).replace(/,\s*([}\]])/g, '$1'));
        if (Array.isArray(obj?.products) && obj.products.length > 0) {
          return {
            products: obj.products,
            fallbackImageUrl:
              typeof obj.fallbackImageUrl === 'string' ? obj.fallbackImageUrl : undefined,
            rawText: candidates[i],
          };
        }
      }
    } catch {
      // tenta próximo candidato
    }
  }

  return { products: [], rawText: candidates[candidates.length - 1] || '' };
}

export async function POST(req: Request) {
  const startedAt = Date.now();
  let modelName = 'gemini-3.5-flash-lite';
  let capturedTokens:
    | { input: number; output: number; thinking: number; cached: number; total: number }
    | undefined;
  let capturedRawText = '';

  try {
    const body = await req.json();
    const {
      departmentName = 'Automação Industrial',
      categoryName = 'Sensores',
      brandName = '',
      subcategoryName = '',
      subcollectionName = '',
      batchTitle = '',
      keywords = [],
      attributeTemplates = [],
      count = 15,
      existingMpns = [],
      model: requestedModel,
    } = body as {
      departmentName?: string;
      categoryName?: string;
      brandName?: string;
      subcategoryName?: string;
      subcollectionName?: string;
      batchTitle?: string;
      keywords?: string[];
      attributeTemplates?: Array<{ code: string; name: string; unit?: string }>;
      count?: number;
      existingMpns?: string[];
      model?: string;
    };

    const integrations = await fetchAiIntegrationsConfig();
    modelName =
      requestedModel?.trim() ||
      resolveDefaultAiModel(integrations, 'gemini', 'products', 'gemini-3.5-flash-lite');

    const apiKey =
      integrations?.gemini?.apiKey?.trim() ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENAI_API_KEY ||
      process.env.GOOGLE_API_KEY;

    if (!apiKey) {
      throw new Error('Chave GEMINI_API_KEY não configurada.');
    }

    const safeCount = Math.min(Math.max(Number(count) || 10, 1), 30);
    const attrDesc = attributeTemplates.length
      ? attributeTemplates
          .map((a) => `- ${a.code} (${a.name}${a.unit ? `, unidade: ${a.unit}` : ''})`)
          .join('\n')
      : '- tensao_operacao (Tensão de Operação, V)\n- encapsulamento (Encapsulamento)';
    const avoidList = existingMpns.slice(0, 80).join(', ');
    const cleanBrandName = typeof brandName === 'string' ? brandName.trim() : '';
    const granularLines = [
      cleanBrandName ? `- Marca / Fabricante Obrigatória: ${cleanBrandName}` : '',
      subcategoryName ? `- Subcategoria: ${subcategoryName}` : '',
      subcollectionName ? `- Subcoleção: ${subcollectionName}` : '',
      batchTitle ? `- Lote / Recorte Específico: ${batchTitle}` : '',
      keywords.length > 0 ? `- Palavras-chave técnicas obrigatórias: ${keywords.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const manufacturerRule = cleanBrandName
      ? `1. Use APENAS Part Numbers (MPN) reais e produtos comerciais da marca/fabricante "${cleanBrandName}" compatíveis com a subcategoria e subcoleção solicitadas.`
      : `1. Use APENAS Part Numbers (MPN) e marcas/fabricantes reais líderes de mercado (ex: Siemens, Schneider Electric, WEG, Omron, Sick, Mean Well, Phoenix Contact, Amphenol, Neutrik, Molex, TE Connectivity).`;

    const prompt = `Você é um engenheiro especialista em catálogo B2B industrial e eletrônico (INCOMTEC).
Pesquise na web e gere uma lista de ${safeCount} produtos REAIS e comerciais de mercado para:
- Departamento: ${departmentName}
- Categoria: ${categoryName}${granularLines ? `\n${granularLines}` : ''}

Regras obrigatórias:
${manufacturerRule}
2. Título ("title") e descrição ("description") em português técnico (PT-BR).
3. Informe o custo/preço médio real estimado em Dólar ("priceUsd") e em Real ("price").
4. Pesquise e inclua a URL pública real da imagem do produto ("imageUrl") e do datasheet ("datasheetUrl") quando disponíveis.
5. OBRIGATÓRIO: inclua na raiz do JSON o campo "fallbackImageUrl" com uma URL pública real de imagem representativa da categoria/solicitação (${categoryName} / ${departmentName}) para servir de fallback caso alguma foto individual falhe.
6. Preencha "specs" com TODOS os atributos abaixo e especificações técnicas extras importantes:
${attrDesc}
7. NÃO repita nenhum destes MPNs: ${avoidList || 'nenhum'}.

CONTRATO OBRIGATÓRIO DE SAÍDA:
Retorne EXCLUSIVAMENTE um objeto JSON puro e válido (sem markdown \`\`\`json, sem texto antes ou depois) no formato:
{
  "fallbackImageUrl": "https://...",
  "products": [
    {
      "title": "...",
      "mpn": "...",
      "manufacturer": "...",
      "description": "...",
      "priceUsd": 12.50,
      "price": 72.50,
      "imageUrl": "https://...",
      "datasheetUrl": "https://...",
      "specs": { "chave": "valor" }
    }
  ]
}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelName,
          input: prompt,
          tools: [{ type: 'google_search' }],
        }),
      }
    );

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Gemini Interactions API (${res.status}): ${errBody.slice(0, 260)}`);
    }

    const data = (await res.json()) as InteractionsResponse;
    const usage = data.usage;
    capturedTokens = {
      input: usage?.total_input_tokens ?? 0,
      output: usage?.total_output_tokens ?? 0,
      thinking: usage?.total_thought_tokens ?? 0,
      cached: usage?.total_cached_tokens ?? 0,
      total: usage?.total_tokens ?? 0,
    };

    const { products, fallbackImageUrl, rawText } = extractProductsJson(data);
    capturedRawText = rawText;

    if (products.length === 0) {
      throw new Error(
        `A IA não retornou uma lista JSON válida de produtos. Trecho: ${rawText.slice(0, 250)}`
      );
    }

    const isValidPublicImage = async (url?: string): Promise<string | undefined> => {
      const clean = (url || '').trim();
      if (!clean.startsWith('http')) return undefined;
      try {
        const check = await fetch(clean, {
          method: 'HEAD',
          signal: AbortSignal.timeout(2500),
        });
        const ct = check.headers.get('content-type') || '';
        if (check.ok && ct.startsWith('image/')) return clean;
      } catch {
        // URL inacessível
      }
      return undefined;
    };

    const [validRootFallback, ...productChecks] = await Promise.all([
      isValidPublicImage(fallbackImageUrl),
      ...products.map((p) => isValidPublicImage(p.imageUrl)),
    ]);

    const firstValidProductImage = productChecks.find(Boolean);
    const resolvedFallback = validRootFallback || firstValidProductImage;

    const validatedProducts = products.map((p, idx) => ({
      ...p,
      imageUrl: productChecks[idx] || resolvedFallback,
    }));

    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'products',
      feature: 'bulk_product_enrichment',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: capturedTokens,
      media: { searchQueriesCount: 1 },
      inputSummary: `Gerar ${safeCount} produtos para ${departmentName} > ${categoryName}`,
      outputSummary: `${products.length} produtos gerados com imagem, marca, preço USD/BRL e specs.`,
      inputPayload: { departmentName, categoryName, count: safeCount },
      outputPayload: { generatedCount: products.length },
    });

    return NextResponse.json({ products: validatedProducts });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao gerar lote com IA';
    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'products',
      feature: 'bulk_product_enrichment',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      ...(capturedTokens ? { tokens: capturedTokens } : {}),
      inputSummary: 'Gerar lote de produtos com IA',
      outputSummary: 'Falha na geração em lote',
      ...(capturedRawText ? { outputPayload: { rawAiText: capturedRawText } } : {}),
      errorMessage: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
