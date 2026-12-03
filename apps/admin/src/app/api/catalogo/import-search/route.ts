import { NextRequest, NextResponse } from 'next/server';

export type ImportSource = 'mercadolivre' | 'mouser' | 'digikey' | 'brasilapi' | 'all';

export interface ImportCredentials {
  mouserApiKey?: string;
  digikeyClientId?: string;
  digikeyClientSecret?: string;
}

export interface ImportProductCandidate {
  id: string;
  source: 'mercadolivre' | 'mouser' | 'digikey' | 'brasilapi';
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
  specs: Array<{ name: string; value: string }>;
}

async function searchMercadoLivre(query: string): Promise<ImportProductCandidate[]> {
  const url = `https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(query)}&limit=12`;
  const res = await fetch(url, { next: { revalidate: 60 } });
  if (!res.ok) {
    throw new Error(`Mercado Livre API retornou ${res.status}`);
  }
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
    const specs = (item.attributes ?? [])
      .filter((a) => a.value_name)
      .slice(0, 6)
      .map((a) => ({ name: a.name, value: String(a.value_name) }));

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
      specs,
    };
  });
}

async function searchMouser(
  query: string,
  apiKey?: string
): Promise<{ items: ImportProductCandidate[]; missingKey?: boolean }> {
  const key = apiKey?.trim() || process.env.MOUSER_API_KEY;
  if (!key) {
    return { items: [], missingKey: true };
  }

  const url = `https://api.mouser.com/api/v1/search/keyword?apiKey=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      SearchByKeywordRequest: {
        keyword: query,
        records: 12,
        startingRecord: 0,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Mouser API retornou ${res.status}`);
  }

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

  const parts = data.SearchResults?.Parts ?? [];
  const items: ImportProductCandidate[] = parts.map((p, idx) => {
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

async function searchBrasilApiNcm(query: string): Promise<ImportProductCandidate[]> {
  const url = `https://brasilapi.com.br/api/ncm/v1?search=${encodeURIComponent(query)}`;
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) {
    throw new Error(`BrasilAPI NCM retornou ${res.status}`);
  }
  const data = (await res.json()) as Array<{
    codigo: string;
    descricao: string;
  }>;

  return (data ?? []).slice(0, 12).map((item) => ({
    id: `ncm-${item.codigo}`,
    source: 'brasilapi',
    title: item.descricao,
    partNumber: item.codigo,
    manufacturer: 'NCM Fiscal (BrasilAPI)',
    price: null,
    currency: 'BRL',
    stock: null,
    specs: [{ name: 'Código NCM', value: item.codigo }],
  }));
}

async function executeSearch(
  query: string,
  source: ImportSource,
  credentials?: ImportCredentials
) {
  const results: ImportProductCandidate[] = [];
  const warnings: string[] = [];

  if (source === 'mercadolivre' || source === 'all') {
    const mlItems = await searchMercadoLivre(query);
    results.push(...mlItems);
  }

  if (source === 'mouser' || source === 'all') {
    const mouser = await searchMouser(query, credentials?.mouserApiKey);
    if (mouser.missingKey) {
      warnings.push('Mouser: configure a MOUSER_API_KEY no painel "Configurar APIs".');
    } else {
      results.push(...mouser.items);
    }
  }

  if (source === 'digikey' || source === 'all') {
    const hasDigikey =
      (credentials?.digikeyClientId && credentials?.digikeyClientSecret) ||
      (process.env.DIGIKEY_CLIENT_ID && process.env.DIGIKEY_CLIENT_SECRET);
    if (!hasDigikey) {
      warnings.push('DigiKey: configure Client ID e Client Secret no painel "Configurar APIs".');
    }
  }

  if (source === 'brasilapi') {
    const ncmItems = await searchBrasilApiNcm(query);
    results.push(...ncmItems);
  }

  return {
    query,
    source,
    total: results.length,
    warnings,
    results,
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') || '').trim();
  const source = (searchParams.get('source') || 'mercadolivre') as ImportSource;

  if (!query) {
    return NextResponse.json({ error: 'Parâmetro "q" é obrigatório.' }, { status: 400 });
  }

  try {
    const payload = await executeSearch(query, source);
    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao consultar APIs externas.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      query?: string;
      source?: ImportSource;
      credentials?: ImportCredentials;
    };
    const query = (body.query || '').trim();
    const source = (body.source || 'mercadolivre') as ImportSource;

    if (!query) {
      return NextResponse.json({ error: 'Campo "query" é obrigatório.' }, { status: 400 });
    }

    const payload = await executeSearch(query, source, body.credentials);
    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao consultar APIs externas.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
