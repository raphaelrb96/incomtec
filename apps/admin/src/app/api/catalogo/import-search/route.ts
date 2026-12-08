import { NextRequest, NextResponse } from 'next/server';

export type EngineMode = 'manual' | 'ai';
export type ManualSource = 'mouser' | 'digikey' | 'mercadolivre';
export type AiSource = 'gemini' | 'claude' | 'openai';
export type ImportSource = ManualSource | AiSource;

export interface ImportCredentials {
  mouserApiKey?: string;
  digikeyClientId?: string;
  digikeyClientSecret?: string;
  geminiApiKey?: string;
  openaiApiKey?: string;
  claudeApiKey?: string;
}

export interface ImportProductCandidate {
  id: string;
  source: ImportSource;
  title: string;
  partNumber: string;
  manufacturer: string;
  price: number | null;
  currency: string;
  stock: number | null;
  imageUrl?: string;
  productUrl?: string;
  datasheetUrl?: string;
  category?: string;
  departmentSuggestion?: string;
  specs: Array<{ name: string; value: string }>;
}

async function searchMouser(
  query: string,
  apiKey?: string
): Promise<{ items: ImportProductCandidate[]; missingKey?: boolean }> {
  const key = apiKey?.trim() || process.env.MOUSER_API_KEY;
  if (!key) return { items: [], missingKey: true };

  const url = `https://api.mouser.com/api/v1/search/keyword?apiKey=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      SearchByKeywordRequest: { keyword: query, records: 12, startingRecord: 0 },
    }),
  });

  if (!res.ok) throw new Error(`Mouser API retornou ${res.status}`);

  const data = (await res.json()) as {
    SearchResults?: {
      Parts?: Array<{
        MouserPartNumber?: string;
        ManufacturerPartNumber?: string;
        Manufacturer?: string;
        Description?: string;
        ImagePath?: string;
        ProductDetailUrl?: string;
        DataSheetUrl?: string;
        AvailabilityInStock?: string;
        Category?: string;
        PriceBreaks?: Array<{ Price?: string; Currency?: string }>;
        ProductAttributes?: Array<{ AttributeName?: string; AttributeValue?: string }>;
      }>;
    };
  };

  const items: ImportProductCandidate[] = (data.SearchResults?.Parts ?? []).map((p, idx) => {
    const rawPrice = p.PriceBreaks?.[0]?.Price?.replace(/[^\d.,]/g, '').replace(',', '.');
    const parsedPrice = rawPrice ? Number.parseFloat(rawPrice) : null;
    const stockNum = p.AvailabilityInStock ? Number.parseInt(p.AvailabilityInStock, 10) : null;

    return {
      id: `mouser-${p.MouserPartNumber || idx}`,
      source: 'mouser',
      title: p.Description || p.ManufacturerPartNumber || 'Componente Mouser',
      partNumber: p.ManufacturerPartNumber || p.MouserPartNumber || 'N/A',
      manufacturer: p.Manufacturer || 'Mouser',
      price: Number.isFinite(parsedPrice) ? parsedPrice : null,
      currency: p.PriceBreaks?.[0]?.Currency || 'USD',
      stock: Number.isFinite(stockNum) ? stockNum : null,
      imageUrl: p.ImagePath || undefined,
      productUrl: p.ProductDetailUrl || undefined,
      datasheetUrl: p.DataSheetUrl || undefined,
      category: p.Category || undefined,
      departmentSuggestion: 'Componentes Eletrônicos',
      specs: (p.ProductAttributes ?? [])
        .filter((a) => a.AttributeName && a.AttributeValue)
        .slice(0, 6)
        .map((a) => ({
          name: String(a.AttributeName),
          value: String(a.AttributeValue),
        })),
    };
  });

  return { items };
}

async function searchMercadoLivre(query: string): Promise<ImportProductCandidate[]> {
  const url = `https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(query)}&limit=12`;
  const res = await fetch(url, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`Mercado Livre API retornou ${res.status}`);

  const data = (await res.json()) as {
    results?: Array<{
      id: string;
      title: string;
      price: number;
      currency_id: string;
      available_quantity: number;
      thumbnail: string;
      permalink: string;
      category_id?: string;
      attributes?: Array<{ name: string; value_name: string | null }>;
    }>;
  };

  return (data.results ?? []).map((item) => {
    const brandAttr = item.attributes?.find(
      (a) => a.name.toLowerCase() === 'marca' || a.name.toLowerCase() === 'brand'
    );
    const modelAttr = item.attributes?.find(
      (a) => a.name.toLowerCase() === 'modelo' || a.name.toLowerCase() === 'model'
    );
    return {
      id: `ml-${item.id}`,
      source: 'mercadolivre',
      title: item.title,
      partNumber: modelAttr?.value_name || item.id,
      manufacturer: brandAttr?.value_name || 'Diversos',
      price: item.price ?? null,
      currency: item.currency_id || 'BRL',
      stock: item.available_quantity ?? null,
      imageUrl: item.thumbnail?.replace('http://', 'https://'),
      productUrl: item.permalink,
      category: item.category_id,
      departmentSuggestion: 'Automação Industrial',
      specs: (item.attributes ?? [])
        .filter((a) => a.value_name)
        .slice(0, 6)
        .map((a) => ({ name: a.name, value: String(a.value_name) })),
    };
  });
}

async function searchWithGemini(
  query: string,
  apiKey?: string,
  model?: string
): Promise<{ items: ImportProductCandidate[]; missingKey?: boolean }> {
  const key = apiKey?.trim() || process.env.GEMINI_API_KEY;
  if (!key) return { items: [], missingKey: true };

  const safeModel = (model || '').trim() || 'gemini-2.5-flash';
  const prompt = `Você é um especialista em catálogo industrial B2B (automação e componentes eletrônicos).
Para a busca "${query}", gere até 4 sugestões reais de produtos/SKUs comerciais com JSON válido no formato:
[{"title":"...","partNumber":"...","manufacturer":"...","departmentSuggestion":"...","category":"...","price":0,"currency":"BRL","specs":[{"name":"...","value":"..."}]}]
Responda APENAS com o array JSON.`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    }
  );

  if (!res.ok) throw new Error(`Gemini API retornou ${res.status}`);
  const payload = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  const parsed = JSON.parse(text) as Array<Partial<ImportProductCandidate>>;

  const items: ImportProductCandidate[] = parsed.map((p, idx) => ({
    id: `gemini-${idx}-${Date.now()}`,
    source: 'gemini',
    title: p.title || query,
    partNumber: p.partNumber || `AI-${idx + 1}`,
    manufacturer: p.manufacturer || 'Diversos',
    price: typeof p.price === 'number' ? p.price : null,
    currency: p.currency || 'BRL',
    stock: null,
    category: p.category || undefined,
    departmentSuggestion: p.departmentSuggestion || 'Automação Industrial',
    specs: Array.isArray(p.specs) ? p.specs : [],
  }));

  return { items };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      query?: string;
      engineMode?: EngineMode;
      source?: ImportSource;
      model?: string;
      credentials?: ImportCredentials;
    };
    const query = (body.query || '').trim();
    const source = (body.source || 'mouser') as ImportSource;

    if (!query) {
      return NextResponse.json({ error: 'Campo "query" é obrigatório.' }, { status: 400 });
    }

    const results: ImportProductCandidate[] = [];
    const warnings: string[] = [];

    if (source === 'mouser') {
      const mouser = await searchMouser(query, body.credentials?.mouserApiKey);
      if (mouser.missingKey) {
        warnings.push('Mouser: configure sua API Key em Integrações → Catálogo de Produtos.');
      } else {
        results.push(...mouser.items);
      }
    } else if (source === 'mercadolivre') {
      try {
        const ml = await searchMercadoLivre(query);
        results.push(...ml);
      } catch (err) {
        warnings.push(err instanceof Error ? err.message : 'Mercado Livre indisponível.');
      }
    } else if (source === 'digikey') {
      const hasDigikey =
        (body.credentials?.digikeyClientId && body.credentials?.digikeyClientSecret) ||
        (process.env.DIGIKEY_CLIENT_ID && process.env.DIGIKEY_CLIENT_SECRET);
      if (!hasDigikey) {
        warnings.push('DigiKey: configure Client ID e Client Secret em Integrações → Catálogo de Produtos.');
      }
    } else if (source === 'gemini') {
      const gem = await searchWithGemini(query, body.credentials?.geminiApiKey, body.model);
      if (gem.missingKey) {
        warnings.push('Gemini AI: configure sua API Key em Integrações → Inteligência Artificial.');
      } else {
        results.push(...gem.items);
      }
    } else if (source === 'openai') {
      if (!body.credentials?.openaiApiKey && !process.env.OPENAI_API_KEY) {
        warnings.push('OpenAI: configure sua API Key em Integrações → Inteligência Artificial.');
      }
    } else if (source === 'claude') {
      if (!body.credentials?.claudeApiKey && !process.env.ANTHROPIC_API_KEY) {
        warnings.push('Claude (Anthropic): configure sua API Key em Integrações → Inteligência Artificial.');
      }
    }

    return NextResponse.json({
      query,
      source,
      total: results.length,
      warnings,
      results,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao consultar APIs externas.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
