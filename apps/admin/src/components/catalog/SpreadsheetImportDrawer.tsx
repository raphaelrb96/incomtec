'use client';

import React, { useMemo, useState } from 'react';
import {
  FileText,
  Upload,
  Sparkles,
  AlertTriangle,
  Copy,
  Database,
  ChevronDown,
  Loader2,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { db } from '@/lib/firebase';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { FilterSelect } from '@/components/ui/FilterSelect';
import {
  isMouserCsvHeaders,
  mapMouserRowToProductPayload,
  parseCsvTable,
} from '@/lib/catalog/mouserCsvParser';
import { cn } from '@/lib/utils';

export const IMPORT_SCHEMA_COLUMNS = [
  { key: 'title', required: true, type: 'texto', example: 'Sensor Indutivo M12 PNP' },
  { key: 'mpn', required: true, type: 'texto', example: 'E2B-M12KS04-M1-B1' },
  { key: 'manufacturer', required: true, type: 'texto', example: 'Omron' },
  { key: 'departmentName', required: true, type: 'texto', example: 'Automação Industrial' },
  { key: 'categoryName', required: true, type: 'texto', example: 'Sensores' },
  { key: 'description', required: false, type: 'texto', example: 'Sensor indutivo 24VDC IP67' },
  { key: 'costPrice', required: false, type: 'número', example: '125.00' },
  { key: 'costPriceUsd', required: false, type: 'número', example: '21.50' },
  { key: 'price', required: false, type: 'número', example: '189.90' },
  { key: 'priceUsd', required: false, type: 'número', example: '32.50' },
  { key: 'status', required: false, type: 'draft | quote_only | published', example: 'draft' },
  { key: 'ncm', required: false, type: 'texto', example: '8536.50.90' },
  { key: 'imageUrl', required: false, type: 'url', example: 'https://...' },
  { key: 'datasheetUrl', required: false, type: 'url', example: 'https://...' },
  { key: 'specifications', required: false, type: 'Nome:Valor;Nome:Valor', example: 'Tensão:24VDC;IP:IP67' },
] as const;

function toSlug(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function parseNumberField(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[R$US$\s]/gi, '')
    .replace(/\.(?=\d{3}(?:[,.]|$))/g, '')
    .replace(',', '.')
    .trim();
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

interface ParsedManualItem {
  title: string;
  mpn: string;
  manufacturer: string;
  description: string;
  costPrice: number | null;
  costPriceUsd: number | null;
  price: number | null;
  priceUsd: number | null;
  imageUrl: string | null;
  datasheetUrl: string | null;
  departmentName?: string;
  categoryName?: string;
  ncm?: string;
  status?: 'draft' | 'published' | 'quote_only';
  specs: Record<string, string>;
}

function normalizeSpecs(raw: unknown): Record<string, string> {
  const specs: Record<string, string> = {};
  if (!raw) return specs;
  if (typeof raw === 'string') {
    for (const pair of raw.split(/[;\n]/)) {
      const [k, ...rest] = pair.split(':');
      if (k?.trim() && rest.length > 0) {
        specs[k.trim()] = rest.join(':').trim();
      }
    }
    return specs;
  }
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (entry && typeof entry === 'object') {
        const obj = entry as { name?: string; key?: string; value?: string; unit?: string };
        const key = String(obj.name || obj.key || '').trim();
        const val = obj.unit ? `${obj.value || ''} ${obj.unit}`.trim() : String(obj.value || '').trim();
        if (key && val) specs[key] = val;
      }
    }
    return specs;
  }
  if (typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (k.trim() && v !== undefined && v !== null && String(v).trim()) {
        specs[k.trim()] = String(v).trim();
      }
    }
  }
  return specs;
}

function mapGenericRecord(rawRec: Record<string, unknown>): ParsedManualItem | null {
  const normMap: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawRec)) {
    normMap[k.trim().toLowerCase().replace(/[\s_-]+/g, '')] = v;
  }

  const pickStr = (...keys: string[]) => {
    for (const key of keys) {
      const val = normMap[key];
      if (val !== undefined && val !== null && String(val).trim()) {
        return String(val).trim();
      }
    }
    return '';
  };

  const title = pickStr('title', 'titulo', 'nome', 'name', 'produto', 'product');
  const mpn = pickStr('mpn', 'sku', 'codigo', 'partnumber', 'referencia', 'modelo');
  const manufacturer = pickStr('manufacturer', 'marca', 'fabricante', 'brand');

  if (!title && !mpn) return null;

  const rawStatus = pickStr('status').toLowerCase();
  const status: 'draft' | 'published' | 'quote_only' | undefined =
    rawStatus === 'published' || rawStatus === 'quote_only' || rawStatus === 'draft'
      ? rawStatus
      : undefined;

  return {
    title: title || mpn,
    mpn,
    manufacturer,
    description: pickStr('description', 'descricao', 'resumo'),
    costPrice: parseNumberField(normMap.costprice ?? normMap.precocusto ?? normMap.custo),
    costPriceUsd: parseNumberField(normMap.costpriceusd ?? normMap.custousd),
    price: parseNumberField(normMap.price ?? normMap.preco ?? normMap.precovenda ?? normMap.venda),
    priceUsd: parseNumberField(normMap.priceusd ?? normMap.precousd),
    imageUrl: pickStr('imageurl', 'imagem', 'foto', 'image') || null,
    datasheetUrl: pickStr('datasheeturl', 'datasheet', 'pdf') || null,
    departmentName: pickStr('departmentname', 'departamento') || undefined,
    categoryName: pickStr('categoryname', 'categoria') || undefined,
    ncm: pickStr('ncm') || undefined,
    status,
    specs: normalizeSpecs(
      normMap.specs ?? normMap.specifications ?? normMap.especificacoes ?? normMap.atributos
    ),
  };
}

function parseRawTextInput(rawInput: string): {
  format: 'json' | 'markdown_table' | 'blocks' | 'mouser_csv' | 'csv' | 'empty';
  items: ParsedManualItem[];
  isMouserCsv?: boolean;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) return { format: 'empty', items: [] };

  const unfenced = trimmed
    .replace(/^```(?:json|text|txt|csv|markdown|md)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  // 1. Tentativa JSON (array puro ou objeto { products: [...] })
  const firstBrace = unfenced.indexOf('{');
  const firstBracket = unfenced.indexOf('[');
  if (firstBracket !== -1 || firstBrace !== -1) {
    try {
      let jsonCandidate = unfenced;
      if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
        const lastBracket = unfenced.lastIndexOf(']');
        if (lastBracket > firstBracket) {
          jsonCandidate = unfenced.slice(firstBracket, lastBracket + 1);
        }
      } else if (firstBrace !== -1) {
        const lastBrace = unfenced.lastIndexOf('}');
        if (lastBrace > firstBrace) {
          jsonCandidate = unfenced.slice(firstBrace, lastBrace + 1);
        }
      }
      const parsed = JSON.parse(jsonCandidate.replace(/,\s*([}\]])/g, '$1')) as unknown;
      const parsedObj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
      const arr: unknown[] | null = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsedObj?.products)
          ? (parsedObj.products as unknown[])
          : Array.isArray(parsedObj?.items)
            ? (parsedObj.items as unknown[])
            : null;
      if (arr && arr.length > 0) {
        const items = arr
          .map((row: unknown) =>
            row && typeof row === 'object' ? mapGenericRecord(row as Record<string, unknown>) : null
          )
          .filter((x: ParsedManualItem | null): x is ParsedManualItem => Boolean(x));
        if (items.length > 0) {
          return { format: 'json', items };
        }
      }
    } catch {
      // Segue para próximos parsers estruturados
    }
  }

  // 2. Tentativa Tabela Markdown (| col | col |)
  const lines = unfenced.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const mdTableLines = lines.filter((l) => l.includes('|'));
  if (mdTableLines.length >= 3 && /^\|?[\s:-]+\|/.test(mdTableLines[1])) {
    const splitRow = (line: string) =>
      line
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((cell) => cell.trim());
    const headers = splitRow(mdTableLines[0]);
    const items: ParsedManualItem[] = [];
    for (let i = 2; i < mdTableLines.length; i++) {
      const vals = splitRow(mdTableLines[i]);
      const rec: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        if (h) rec[h] = vals[idx] || '';
      });
      const mapped = mapGenericRecord(rec);
      if (mapped) items.push(mapped);
    }
    if (items.length > 0) {
      return { format: 'markdown_table', items };
    }
  }

  // 3. Tentativa Blocos Chave: Valor (separados por --- ou linha em branco)
  if (/^[a-zA-ZÀ-ÿ0-9_\s]{2,28}:\s+.+/m.test(unfenced)) {
    const rawBlocks = unfenced
      .split(/\n\s*(?:---+|\*\*\*+)\s*\n|\n\s*\n/)
      .map((b) => b.trim())
      .filter(Boolean);
    const items: ParsedManualItem[] = [];
    for (const block of rawBlocks) {
      const rec: Record<string, unknown> = {};
      for (const line of block.split(/\r?\n/)) {
        const cleanLine = line.replace(/^[-*•]\s*/, '').replace(/\*\*/g, '').trim();
        const colonIdx = cleanLine.indexOf(':');
        if (colonIdx > 0 && colonIdx < 32) {
          const key = cleanLine.slice(0, colonIdx).trim();
          const val = cleanLine.slice(colonIdx + 1).trim();
          if (key && val) rec[key] = val;
        }
      }
      const mapped = mapGenericRecord(rec);
      if (mapped) items.push(mapped);
    }
    if (items.length > 0) {
      return { format: 'blocks', items };
    }
  }

  // 4. Fallback CSV / Mouser CSV colado como texto
  const table = parseCsvTable(unfenced);
  if (table.rows.length > 0) {
    if (isMouserCsvHeaders(table.headers)) {
      return { format: 'mouser_csv', items: [], isMouserCsv: true };
    }
    const items = table.rows
      .map((r) => mapGenericRecord(r as Record<string, unknown>))
      .filter((x): x is ParsedManualItem => Boolean(x));
    if (items.length > 0) {
      return { format: 'csv', items };
    }
  }

  return { format: 'empty', items: [] };
}

interface SimpleDept {
  id: string;
  name: string;
}

interface SimpleCat {
  id: string;
  name: string;
  departmentId?: string;
  isDept?: boolean;
  isActive?: boolean;
}

interface SpreadsheetImportDrawerProps {
  open: boolean;
  onClose: () => void;
  departments: SimpleDept[];
  categories: SimpleCat[];
}

export function SpreadsheetImportDrawer({
  open,
  onClose,
  departments,
  categories,
}: SpreadsheetImportDrawerProps) {
  const [importing, setImporting] = useState(false);
  const [rawText, setRawText] = useState('');
  const [loadedFileName, setLoadedFileName] = useState('');

  const [usdRate, setUsdRate] = useState('5.80');
  const [markupPct, setMarkupPct] = useState('35');
  const [defaultStatus, setDefaultStatus] = useState<'draft' | 'published' | 'quote_only'>('draft');
  const [targetDeptId, setTargetDeptId] = useState('all');
  const [targetCatId, setTargetCatId] = useState('all');

  const [promptDeptId, setPromptDeptId] = useState('all');
  const [promptCatId, setPromptCatId] = useState('all');
  const [promptExpanded, setPromptExpanded] = useState(false);
  const [schemaExpanded, setSchemaExpanded] = useState(false);

  const parsedPreview = useMemo(() => parseRawTextInput(rawText), [rawText]);

  const mouserRowCount = useMemo(() => {
    if (!parsedPreview.isMouserCsv) return 0;
    return parseCsvTable(rawText).rows.length;
  }, [parsedPreview.isMouserCsv, rawText]);

  const totalDetected = parsedPreview.isMouserCsv ? mouserRowCount : parsedPreview.items.length;

  const formatLabel: Record<string, string> = {
    json: 'JSON Estruturado',
    markdown_table: 'Tabela Markdown',
    blocks: 'Blocos Chave:Valor',
    mouser_csv: 'CSV Mouser',
    csv: 'CSV / Texto Delimitado',
  };

  const handleImportManual = async () => {
    if (!rawText.trim() || totalDetected === 0) {
      toast.error('Cole um Raw Text válido com pelo menos 1 produto detectado antes de importar.');
      return;
    }

    setImporting(true);
    try {
      const targetDept = departments.find((d) => d.id === targetDeptId);
      const targetCat = categories.find((c) => c.id === targetCatId);
      let imported = 0;

      if (parsedPreview.isMouserCsv) {
        const rate = Number(usdRate.replace(',', '.')) || 5.8;
        const markup = Number(markupPct.replace(',', '.')) || 0;
        const table = parseCsvTable(rawText);

        for (let i = 0; i < table.rows.length; i++) {
          const item = mapMouserRowToProductPayload(
            table.rows[i],
            table.headers,
            {
              usdToBrlRate: rate,
              markupPercent: markup,
              defaultStatus,
              departmentId: targetDept?.id || '',
              departmentName: targetDept?.name || 'Geral',
              categoryId: targetCat?.id || '',
              categoryName: targetCat?.name || 'Sem categoria',
            },
            (brandName) => ({ id: toSlug(brandName), name: brandName })
          );
          if (!item) continue;

          const specsObj: Record<string, string> = {};
          const rawSpecs = Array.isArray(item.specifications)
            ? (item.specifications as Array<{ name?: string; value?: string; unit?: string }>)
            : [];
          for (const s of rawSpecs) {
            if (s.name) {
              specsObj[s.name] = s.unit ? `${s.value || ''} ${s.unit}`.trim() : String(s.value || '');
            }
          }
          const titleStr = String(item.name || item.title || item.partNumber || item.mpn || '');
          const mpnStr = String(item.partNumber || item.mpn || '');
          const mfgStr = String(item.manufacturerName || item.manufacturer || '');
          const docId =
            toSlug(`${mfgStr || 'manual'}-${mpnStr || titleStr}-${i}`) ||
            `manual-${Date.now()}-${i}`;
          await setDoc(
            doc(db, 'import_pipeline', docId),
            {
              title: titleStr || mpnStr,
              mpn: mpnStr,
              manufacturer: mfgStr,
              description: String(item.description || ''),
              price: item.basePrice ?? null,
              currency: 'BRL',
              imageUrl: item.imageUrl || null,
              datasheetUrl: item.datasheetUrl || null,
              source: 'raw-text-mouser',
              engineMode: 'csv',
              pipelineStage: 'captured',
              isAnalyzed: false,
              status: defaultStatus,
              departmentId: targetDept?.id || '',
              departmentName: targetDept?.name || 'Geral',
              categoryId: targetCat?.id || '',
              categoryName: targetCat?.name || 'Sem categoria',
              specs: specsObj,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          imported += 1;
        }
      } else {
        for (let i = 0; i < parsedPreview.items.length; i++) {
          const item = parsedPreview.items[i];
          const docId =
            toSlug(`${item.manufacturer || 'raw'}-${item.mpn || item.title}-${i}`) ||
            `raw-${Date.now()}-${i}`;
          await setDoc(
            doc(db, 'import_pipeline', docId),
            {
              title: item.title,
              mpn: item.mpn,
              manufacturer: item.manufacturer,
              description: item.description,
              ...(item.costPrice !== null ? { costPrice: item.costPrice } : {}),
              ...(item.costPriceUsd !== null ? { costPriceUsd: item.costPriceUsd } : {}),
              price: item.price,
              ...(item.priceUsd !== null ? { priceUsd: item.priceUsd } : {}),
              currency: 'BRL',
              imageUrl: item.imageUrl,
              datasheetUrl: item.datasheetUrl,
              source: 'raw-text',
              engineMode: 'manual',
              pipelineStage: 'captured',
              isAnalyzed: false,
              status: item.status || defaultStatus,
              departmentId: targetDept?.id || '',
              departmentName: item.departmentName || targetDept?.name || 'Geral',
              categoryId: targetCat?.id || '',
              categoryName: item.categoryName || targetCat?.name || 'Sem categoria',
              specs: item.specs,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          imported += 1;
        }
      }

      toast.success(`${imported} produto(s) analisados e enviados para a esteira!`);
      setRawText('');
      setLoadedFileName('');
      onClose();
    } catch (err) {
      toast.error('Erro ao importar Raw Text', {
        description: err instanceof Error ? err.message : 'Verifique a estrutura do texto colado.',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title="Importação Manual (Raw Text & IAs Externas)"
      subtitle="Cole o texto bruto gerado por IAs externas (ChatGPT, Gemini, Claude) ou catálogos para estruturar e enviar SKUs diretamente para a esteira"
      icon={<FileText className="w-4 h-4 text-[#9b111e]" />}
      maxWidthClass="max-w-4xl lg:max-w-5xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-zinc-400">
            {totalDetected > 0 ? (
              <span className="text-emerald-400 font-semibold">
                {totalDetected} produto(s) pronto(s) para importar ({formatLabel[parsedPreview.format] || 'Estruturado'})
              </span>
            ) : (
              <span>Aceita JSON, Blocos Chave:Valor, Tabela Markdown ou texto delimitado</span>
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold cursor-pointer"
            >
              Fechar
            </button>
            <button
              type="button"
              disabled={importing || totalDetected === 0}
              onClick={handleImportManual}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {importing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {importing
                  ? 'Analisando e Importando...'
                  : totalDetected > 0
                    ? `Importar ${totalDetected} SKU${totalDetected === 1 ? '' : 's'}`
                    : 'Analisar e Importar Raw Text'}
              </span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        {/* 1. Área Principal: Analisador Estruturado de Raw Text */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#9b111e]" />
                Cole o Raw Text Estruturado
              </h4>
              <p className="text-[11px] text-zinc-400">
                Cole a resposta bruta gerada por qualquer IA gratuita (JSON, blocos Chave:Valor ou tabela Markdown).
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-[11px] font-semibold cursor-pointer transition">
                <input
                  type="file"
                  accept=".txt,.json,.csv,.md"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setLoadedFileName(file.name);
                      const text = await file.text();
                      setRawText(text);
                      toast.success(`Arquivo "${file.name}" carregado no analisador.`);
                    }
                  }}
                  className="hidden"
                />
                <Upload className="w-3 h-3 text-[#9b111e]" />
                <span>Carregar .txt / .json</span>
              </label>

              {rawText && (
                <button
                  type="button"
                  onClick={() => {
                    setRawText('');
                    setLoadedFileName('');
                  }}
                  className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-red-400 text-[11px] font-semibold"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Limpar</span>
                </button>
              )}
            </div>
          </div>

          <textarea
            rows={8}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={`Cole aqui o texto gerado pela IA externa. Exemplos aceitos:\n\n1) JSON:\n[{"title": "Sensor Indutivo M12", "mpn": "E2B-M12KS04-M1-B1", "manufacturer": "Omron", "costPrice": 120, "price": 189.90}]\n\n2) Blocos de texto:\ntitle: Sensor Indutivo M12 PNP\nmpn: E2B-M12KS04-M1-B1\nmanufacturer: Omron\ncostPrice: 120.00\nprice: 189.90\n---`}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
          />

          {/* Preview em tempo real do analisador */}
          {rawText.trim() && (
            <div
              className={cn(
                'rounded-xl border p-3 space-y-2',
                totalDetected > 0
                  ? 'border-emerald-500/35 bg-emerald-500/10'
                  : 'border-amber-500/35 bg-amber-500/10'
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  {totalDetected > 0 ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span className="text-emerald-800 dark:text-emerald-200">
                        {totalDetected} produto(s) detectado(s) · Formato:{' '}
                        {formatLabel[parsedPreview.format] || parsedPreview.format}
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="text-amber-800 dark:text-amber-200">
                        Nenhum produto estruturado reconhecido ainda. Use o prompt abaixo para gerar no formato ideal.
                      </span>
                    </>
                  )}
                </div>
                {loadedFileName && (
                  <span className="text-[10px] font-mono text-zinc-400">{loadedFileName}</span>
                )}
              </div>

              {parsedPreview.items.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                  {parsedPreview.items.slice(0, 4).map((it, idx) => (
                    <div
                      key={`${it.mpn}-${idx}`}
                      className="rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px]"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">{it.title}</p>
                        <p className="text-zinc-400 font-mono truncate">
                          {it.mpn || 'Sem MPN'} · {it.manufacturer || 'Fabricante N/I'}
                        </p>
                      </div>
                      {it.price ? (
                        <span className="shrink-0 font-mono font-bold text-emerald-400">
                          R$ {it.price.toFixed(2)}
                        </span>
                      ) : null}
                    </div>
                  ))}
                  {parsedPreview.items.length > 4 && (
                    <p className="sm:col-span-2 text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold">
                      +{parsedPreview.items.length - 4} outro(s) produto(s) pronto(s) para envio.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Destino Padrão na Esteira */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="space-y-1">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                Departamento Padrão
              </label>
              <FilterSelect
                value={targetDeptId}
                onChange={(next) => {
                  setTargetDeptId(next);
                  setTargetCatId('all');
                }}
                allLabel="Usar do Raw Text / Geral"
                searchable
                searchPlaceholder="Buscar departamento..."
                buttonClassName="w-full justify-between"
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                Categoria Padrão
              </label>
              <FilterSelect
                value={targetCatId}
                onChange={setTargetCatId}
                allLabel="Usar do Raw Text / Geral"
                searchable
                searchPlaceholder="Buscar categoria..."
                buttonClassName="w-full justify-between"
                options={categories
                  .filter(
                    (c) =>
                      !c.isDept &&
                      c.isActive !== false &&
                      (targetDeptId === 'all' || c.departmentId === targetDeptId)
                  )
                  .map((c) => ({ value: c.id, label: c.name }))}
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                Status Inicial
              </label>
              <FilterSelect
                value={defaultStatus}
                onChange={(v) => setDefaultStatus(v as 'draft' | 'published' | 'quote_only')}
                clearable={false}
                searchable={false}
                buttonClassName="w-full justify-between"
                options={[
                  { value: 'draft', label: 'Rascunho Pendente' },
                  { value: 'quote_only', label: 'Somente Cotação' },
                  { value: 'published', label: 'Publicado' },
                ]}
              />
            </div>
          </div>

          {parsedPreview.isMouserCsv && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-red-600/30 bg-[#9b111e]/10 p-3">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                  Cotação USD → BRL (Mouser)
                </label>
                <input
                  type="text"
                  value={usdRate}
                  onChange={(e) => setUsdRate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                  Markup (%)
                </label>
                <input
                  type="text"
                  value={markupPct}
                  onChange={(e) => setMarkupPct(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100"
                />
              </div>
            </div>
          )}
        </div>

        {/* 2. Comando de Prompt para IAs Externas (Expansível / Ocultável) */}
        <div className="rounded-2xl border border-red-600/30 bg-zinc-900/50 overflow-hidden">
          <button
            type="button"
            onClick={() => setPromptExpanded((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-zinc-900/80 transition cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#9b111e]/15 border border-red-600/30 flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-[#9b111e]" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-white truncate">
                  Comando de Prompt para Gerar Raw Text com IAs Externas
                </h4>
                <p className="text-[10px] text-zinc-400 truncate">
                  Copie o prompt pronto para ChatGPT, Gemini ou Claude retornarem o Raw Text estruturado
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] font-semibold text-red-400">
                {promptExpanded ? 'Ocultar' : 'Expandir'}
              </span>
              <ChevronDown
                className={cn(
                  'w-4 h-4 text-zinc-400 transition-transform',
                  promptExpanded && 'rotate-180'
                )}
              />
            </div>
          </button>

          {promptExpanded && (
            <div className="p-4 pt-3 border-t border-zinc-800/80 space-y-3">
              <div className="rounded-xl border border-red-600/30 bg-red-600/10 p-2.5 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-red-200 leading-snug">
                  <strong>Dica:</strong> Escolha o Departamento e Categoria abaixo antes de copiar
                  para que a IA externa retorne os SKUs já classificados no padrão INCOMTEC.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Departamento Alvo
                  </label>
                  <FilterSelect
                    value={promptDeptId}
                    onChange={(next) => {
                      setPromptDeptId(next);
                      setPromptCatId('all');
                    }}
                    allLabel="Qualquer Departamento"
                    searchable
                    searchPlaceholder="Buscar departamento..."
                    buttonClassName="w-full justify-between"
                    options={departments.map((d) => ({
                      value: d.id,
                      label: d.name,
                    }))}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Categoria Alvo
                  </label>
                  <FilterSelect
                    value={promptCatId}
                    onChange={setPromptCatId}
                    allLabel="Qualquer Categoria"
                    searchable
                    searchPlaceholder="Buscar categoria..."
                    buttonClassName="w-full justify-between"
                    options={categories
                      .filter(
                        (c) =>
                          !c.isDept &&
                          c.isActive !== false &&
                          (promptDeptId === 'all' || c.departmentId === promptDeptId)
                      )
                      .map((c) => ({
                        value: c.id,
                        label: c.name,
                      }))}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  const chosenDept = departments.find((d) => d.id === promptDeptId)?.name;
                  const chosenCat = categories.find((c) => c.id === promptCatId)?.name;
                  const colsText = IMPORT_SCHEMA_COLUMNS.map(
                    (c) =>
                      `- ${c.key} (${c.required ? 'OBRIGATÓRIO' : 'opcional'} | tipo: ${c.type} | ex: ${c.example})`
                  ).join('\n');
                  const prompt = [
                    'Gere um RAW TEXT em formato JSON puro (array de objetos) com produtos industriais B2B reais para importação na plataforma INCOMTEC.',
                    chosenDept || chosenCat
                      ? `\nContexto obrigatório do catálogo:\n- departmentName: ${chosenDept || 'Definir conforme produto'}\n- categoryName: ${chosenCat || 'Definir conforme produto'}`
                      : '',
                    '',
                    'Regras de formatação:',
                    '1. Retorne APENAS um array JSON válido (sem texto antes ou depois).',
                    '2. Use Part Numbers (mpn) e fabricantes reais de mercado.',
                    '3. Preencha costPrice (custo estimado em BRL) e price (preço de venda B2B em BRL, sempre maior que costPrice) com ponto decimal (ex: 189.90).',
                    '4. Para specifications use "Nome:Valor;Nome:Valor".',
                    '',
                    'Campos do esquema:',
                    colsText,
                  ]
                    .filter(Boolean)
                    .join('\n');
                  try {
                    await navigator.clipboard.writeText(prompt);
                    toast.success('Comando de prompt para Raw Text copiado!', {
                      description: chosenCat
                        ? `Prompt contextualizado para "${chosenCat}" copiado.`
                        : 'Cole no ChatGPT, Gemini ou Claude e depois cole o resultado acima.',
                    });
                  } catch {
                    toast.error('Não foi possível copiar automaticamente.');
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold cursor-pointer transition"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar Comando de Prompt (Raw Text)</span>
              </button>
            </div>
          )}
        </div>

        {/* 3. Estrutura Completa de Campos (Recolhido por padrão) */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 overflow-hidden">
          <button
            type="button"
            onClick={() => setSchemaExpanded((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-zinc-900/70 transition cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Database className="w-4 h-4 text-zinc-400 shrink-0" />
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-white truncate">
                  Estrutura Completa de Campos ({IMPORT_SCHEMA_COLUMNS.length} atributos)
                </h4>
                <p className="text-[10px] text-zinc-400 truncate">
                  Referência opcional dos campos aceitos pelo analisador estruturado
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] font-semibold text-red-400">
                {schemaExpanded ? 'Ocultar' : 'Expandir'}
              </span>
              <ChevronDown
                className={cn(
                  'w-4 h-4 text-zinc-400 transition-transform',
                  schemaExpanded && 'rotate-180'
                )}
              />
            </div>
          </button>

          {schemaExpanded && (
            <div className="p-4 pt-2 border-t border-zinc-800/80 space-y-3">
              <div className="flex items-center gap-3 text-[10px]">
                <span className="inline-flex items-center gap-1 text-red-300">
                  <span className="w-2 h-2 rounded-full bg-[#9b111e]" />
                  Obrigatório
                </span>
                <span className="inline-flex items-center gap-1 text-zinc-400">
                  <span className="w-2 h-2 rounded-full bg-zinc-600" />
                  Opcional
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {IMPORT_SCHEMA_COLUMNS.map((col) => (
                  <div
                    key={col.key}
                    className={cn(
                      'rounded-xl border p-2.5 space-y-1',
                      col.required
                        ? 'bg-red-600/5 border-red-600/30'
                        : 'bg-zinc-950/60 border-zinc-800/80'
                    )}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-white truncate">
                        {col.key}
                      </span>
                      <span
                        className={cn(
                          'text-[9px] font-semibold px-1.5 py-0.5 rounded shrink-0',
                          col.required
                            ? 'bg-red-600/20 text-red-300'
                            : 'bg-zinc-800 text-zinc-400'
                        )}
                      >
                        {col.required ? 'Obrigatório' : col.type}
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-zinc-500 truncate">
                      ex: {col.example}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </SideDrawer>
  );
}
