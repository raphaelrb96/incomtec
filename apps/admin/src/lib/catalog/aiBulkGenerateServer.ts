import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  fetchAiIntegrationsConfig,
  resolveDefaultAiModel,
} from '@/lib/ai-telemetry/modelResolver';

export interface GeneratedProductItem {
  title: string;
  mpn: string;
  manufacturer: string;
  description: string;
  priceUsd?: number;
  costPriceUsd?: number;
  costPrice?: number;
  price?: number;
  imageUrl?: string;
  isFallbackImage?: boolean;
  datasheetUrl?: string;
  matchedSubcollection?: string;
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

export interface BulkGenerateInput {
  departmentName?: string;
  categoryName?: string;
  brandName?: string;
  subcategoryName?: string;
  subcollectionName?: string;
  batchTitle?: string;
  keywords?: string[];
  attributeTemplates?: Array<{ code: string; name: string; unit?: string }>;
  availableSubcollections?: string[];
  count?: number;
  requireRealImage?: boolean;
  existingMpns?: string[];
  model?: string;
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
        if (
          p.type === 'thought' ||
          p.type === 'google_search_call' ||
          p.type === 'google_search_result'
        ) {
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
      if (
        o.type === 'thought' ||
        o.type === 'google_search_call' ||
        o.type === 'google_search_result'
      ) {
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
          const arr = JSON.parse(
            raw.slice(firstBracket, lastBracket + 1).replace(/,\s*([}\]])/g, '$1')
          );
          if (Array.isArray(arr) && arr.length > 0) {
            return { products: arr, rawText: candidates[i] };
          }
        }
      }
      const lastBrace = raw.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        const obj = JSON.parse(
          raw.slice(firstBrace, lastBrace + 1).replace(/,\s*([}\]])/g, '$1')
        );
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

async function isValidPublicImage(url?: string): Promise<string | undefined> {
  const clean = (url || '').trim();
  if (!clean.startsWith('http')) return undefined;
  if (/spacer\.gif|1x1\.gif|blank\.gif|placeholder|no-image|no_image/i.test(clean)) {
    return undefined;
  }
  const hasImageExt = /\.(jpe?g|png|webp|avif|svg)(\?.*)?$/i.test(clean);
  const headers = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
  };
  try {
    const headCheck = await fetch(clean, {
      method: 'HEAD',
      headers,
      signal: AbortSignal.timeout(3500),
    });
    const headCt = (headCheck.headers.get('content-type') || '').toLowerCase();
    const headLen = Number(headCheck.headers.get('content-length') || '0');
    if (headCheck.ok && headCt.startsWith('image/')) {
      if (headCt === 'image/gif' || (headLen > 0 && headLen < 1500)) return undefined;
      return clean;
    }
    if (headCheck.status === 404 || headCheck.status === 410) return undefined;

    if (headCheck.status === 403 || headCheck.status === 405 || !headCheck.ok) {
      const getCheck = await fetch(clean, {
        method: 'GET',
        headers: { ...headers, Range: 'bytes=0-3500' },
        signal: AbortSignal.timeout(3500),
      });
      const getCt = (getCheck.headers.get('content-type') || '').toLowerCase();
      if ((getCheck.ok || getCheck.status === 206) && getCt.startsWith('image/')) {
        if (getCt === 'image/gif') return undefined;
        const buf = await getCheck.arrayBuffer();
        if (buf.byteLength < 800) return undefined;
        return clean;
      }
      if (getCheck.status === 404 || getCheck.status === 410) return undefined;
      // Muitos CDNs (Mouser, Zebra, Cloudflare) bloqueiam fetch server-side (403) mas carregam no <img> do navegador
      if (getCheck.status === 403 && hasImageExt) {
        return clean;
      }
    }
  } catch {
    // Se deu timeout de rede server-side mas a URL tem extensão de imagem explícita, preserva para o navegador
    if (hasImageExt) return clean;
  }
  return undefined;
}

export async function generateBulkProductsWithAi(
  input: BulkGenerateInput
): Promise<GeneratedProductItem[]> {
  const startedAt = Date.now();
  let modelName = 'gemini-3.5-flash-lite';
  let capturedTokens:
    | { input: number; output: number; thinking: number; cached: number; total: number }
    | undefined;
  let capturedRawText = '';

  const {
    departmentName = 'Automação Industrial',
    categoryName = 'Sensores',
    brandName = '',
    subcategoryName = '',
    subcollectionName = '',
    batchTitle = '',
    keywords = [],
    attributeTemplates = [],
    availableSubcollections = [],
    count = 15,
    requireRealImage = true,
    existingMpns = [],
    model: requestedModel,
  } = input;

  try {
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

    const safeCount = Math.min(Math.max(Number(count) || 10, 1), 100);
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

    const cleanSubcollections = Array.from(
      new Set(
        availableSubcollections
          .map((s) => (typeof s === 'string' ? s.trim() : ''))
          .filter(Boolean)
      )
    );
    const subcollectionsRule =
      cleanSubcollections.length > 0
        ? `\n9. ENCAIXE EM SUBCOLEÇÕES MAPEADAS: classifique cada produto em "matchedSubcollection" escolhendo EXATAMENTE um dos nomes abaixo onde o produto melhor se encaixa:\n   ${cleanSubcollections.map((s) => `"${s}"`).join(', ')}`
        : '';
    const subcollectionJsonField =
      cleanSubcollections.length > 0
        ? `\n      "matchedSubcollection": "${cleanSubcollections[0]}",`
        : '';

    const manufacturerRule = cleanBrandName
      ? `1. Use APENAS Part Numbers (MPN) reais e produtos comerciais da marca/fabricante "${cleanBrandName}" compatíveis com a subcategoria e subcoleção solicitadas.`
      : `1. Use APENAS Part Numbers (MPN) e marcas/fabricantes reais líderes de mercado (ex: Siemens, Schneider Electric, WEG, Omron, Sick, Mean Well, Phoenix Contact, Amphenol, Neutrik, Molex, TE Connectivity).`;

    const quantityIntro = requireRealImage
      ? `entre 20 e 40 produtos REAIS e comerciais de mercado (o máximo que você conseguir dentro dessa faixa, todos obrigatoriamente com imagem real)`
      : `EXATAMENTE ${safeCount} produtos REAIS e comerciais de mercado`;

    const quantityRule = requireRealImage
      ? `2. QUANTIDADE E IMAGENS OBRIGATÓRIAS: o array JSON "products" DEVE conter entre 20 e 40 itens distintos (MPNs diferentes) — retorne o máximo que conseguir dentro dessa faixa. Inclua APENAS produtos que possuam URL pública real de imagem ("imageUrl"); não invente nem inclua produtos sem imagem real.`
      : `2. QUANTIDADE OBRIGATÓRIA: o array JSON "products" DEVE conter EXATAMENTE ${safeCount} itens distintos (MPNs diferentes). Não retorne menos que ${safeCount} itens.`;

    const prompt = `Você é um engenheiro especialista em catálogo B2B industrial e eletrônico (INCOMTEC).
Pesquise na web e gere uma lista com ${quantityIntro} para:
- Departamento: ${departmentName}
- Categoria: ${categoryName}${granularLines ? `\n${granularLines}` : ''}

Regras obrigatórias:
${manufacturerRule}
${quantityRule}
3. Título ("title") e descrição ("description") em português técnico (PT-BR).
4. PREÇO DE CUSTO E PREÇO DE VENDA ESTIMADOS (REGRA ESTRITA: VENDA > CUSTO):
   - Sabemos que os valores são estimados/presumidos, portanto seja o mais realista possível com base na pesquisa de mercado atual.
   - "costPriceUsd": Menor preço de custo unitário realista encontrado no distribuidor/mercado internacional em Dólar (número decimal > 0, ex: 12.50).
   - "costPrice": Menor preço de custo estimado realista no Brasil em Reais (número decimal > 0, ex: 75.00).
   - "price": Preço de venda B2B sugerido em Reais (número decimal). REGRA INVIOLÁVEL: "price" DEVE SER SEMPRE MAIOR QUE "costPrice" (nunca menor nem igual), aplicando margem comercial B2B realista (ex: 25% a 45% acima do custo — buscando o maior preço de venda realista de mercado sobre o menor custo realista).
5. Pesquise e inclua a URL pública real da imagem do produto ("imageUrl") e do datasheet ("datasheetUrl") quando disponíveis.
6. OBRIGATÓRIO: inclua na raiz do JSON o campo "fallbackImageUrl" com uma URL pública real de imagem representativa da categoria/solicitação (${categoryName} / ${departmentName}) para servir de fallback caso alguma foto individual falhe.
7. Preencha "specs" com TODOS os atributos abaixo e especificações técnicas extras importantes:
${attrDesc}
8. NÃO repita nenhum destes MPNs: ${avoidList || 'nenhum'}.${subcollectionsRule}

CONTRATO OBRIGATÓRIO DE SAÍDA:
Retorne EXCLUSIVAMENTE um objeto JSON puro e válido (sem markdown \`\`\`json, sem texto antes ou depois) no formato:
{
  "fallbackImageUrl": "https://...",
  "products": [
    {
      "title": "...",
      "mpn": "...",
      "manufacturer": "...",${subcollectionJsonField}
      "description": "...",
      "costPriceUsd": 12.50,
      "costPrice": 75.00,
      "price": 105.00,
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

    const fallbackCheckResult = await Promise.allSettled([
      isValidPublicImage(fallbackImageUrl),
      ...products.map((p) => isValidPublicImage(p.imageUrl)),
    ]);
    const validRootFallback =
      fallbackCheckResult[0]?.status === 'fulfilled' ? fallbackCheckResult[0].value : undefined;
    const productChecks = fallbackCheckResult
      .slice(1)
      .map((r) => (r.status === 'fulfilled' ? r.value : undefined));

    const firstValidProductImage = productChecks.find(Boolean);
    const resolvedFallback = validRootFallback || firstValidProductImage;

    const validatedProducts = products.map((p, idx) => {
      const rawUsd =
        typeof p.costPriceUsd === 'number' && p.costPriceUsd > 0
          ? Math.round(p.costPriceUsd)
          : typeof p.priceUsd === 'number' && p.priceUsd > 0
            ? Math.round(p.priceUsd)
            : undefined;
      let rawCostBrl =
        typeof p.costPrice === 'number' && p.costPrice > 0
          ? Math.round(p.costPrice)
          : rawUsd
            ? Math.round(rawUsd * 6.0)
            : undefined;
      let rawSaleBrl =
        typeof p.price === 'number' && p.price > 0
          ? Math.round(p.price)
          : rawCostBrl
            ? Math.round(rawCostBrl * 1.35)
            : undefined;

      // Garantia matemática: preço de venda nunca pode ser menor ou igual ao preço de custo
      if (rawCostBrl !== undefined && rawSaleBrl !== undefined && rawSaleBrl <= rawCostBrl) {
        if (
          rawUsd !== undefined &&
          Math.abs(rawSaleBrl - rawUsd * 6.0) < Math.abs(rawCostBrl - rawUsd * 6.0)
        ) {
          [rawCostBrl, rawSaleBrl] = [rawSaleBrl, rawCostBrl];
        }
        if (rawSaleBrl <= rawCostBrl) {
          rawSaleBrl = Math.max(rawCostBrl + 1, Math.round(rawCostBrl * 1.35));
        }
      }
      const cleanSpecs: Record<string, string> = {};
      if (p.specs && typeof p.specs === 'object') {
        for (const [k, v] of Object.entries(p.specs)) {
          if (k && v !== undefined && v !== null && String(v).trim()) {
            cleanSpecs[String(k).trim()] = String(v).trim();
          }
        }
      }
      return {
        ...p,
        ...(rawUsd !== undefined
          ? { costPriceUsd: Math.round(rawUsd), priceUsd: Math.round(rawUsd) }
          : {}),
        ...(rawCostBrl !== undefined ? { costPrice: Math.round(rawCostBrl) } : {}),
        ...(rawSaleBrl !== undefined ? { price: Math.round(rawSaleBrl) } : {}),
        specs: cleanSpecs,
        imageUrl: productChecks[idx] || (requireRealImage ? undefined : resolvedFallback),
        isFallbackImage: !productChecks[idx],
      };
    });

    const filteredProducts = requireRealImage
      ? validatedProducts.filter((p) => Boolean(p.imageUrl) && !p.isFallbackImage)
      : validatedProducts;

    try {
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
        inputPayload: { departmentName, categoryName, brandName: cleanBrandName, count: safeCount },
        outputPayload: { generatedCount: products.length },
      });
    } catch (telemetryErr) {
      console.error('[aiBulkGenerateServer] Falha não-bloqueante ao gravar telemetria:', telemetryErr);
    }

    return filteredProducts;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao gerar lote com IA';
    try {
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
    } catch {
      // Nunca mascara o erro original nem bloqueia o fluxo
    }
    throw err;
  }
}
