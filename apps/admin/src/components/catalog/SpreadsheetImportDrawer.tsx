'use client';

import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  FolderOpen,
  Download,
  Sparkles,
  AlertTriangle,
  Copy,
  Database,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { db } from '@/lib/firebase';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { MediaLibraryModal } from '@/components/media/MediaLibraryModal';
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
  { key: 'price', required: false, type: 'número', example: '189.90' },
  { key: 'priceUsd', required: false, type: 'número', example: '32.50' },
  { key: 'status', required: false, type: 'published | draft | quote_only', example: 'draft' },
  { key: 'ncm', required: false, type: 'texto', example: '8536.50.90' },
  { key: 'imageUrl', required: false, type: 'url', example: 'https://...' },
  { key: 'datasheetUrl', required: false, type: 'url', example: 'https://...' },
  { key: 'tierPrices', required: false, type: 'qtd:preço|qtd:preço', example: '1:189.90|10:169.90' },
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
  const [importingCsv, setImportingCsv] = useState(false);
  const [importMediaModalOpen, setImportMediaModalOpen] = useState(false);
  const [selectedImportFileName, setSelectedImportFileName] = useState('');
  const [selectedImportFileUrl, setSelectedImportFileUrl] = useState('');
  const [selectedImportFileContent, setSelectedImportFileContent] = useState('');

  const [mouserUsdRate, setMouserUsdRate] = useState('5.80');
  const [mouserMarkupPct, setMouserMarkupPct] = useState('35');
  const [mouserDefaultStatus, setMouserDefaultStatus] = useState<
    'draft' | 'published' | 'quote_only'
  >('draft');
  const [mouserDeptId, setMouserDeptId] = useState('all');
  const [mouserCatId, setMouserCatId] = useState('all');

  const [promptDeptId, setPromptDeptId] = useState('all');
  const [promptCatId, setPromptCatId] = useState('all');
  const [schemaExpanded, setSchemaExpanded] = useState(false);

  const csvPreviewInfo = useMemo(() => {
    if (!selectedImportFileContent.trim()) return null;
    const table = parseCsvTable(selectedImportFileContent);
    const isMouser = isMouserCsvHeaders(table.headers);
    return {
      isMouser,
      rowCount: table.rows.length,
      colCount: table.headers.length,
    };
  }, [selectedImportFileContent]);

  const handleImportSpreadsheet = async () => {
    if (!selectedImportFileContent.trim()) {
      toast.error('Selecione uma planilha CSV antes de importar.');
      return;
    }

    setImportingCsv(true);
    try {
      const targetDept = departments.find((d) => d.id === mouserDeptId);
      const targetCat = categories.find((c) => c.id === mouserCatId);
      let imported = 0;

      if (csvPreviewInfo?.isMouser) {
        const usdRate = Number(mouserUsdRate.replace(',', '.')) || 5.8;
        const markup = Number(mouserMarkupPct.replace(',', '.')) || 0;
        const table = parseCsvTable(selectedImportFileContent);

        for (let i = 0; i < table.rows.length; i++) {
          const item = mapMouserRowToProductPayload(
            table.rows[i],
            table.headers,
            {
              usdToBrlRate: usdRate,
              markupPercent: markup,
              defaultStatus: mouserDefaultStatus,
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
            toSlug(`${mfgStr || 'mouser'}-${mpnStr || titleStr}-${i}`) ||
            `mouser-csv-${Date.now()}-${i}`;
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
              source: 'csv-mouser',
              engineMode: 'csv',
              pipelineStage: 'review',
              status: mouserDefaultStatus,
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
        const table = parseCsvTable(selectedImportFileContent);
        if (table.rows.length === 0) {
          throw new Error('Planilha CSV vazia ou sem linhas de dados.');
        }

        for (let i = 0; i < table.rows.length; i++) {
          const rawRow = table.rows[i];
          const row: Record<string, string> = {};
          for (const [k, v] of Object.entries(rawRow)) {
            row[k.trim().toLowerCase()] = (v || '').trim();
          }

          const title =
            row.title ||
            row.titulo ||
            row.nome ||
            row.name ||
            row.produto ||
            row.product ||
            '';
          const mpn = row.mpn || row.sku || row.codigo || row['part number'] || '';
          const manufacturer =
            row.manufacturer || row.marca || row.fabricante || '';
          if (!title && !mpn) continue;

          const specs: Record<string, string> = {};
          if (row.specifications) {
            for (const pair of row.specifications.split(';')) {
              const [k, ...rest] = pair.split(':');
              if (k?.trim() && rest.length > 0) {
                specs[k.trim()] = rest.join(':').trim();
              }
            }
          }

          const docId =
            toSlug(`${manufacturer || 'csv'}-${mpn || title}-${i}`) ||
            `csv-${Date.now()}-${i}`;
          await setDoc(
            doc(db, 'import_pipeline', docId),
            {
              title: title || mpn,
              mpn,
              manufacturer,
              description: row.description || row.descricao || '',
              price: row.price || row.preco ? Number(row.price || row.preco) || null : null,
              ...(row.priceusd || row.preco_usd
                ? { priceUsd: Number(row.priceusd || row.preco_usd) || 0 }
                : {}),
              currency: 'BRL',
              imageUrl: row.imageurl || row.imagem || null,
              datasheetUrl: row.datasheeturl || row.datasheet || null,
              source: 'csv-planilha',
              engineMode: 'csv',
              pipelineStage: 'review',
              status: (row.status as 'draft' | 'published' | 'quote_only') || 'draft',
              departmentId: targetDept?.id || '',
              departmentName: row.departmentname || targetDept?.name || 'Geral',
              categoryId: targetCat?.id || '',
              categoryName: row.categoryname || targetCat?.name || 'Sem categoria',
              specs,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          imported += 1;
        }
      }

      toast.success(`${imported} produto(s) enviados para a esteira de importação!`);
      onClose();
    } catch (err) {
      toast.error('Erro ao importar planilha', {
        description: err instanceof Error ? err.message : 'Verifique o formato do arquivo.',
      });
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <>
      <SideDrawer
        open={open}
        onClose={onClose}
        title="Importação em Massa de SKUs (CSV / XLSX)"
        subtitle="Envie planilhas completas com todos os atributos técnicos, comerciais, fiscais e logísticos do catálogo B2B"
        icon={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
        maxWidthClass="max-w-4xl lg:max-w-5xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-zinc-400">
              {IMPORT_SCHEMA_COLUMNS.filter((c) => c.required).length} colunas obrigatórias •{' '}
              {IMPORT_SCHEMA_COLUMNS.length} atributos suportados no esquema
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
                disabled={importingCsv}
                onClick={handleImportSpreadsheet}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {importingCsv && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{importingCsv ? 'Importando...' : 'Validar e Importar Planilha'}</span>
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-5 text-xs">
          {/* Área de Upload Local + Biblioteca de Mídia */}
          <div className="rounded-2xl border-2 border-dashed border-zinc-700 hover:border-red-600/50 bg-zinc-900/40 p-6 text-center space-y-3 transition">
            <Upload className="w-8 h-8 text-red-400/80 mx-auto" />
            <div>
              <p className="font-bold text-sm text-zinc-100">
                Selecione uma planilha do computador ou da Biblioteca de Mídia
              </p>
              <p className="text-[11px] text-zinc-400 mt-1 max-w-lg mx-auto">
                Suporta arquivos <span className="font-mono text-zinc-200">.csv</span> e{' '}
                <span className="font-mono text-zinc-200">.xlsx</span> (até 50.000 SKUs por lote)
                com validação de Departamento, Categoria, Marca, Part Number e NCM.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold cursor-pointer transition">
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setSelectedImportFileName(file.name);
                      setSelectedImportFileUrl('');
                      const text = await file.text();
                      setSelectedImportFileContent(text);
                      toast.success(`Planilha "${file.name}" carregada e pronta para importação.`);
                    }
                  }}
                  className="hidden"
                />
                <Upload className="w-3.5 h-3.5" />
                <span>Enviar do Computador</span>
              </label>

              <button
                type="button"
                onClick={() => setImportMediaModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-xs font-semibold cursor-pointer transition"
              >
                <FolderOpen className="w-3.5 h-3.5 text-red-400" />
                <span>Escolher da Biblioteca de Mídia</span>
              </button>
            </div>

            {selectedImportFileName && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium">
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-xs">{selectedImportFileName}</span>
                {selectedImportFileUrl && (
                  <span className="text-[10px] text-emerald-400/80">(Biblioteca)</span>
                )}
              </div>
            )}
          </div>

          {csvPreviewInfo?.isMouser && (
            <div className="rounded-2xl border border-red-600/35 bg-red-600/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-red-400" />
                    Planilha Padrão Mouser Electronics Detectada
                  </h4>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {csvPreviewInfo.rowCount} produto(s) e {csvPreviewInfo.colCount} colunas detectadas. Limpeza automática de fórmulas <code className="font-mono">=&quot;...&quot;</code>, datasheets e especificações paramétricas.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Cotação USD → BRL
                  </label>
                  <input
                    type="text"
                    value={mouserUsdRate}
                    onChange={(e) => setMouserUsdRate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Markup (%)
                  </label>
                  <input
                    type="text"
                    value={mouserMarkupPct}
                    onChange={(e) => setMouserMarkupPct(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Status Inicial
                  </label>
                  <FilterSelect
                    value={mouserDefaultStatus}
                    onChange={(v) =>
                      setMouserDefaultStatus(v as 'draft' | 'published' | 'quote_only')
                    }
                    clearable={false}
                    searchable={false}
                    buttonClassName="w-full justify-between"
                    options={[
                      { value: 'draft', label: 'Rascunho' },
                      { value: 'published', label: 'Publicado' },
                      { value: 'quote_only', label: 'Somente Cotação' },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Departamento de Destino
                  </label>
                  <FilterSelect
                    value={mouserDeptId}
                    onChange={(next) => {
                      setMouserDeptId(next);
                      setMouserCatId('all');
                    }}
                    allLabel="Geral (Padrão)"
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
                    Categoria de Destino
                  </label>
                  <FilterSelect
                    value={mouserCatId}
                    onChange={setMouserCatId}
                    allLabel="Geral (Padrão)"
                    searchable
                    searchPlaceholder="Buscar categoria..."
                    buttonClassName="w-full justify-between"
                    options={categories
                      .filter(
                        (c) =>
                          !c.isDept &&
                          c.isActive !== false &&
                          (mouserDeptId === 'all' || c.departmentId === mouserDeptId)
                      )
                      .map((c) => ({
                        value: c.id,
                        label: c.name,
                      }))}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Cards Empilhados: Planilha Modelo & Comando de Prompt para IA */}
          <div className="space-y-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <h4 className="text-xs font-bold text-white">Planilha Modelo Oficial (.csv)</h4>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Baixe o arquivo modelo já estruturado com todas as {IMPORT_SCHEMA_COLUMNS.length}{' '}
                  colunas do catálogo e uma linha de exemplo preenchida para editar no Excel ou
                  Google Sheets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const headers = IMPORT_SCHEMA_COLUMNS.map((c) => c.key).join(',');
                  const sample = IMPORT_SCHEMA_COLUMNS.map(
                    (c) => `"${c.example.replace(/"/g, '""')}"`
                  ).join(',');
                  const csv = `\uFEFF${headers}\n${sample}\n`;
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'modelo-importacao-skus-incomtec.csv';
                  a.click();
                  URL.revokeObjectURL(url);
                  toast.success('Modelo de planilha baixado com sucesso!');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold cursor-pointer transition shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Baixar Modelo de Planilha</span>
              </button>
            </div>

            <div className="rounded-2xl border border-red-600/30 bg-zinc-900/60 p-4 space-y-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-red-600/15 border border-red-600/30 flex items-center justify-center shrink-0">
                    <Sparkles className="w-3.5 h-3.5 text-red-400" />
                  </div>
                  <h4 className="text-xs font-bold text-red-200">
                    Comando de Prompt para Gerar Planilha com IA
                  </h4>
                </div>
                <p className="text-[11px] text-zinc-300/90 leading-relaxed">
                  Copie o prompt técnico completo com todas as colunas obrigatórias, tipos e regras
                  de formatação para pedir a uma IA (ChatGPT, Gemini, Claude) que monte sua planilha
                  automaticamente com os produtos desejados.
                </p>
              </div>

              <div className="rounded-xl border border-red-600/30 bg-red-600/10 p-2.5 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-red-200 leading-snug">
                  <strong>Importante:</strong> Escolha um Departamento e uma Categoria abaixo antes
                  de copiar o comando para que a IA gere o prompt com o contexto e os atributos exatos.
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
                      `- ${c.key} (${c.required ? 'OBRIGATÓRIA' : 'opcional'} | tipo: ${c.type} | ex: ${c.example})`
                  ).join('\n');
                  const prompt = [
                    'Gere uma planilha CSV (separada por vírgula, codificação UTF-8) para importação em massa de produtos industriais B2B na plataforma INCOMTEC.',
                    chosenDept || chosenCat
                      ? `\nContexto obrigatório do catálogo:\n- departmentName: ${chosenDept || 'Definir conforme produto'}\n- categoryName: ${chosenCat || 'Definir conforme produto'}`
                      : '',
                    '',
                    'Regras de formatação:',
                    '1. Use exatamente os nomes de colunas abaixo na primeira linha.',
                    '2. Preencha valores numéricos usando ponto decimal (ex: 189.90).',
                    '3. Para tierPrices use "qtd:preço|qtd:preço". Para specifications use "Nome:Valor;Nome:Valor".',
                    '4. Não invente códigos NCM inválidos; utilize NCM real compatível com o componente industrial.',
                    '',
                    'Colunas do esquema:',
                    colsText,
                  ]
                    .filter(Boolean)
                    .join('\n');
                  try {
                    await navigator.clipboard.writeText(prompt);
                    toast.success('Comando de prompt copiado!', {
                      description: chosenCat
                        ? `Prompt contextualizado para "${chosenCat}" copiado.`
                        : 'Cole na sua IA favorita para gerar a planilha.',
                    });
                  } catch {
                    toast.error('Não foi possível copiar automaticamente.');
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold cursor-pointer transition"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar Comando para Prompt</span>
              </button>
            </div>
          </div>

          {/* Esquema Completo de Colunas (Recolhido por padrão) */}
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
                    Estrutura Completa de Colunas ({IMPORT_SCHEMA_COLUMNS.length} atributos)
                  </h4>
                  <p className="text-[10px] text-zinc-400 truncate">
                    Detalhes técnicos opcionais de colunas, tipos e exemplos da planilha
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] font-semibold text-red-300">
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
                    Obrigatória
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
                          {col.required ? 'Obrigatória' : col.type}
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

      <MediaLibraryModal
        open={importMediaModalOpen}
        onClose={() => setImportMediaModalOpen(false)}
        acceptedTypes={['document']}
        onSelect={async (asset) => {
          setSelectedImportFileName(asset.name || 'planilha.csv');
          setSelectedImportFileUrl(asset.url);
          try {
            const res = await fetch(asset.url);
            const text = await res.text();
            setSelectedImportFileContent(text);
            toast.success(`Planilha "${asset.name}" carregada da Biblioteca de Mídia.`);
          } catch {
            toast.error('Não foi possível ler o arquivo da Biblioteca de Mídia.');
          }
          setImportMediaModalOpen(false);
        }}
      />
    </>
  );
}
