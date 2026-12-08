export interface ParsedCsvTable {
  headers: string[];
  rows: Array<Record<string, string>>;
}

export interface MouserImportOptions {
  usdToBrlRate: number;
  markupPercent: number;
  defaultStatus: 'draft' | 'published' | 'quote_only';
  departmentId: string;
  departmentName: string;
  categoryId: string;
  categoryName: string;
}

export interface NormalizedSpec {
  name: string;
  value: string;
  unit: string;
  isFilterable: boolean;
}

/**
 * Remove wrappers de fórmula de texto do Excel comuns em exportações Mouser:
 * ex.: `="3030120000"` ou `="$16.55"` -> `3030120000` / `$16.55`.
 */
export function cleanExcelFormulaCell(raw: string): string {
  let val = raw.trim();
  const formulaMatch = /^="([\s\S]*)"$/.exec(val);
  if (formulaMatch) {
    val = formulaMatch[1].trim();
  }
  return val.replace(/""/g, '"').trim();
}

export function parseCsvTable(rawText: string): ParsedCsvTable {
  const clean = rawText.replace(/^\uFEFF/, '').trim();
  if (!clean) return { headers: [], rows: [] };
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return { headers: [], rows: [] };

  const firstLine = lines[0];
  const delimiter =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        out.push(cleanExcelFormulaCell(current));
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(cleanExcelFormulaCell(current));
    return out;
  };

  const headers = splitLine(firstLine).map((h) => h.trim());
  const rows = lines.slice(1).map((line) => {
    const cols = splitLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) row[h] = cols[idx] ?? '';
    });
    return row;
  });

  return { headers, rows };
}

function normalizeHeaderKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const MOUSER_FIXED_HEADER_ALIASES = new Set([
  'numero de peca da mouser',
  'mouser part number',
  'mouser part #',
  'numero de peca do fabricante',
  'mfr. part number',
  'manufacturer part number',
  'mfr part #',
  'fabricante',
  'manufacturer',
  'ficha tecnica',
  'datasheet',
  'data sheet',
  'disponibilidade',
  'availability',
  'precos',
  'pricing',
  'rohs',
  'vida util',
  'lifecycle',
  'informacoes do produto',
  'product detail',
]);

export function isMouserCsvHeaders(headers: string[]): boolean {
  const norm = headers.map(normalizeHeaderKey);
  const hasMouserCol = norm.some(
    (h) =>
      h === 'numero de peca da mouser' ||
      h === 'mouser part number' ||
      h === 'mouser part #'
  );
  const hasMfrCol = norm.some(
    (h) =>
      h === 'numero de peca do fabricante' ||
      h === 'mfr. part number' ||
      h === 'manufacturer part number' ||
      h === 'mfr part #'
  );
  return hasMouserCol && hasMfrCol;
}

function pickColumn(row: Record<string, string>, aliases: string[]): string {
  for (const [k, v] of Object.entries(row)) {
    if (aliases.includes(normalizeHeaderKey(k))) {
      return (v || '').trim();
    }
  }
  return '';
}

function parseMouserUsdPrice(raw: string): number {
  const cleaned = raw.replace(/[^0-9.,]/g, '').trim();
  if (!cleaned) return 0;
  // Padrão Mouser USD: ponto decimal (ex.: $16.55)
  const normalized =
    cleaned.includes('.') && !cleaned.includes(',')
      ? cleaned
      : cleaned.replace(/\./g, '').replace(',', '.');
  return Number.parseFloat(normalized) || 0;
}

function parseLeadingInt(raw: string): number {
  const m = /^(\d+)/.exec(raw.trim());
  return m ? Number.parseInt(m[1], 10) : 0;
}

function toSpecCode(name: string): string {
  return normalizeHeaderKey(name)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function parseParametricValue(
  header: string,
  rawValue: string
): { specName: string; value: string; unit: string } {
  const normHeader = normalizeHeaderKey(header);
  const trimmed = rawValue.trim();

  // Na Mouser PT-BR, "Current Rating" é traduzido como "Potência nominal" (valores em A/mA)
  const specName =
    normHeader === 'potencia nominal' && /\b(m?A)\b/i.test(trimmed)
      ? 'Corrente Nominal'
      : header.trim();

  if (normHeader === 'numero de posicoes' || normHeader === 'number of positions') {
    const posMatch = /^(\d+)\s*(position|positions|posicoes|vias)?$/i.exec(trimmed);
    if (posMatch) {
      return { specName, value: posMatch[1], unit: 'posições' };
    }
  }

  const numUnitMatch = /^([0-9]+(?:[.,][0-9]+)?)\s*(mm|cm|m|v|vac|vdc|a|ma|w|kw|hz|khz|awg|°c|c)$/i.exec(
    trimmed
  );
  if (numUnitMatch) {
    return {
      specName,
      value: numUnitMatch[1].replace(',', '.'),
      unit: numUnitMatch[2],
    };
  }

  return { specName, value: trimmed, unit: '' };
}

export function mapMouserRowToProductPayload(
  row: Record<string, string>,
  headers: string[],
  options: MouserImportOptions,
  brandResolver: (brandName: string) => { id: string; name: string }
): Record<string, unknown> | null {
  const mouserSku = pickColumn(row, [
    'numero de peca da mouser',
    'mouser part number',
    'mouser part #',
  ]);
  const partNumber =
    pickColumn(row, [
      'numero de peca do fabricante',
      'mfr. part number',
      'manufacturer part number',
      'mfr part #',
    ]) || mouserSku;
  const brandRaw = pickColumn(row, ['fabricante', 'manufacturer']);

  if (!partNumber || !brandRaw) return null;

  const brand = brandResolver(brandRaw);
  const datasheetUrl = pickColumn(row, ['ficha tecnica', 'datasheet', 'data sheet']);
  const availabilityRaw = pickColumn(row, ['disponibilidade', 'availability']);
  const priceRaw = pickColumn(row, ['precos', 'pricing']);
  const rohsRaw = pickColumn(row, ['rohs']);
  const lifecycleRaw = pickColumn(row, ['vida util', 'lifecycle']);
  const productUrl = pickColumn(row, ['informacoes do produto', 'product detail']);

  const stockAvailable = parseLeadingInt(availabilityRaw);
  const priceUsd = parseMouserUsdPrice(priceRaw);
  const usdRate = options.usdToBrlRate > 0 ? options.usdToBrlRate : 5.8;
  const markupFactor = 1 + (Number.isFinite(options.markupPercent) ? options.markupPercent : 0) / 100;
  const unitCostBrl = Number((priceUsd * usdRate).toFixed(2));
  const basePriceBrl = Number((unitCostBrl * markupFactor).toFixed(2));

  const specifications: NormalizedSpec[] = [];
  const filterableSpecs: Record<string, string> = {};

  if (mouserSku) {
    specifications.push({
      name: 'Código Mouser',
      value: mouserSku,
      unit: '',
      isFilterable: false,
    });
  }
  if (rohsRaw) {
    specifications.push({
      name: 'RoHS',
      value: rohsRaw,
      unit: '',
      isFilterable: true,
    });
    filterableSpecs.rohs = rohsRaw;
  }
  if (lifecycleRaw) {
    specifications.push({
      name: 'Ciclo de Vida',
      value: lifecycleRaw,
      unit: '',
      isFilterable: false,
    });
  }

  let productType = '';
  let series = '';
  let positions = '';
  let voltage = '';
  let current = '';
  let mountStyle = '';
  let connMethod = '';
  let color = '';

  for (const header of headers) {
    const normH = normalizeHeaderKey(header);
    if (!normH || MOUSER_FIXED_HEADER_ALIASES.has(normH)) continue;
    const rawVal = (row[header] || '').trim();
    if (!rawVal) continue;

    const parsed = parseParametricValue(header, rawVal);
    specifications.push({
      name: parsed.specName,
      value: parsed.value,
      unit: parsed.unit,
      isFilterable: true,
    });
    filterableSpecs[toSpecCode(parsed.specName)] = parsed.unit
      ? `${parsed.value} ${parsed.unit}`
      : parsed.value;

    if (normH === 'produto' || normH === 'product') productType = rawVal;
    if (normH === 'serie' || normH === 'series') series = rawVal;
    if (normH === 'numero de posicoes' || normH === 'number of positions') {
      positions = parsed.unit ? `${parsed.value} ${parsed.unit}` : parsed.value;
    }
    if (normH === 'regime de tensao' || normH === 'voltage rating') voltage = rawVal;
    if (normH === 'potencia nominal' || normH === 'current rating') current = rawVal;
    if (normH === 'estilo de montagem' || normH === 'mounting style') mountStyle = rawVal;
    if (normH === 'metodo de conexao' || normH === 'termination style' || normH === 'connection method') {
      connMethod = rawVal;
    }
    if (normH === 'cor' || normH === 'color') color = rawVal;
  }

  const titleParts = [
    productType || 'Componente',
    brand.name,
    series,
    partNumber,
    positions,
    voltage,
    current,
  ].filter(Boolean);
  const generatedName = titleParts.join(' ').replace(/\s+/g, ' ').trim();

  const summaryParts = [
    brand.name,
    series ? `Série ${series}` : '',
    mountStyle ? `Montagem: ${mountStyle}` : '',
    connMethod ? `Conexão: ${connMethod}` : '',
    color ? `Cor: ${color}` : '',
  ].filter(Boolean);
  const shortDescription = summaryParts.join(' • ');

  const slug = `${partNumber}-${generatedName}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return {
    sku: partNumber,
    partNumber,
    partNumberNormalized: partNumber.replace(/[^a-zA-Z0-9]/g, '').toUpperCase(),
    mouserPartNumber: mouserSku,
    mouserUrl: productUrl,
    name: generatedName,
    slug,
    manufacturerId: brand.id,
    manufacturerName: brand.name,
    departmentId: options.departmentId || 'geral',
    departmentName: options.departmentName || 'Geral',
    categoryId: options.categoryId || 'geral',
    categoryName: options.categoryName || 'Geral',
    basePrice: basePriceBrl,
    price: basePriceBrl,
    unitCost: unitCostBrl,
    unitCostUsd: priceUsd,
    condition: 'new',
    status: options.defaultStatus,
    ncm: '',
    ean: '',
    originCountry: 'Importado',
    moq: 1,
    orderMultiple: 1,
    requiresQuoteOnly: basePriceBrl <= 0,
    tierPrices: [],
    stockAvailable,
    stockQuantity: stockAvailable,
    minStock: 0,
    leadTimeDays: stockAvailable > 0 ? 7 : 15,
    weightKg: 0,
    shortDescription,
    description: shortDescription,
    imageUrl: '',
    thumbnailUrl: '',
    images: [],
    datasheetUrl,
    hasDatasheet: Boolean(datasheetUrl),
    specifications,
    filterableSpecs,
    relatedProductSkus: [],
    crossReferenceSkus: [],
  };
}
