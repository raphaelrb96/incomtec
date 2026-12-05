'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/AdminShell';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { SideDrawer } from '@/components/ui/SideDrawer';
import {
  Search,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Settings,
  Sparkles,
  Cpu,
  Layers,
  CheckSquare,
  Square,
  Wand2,
  Edit3,
} from 'lucide-react';
import { toast } from 'sonner';
import { collection, addDoc, doc, getDoc, setDoc, increment, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { categoriesRepo } from '@/lib/firestore/repository';
import type {
  EngineMode,
  ImportProductCandidate,
  ImportSource,
} from '@/app/api/catalogo/import-search/route';
import { cn } from '@/lib/utils';

const MANUAL_OPTIONS = [
  { value: 'mouser', label: 'Mouser Electronics', description: 'Part Numbers & Datasheets B2B' },
  { value: 'digikey', label: 'DigiKey', description: 'Catálogo Paramétrico Global' },
  { value: 'mercadolivre', label: 'Mercado Livre', description: 'Busca Pública MLB' },
];

const AI_OPTIONS = [
  { value: 'gemini', label: 'Google Gemini AI', description: 'Geração & Enriquecimento' },
  { value: 'claude', label: 'Anthropic Claude', description: 'Análise Técnica B2B' },
  { value: 'openai', label: 'OpenAI GPT', description: 'Catálogo Assistido' },
];

interface DeptNode {
  id: string;
  name: string;
  slug: string;
  code: string;
  categoryCount: number;
}

interface CatNode {
  id: string;
  name: string;
  slug: string;
  departmentId: string;
  departmentName: string;
}

function normalizeText(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function toSlug(val: string): string {
  return normalizeText(val)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function CatalogoImportacaoPage() {
  const [query, setQuery] = useState('');
  const [engineMode, setEngineMode] = useState<EngineMode>('manual');
  const [source, setSource] = useState<ImportSource>('mouser');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ImportProductCandidate[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [importedIds, setImportedIds] = useState<Record<string, boolean>>({});
  const [importingId, setImportingId] = useState<string | null>(null);

  // Taxonomia do Firestore
  const [departments, setDepartments] = useState<DeptNode[]>([]);
  const [categories, setCategories] = useState<CatNode[]>([]);
  const [manualCategoryOverrides, setManualCategoryOverrides] = useState<
    Record<string, { deptId: string; deptName: string; catId: string; catName: string }>
  >({});

  // Ações em massa
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDrawerOpen, setBulkDrawerOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState<'draft' | 'published' | 'quote_only'>('draft');
  const [bulkMarkupPct, setBulkMarkupPct] = useState('0');
  const [bulkCategoryId, setBulkCategoryId] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);

  // Credenciais salvas em settings/integrations
  const [credentials, setCredentials] = useState<Record<string, string>>({});

  useEffect(() => {
    const unsubCat = categoriesRepo.subscribe(
      (docs) => {
        const depts: DeptNode[] = [];
        const cats: CatNode[] = [];
        docs.forEach((d) => {
          if (d.nodeType === 'department') {
            depts.push({
              id: d.id,
              name: String(d.name || 'Departamento'),
              slug: String(d.slug || d.id),
              code: String(d.code || d.id),
              categoryCount: Number(d.categoryCount ?? 0),
            });
          } else {
            cats.push({
              id: d.id,
              name: String(d.name || 'Categoria'),
              slug: String(d.slug || d.id),
              departmentId: String(d.departmentId || ''),
              departmentName: String(d.departmentName || 'Geral'),
            });
          }
        });
        setDepartments(depts);
        setCategories(cats);
      },
      () => {}
    );

    getDoc(doc(db, 'settings', 'integrations'))
      .then((snap) => {
        if (!snap.exists()) return;
        const d = snap.data() as Record<string, Record<string, Record<string, string>>>;
        setCredentials({
          mouserApiKey: d.catalog?.mouser?.apiKey || '',
          digikeyClientId: d.catalog?.digikey?.clientId || '',
          digikeyClientSecret: d.catalog?.digikey?.clientSecret || '',
          geminiApiKey: d.ai?.gemini?.apiKey || '',
          openaiApiKey: d.ai?.openai?.apiKey || '',
          claudeApiKey: d.ai?.claude?.apiKey || '',
        });
      })
      .catch(() => {});

    return () => unsubCat();
  }, []);

  const handleEngineSwitch = (mode: EngineMode) => {
    setEngineMode(mode);
    setSource(mode === 'manual' ? 'mouser' : 'gemini');
  };

  const findTaxonomyMatch = (item: ImportProductCandidate) => {
    if (manualCategoryOverrides[item.id]) {
      return manualCategoryOverrides[item.id];
    }
    const rawCat = normalizeText(item.category || '');
    if (rawCat) {
      const catMatch = categories.find(
        (c) =>
          normalizeText(c.name) === rawCat ||
          normalizeText(c.name).includes(rawCat) ||
          rawCat.includes(normalizeText(c.name))
      );
      if (catMatch) {
        return {
          deptId: catMatch.departmentId,
          deptName: catMatch.departmentName,
          catId: catMatch.id,
          catName: catMatch.name,
        };
      }
    }
    return null;
  };

  const handleAutoCreateTaxonomy = async (item: ImportProductCandidate) => {
    const catName = (item.category || `${item.title.split(' ').slice(0, 2).join(' ')}`).trim();
    const deptName = (item.departmentSuggestion || 'Componentes Eletrônicos').trim();

    try {
      let targetDept = departments.find(
        (d) => normalizeText(d.name) === normalizeText(deptName)
      );
      if (!targetDept) {
        const deptSlug = toSlug(deptName) || 'geral';
        const deptCode = deptName.slice(0, 3).toUpperCase();
        const deptId = await categoriesRepo.create({
          nodeType: 'department',
          name: deptName,
          slug: deptSlug,
          code: deptCode,
          sectionType: deptName,
          categoryCount: 0,
          productCount: 0,
          isActive: true,
        });
        targetDept = {
          id: deptId,
          name: deptName,
          slug: deptSlug,
          code: deptCode,
          categoryCount: 0,
        };
      }

      const catId = await categoriesRepo.create({
        nodeType: 'category',
        name: catName,
        slug: toSlug(catName) || `cat-${Date.now()}`,
        code: `${targetDept.code}-${toSlug(catName).slice(0, 4).toUpperCase()}`,
        departmentId: targetDept.id,
        departmentName: targetDept.name,
        level: 1,
        productCount: 0,
        isActive: true,
        attributeTemplates: [],
      });

      await categoriesRepo.update(targetDept.id, {
        categoryCount: targetDept.categoryCount + 1,
      });

      setManualCategoryOverrides((prev) => ({
        ...prev,
        [item.id]: {
          deptId: targetDept.id,
          deptName: targetDept.name,
          catId,
          catName,
        },
      }));

      toast.success(`Categoria "${catName}" criada em "${targetDept.name}"!`);
    } catch (err) {
      toast.error('Erro ao criar departamento/categoria', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      toast.error('Digite um termo, SKU ou Part Number para buscar.');
      return;
    }

    setLoading(true);
    setWarnings([]);
    setSelectedIds([]);
    try {
      const res = await fetch('/api/catalogo/import-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: query.trim(),
          engineMode,
          source,
          credentials,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao buscar produtos.');

      setResults(data.results || []);
      setWarnings(data.warnings || []);

      if ((data.warnings || []).length === 0) {
        const today = new Date().toISOString().slice(0, 10);
        setDoc(
          doc(db, 'settings', 'integrations_usage'),
          { [source]: { used: increment(1), dateKey: today, updatedAt: serverTimestamp() } },
          { merge: true }
        ).catch(() => {});
      }
    } catch (err) {
      toast.error('Erro na busca externa', {
        description: err instanceof Error ? err.message : 'Falha na busca.',
      });
    } finally {
      setLoading(false);
    }
  };

  const saveProductToFirestore = async (
    item: ImportProductCandidate,
    overrides?: { status?: string; markupPct?: number; cat?: CatNode | null }
  ) => {
    const matched = findTaxonomyMatch(item);
    const catObj = overrides?.cat;
    const base = item.price ?? 0;
    const markup = overrides?.markupPct ?? 0;
    const finalPrice = Number((base * (1 + markup / 100)).toFixed(2));

    await addDoc(collection(db, 'products'), {
      name: item.title,
      sku: `${item.source.toUpperCase()}-${item.partNumber}`.slice(0, 40),
      partNumber: item.partNumber,
      manufacturerName: item.manufacturer,
      departmentId: catObj?.departmentId || matched?.deptId || 'geral',
      categoryId: catObj?.id || matched?.catId || 'geral',
      categoryName: catObj?.name || matched?.catName || item.category || 'Geral',
      basePrice: finalPrice,
      currency: item.currency,
      stockAvailable: item.stock ?? 0,
      status: overrides?.status || 'draft',
      imageUrl: item.imageUrl || null,
      datasheetUrl: item.datasheetUrl || null,
      externalUrl: item.productUrl || null,
      importSource: item.source,
      specs: item.specs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  };

  const handleImportSingle = async (item: ImportProductCandidate) => {
    setImportingId(item.id);
    try {
      await saveProductToFirestore(item);
      setImportedIds((prev) => ({ ...prev, [item.id]: true }));
      toast.success('Produto importado como rascunho!', {
        description: `${item.title} (${item.partNumber})`,
      });
    } catch (err) {
      toast.error('Falha ao importar produto', {
        description: err instanceof Error ? err.message : 'Erro ao salvar.',
      });
    } finally {
      setImportingId(null);
    }
  };

  const handleBulkSave = async () => {
    const selectedItems = results.filter((r) => selectedIds.includes(r.id));
    if (selectedItems.length === 0) return;

    setBulkSaving(true);
    const chosenCat = categories.find((c) => c.id === bulkCategoryId) || null;
    const markup = Number(bulkMarkupPct || 0);

    try {
      await Promise.all(
        selectedItems.map((item) =>
          saveProductToFirestore(item, {
            status: bulkStatus,
            markupPct: markup,
            cat: chosenCat,
          })
        )
      );
      const nextImported = { ...importedIds };
      selectedItems.forEach((it) => {
        nextImported[it.id] = true;
      });
      setImportedIds(nextImported);
      setSelectedIds([]);
      setBulkDrawerOpen(false);
      toast.success(`${selectedItems.length} produtos importados em massa!`);
    } catch (err) {
      toast.error('Erro na importação em massa', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setBulkSaving(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === results.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(results.map((r) => r.id));
    }
  };

  const activeSourceOptions = useMemo(
    () => (engineMode === 'manual' ? MANUAL_OPTIONS : AI_OPTIONS),
    [engineMode]
  );

  return (
    <AdminShell
      title="Importação de Produtos"
      subtitle="Busque por APIs de catálogo (Manual) ou motores de IA, faça correspondência de taxonomia e importe em massa"
      actions={
        <Link
          href="/integracoes"
          className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 text-xs font-semibold text-zinc-200 flex items-center gap-2"
        >
          <Settings className="w-4 h-4 text-amber-400" />
          Gerenciar Integrações
        </Link>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {/* Container de Busca com Switch IA / Manual + SelectDropdown */}
        <form
          onSubmit={handleSearch}
          className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Switch Tipo de Motor de Busca (Manual / IA) */}
            <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => handleEngineSwitch('manual')}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition cursor-pointer',
                  engineMode === 'manual'
                    ? 'bg-amber-500 text-zinc-950 shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Manual (APIs)</span>
              </button>
              <button
                type="button"
                onClick={() => handleEngineSwitch('ai')}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition cursor-pointer',
                  engineMode === 'ai'
                    ? 'bg-amber-500 text-zinc-950 shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Inteligência Artificial</span>
              </button>
            </div>

            <SelectDropdown
              value={source}
              onChange={(val) => setSource(val as ImportSource)}
              sectionLabel={engineMode === 'manual' ? 'APIs de Produtos' : 'Motores de IA'}
              buttonClassName="normal-case font-bold min-w-[230px]"
              options={activeSourceOptions}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  engineMode === 'manual'
                    ? 'Digite SKU, Part Number ou palavra-chave...'
                    : 'Descreva o produto ou família industrial para a IA...'
                }
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-xs font-extrabold uppercase tracking-wide text-zinc-950 flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Buscar Produtos
            </button>
          </div>
        </form>

        {warnings.length > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3.5 space-y-1">
            {warnings.map((w, idx) => (
              <p key={idx} className="text-xs text-amber-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {w}
              </p>
            ))}
          </div>
        )}

        {/* Barra de Ações em Massa */}
        {results.length > 0 && (
          <section className="bg-zinc-950 border border-zinc-800/90 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleSelectAll}
                className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-200 hover:text-amber-300 cursor-pointer"
              >
                {selectedIds.length === results.length ? (
                  <CheckSquare className="w-4 h-4 text-amber-400" />
                ) : (
                  <Square className="w-4 h-4 text-zinc-500" />
                )}
                <span>
                  {selectedIds.length === results.length
                    ? 'Desmarcar Todos'
                    : `Selecionar Todos (${results.length})`}
                </span>
              </button>
              {selectedIds.length > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-bold">
                  {selectedIds.length} selecionados
                </span>
              )}
            </div>

            {selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBulkDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 text-xs font-semibold text-zinc-200 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Editar em Massa</span>
                </button>
                <button
                  type="button"
                  disabled={bulkSaving}
                  onClick={handleBulkSave}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
                >
                  {bulkSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Salvar {selectedIds.length} Selecionados</span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* Grid de Resultados */}
        {results.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {results.map((item) => {
              const isImported = Boolean(importedIds[item.id]);
              const isImporting = importingId === item.id;
              const isSelected = selectedIds.includes(item.id);
              const matched = findTaxonomyMatch(item);

              return (
                <div
                  key={item.id}
                  className={cn(
                    'bg-zinc-950 border rounded-2xl p-4 flex flex-col justify-between gap-4 transition',
                    isSelected ? 'border-amber-500/60 ring-1 ring-amber-500/20' : 'border-zinc-800/90'
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400 hover:text-amber-300 cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-amber-400" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-600" />
                        )}
                        <span>Selecionar</span>
                      </button>

                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        {item.source}
                      </span>
                    </div>

                    <div className="flex items-start gap-3">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-16 h-16 rounded-xl object-contain bg-white p-1 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 text-xs shrink-0">
                          Sem foto
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-zinc-100 line-clamp-2">
                          {item.title}
                        </h3>
                        <p className="text-xs text-zinc-400 font-mono mt-0.5 truncate">
                          MPN: {item.partNumber} · {item.manufacturer}
                        </p>
                      </div>
                    </div>

                    {/* Correspondência de Departamento e Categoria */}
                    {matched ? (
                      <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2 text-[11px] text-emerald-300">
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate font-semibold">
                          {matched.deptName} › {matched.catName}
                        </span>
                      </div>
                    ) : (
                      <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-amber-300 truncate">
                          Sem categoria no DB ({item.category || 'Não classificada'})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAutoCreateTaxonomy(item)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-[10px] shrink-0 cursor-pointer"
                        >
                          <Wand2 className="w-3 h-3" />
                          <span>Criar Depto/Cat</span>
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs border-t border-zinc-800 pt-2">
                      <span className="text-zinc-400">
                        Preço:{' '}
                        <strong className="text-emerald-400 font-mono">
                          {item.price !== null ? `${item.currency} ${item.price.toFixed(2)}` : 'Sob consulta'}
                        </strong>
                      </span>
                      <span className="text-zinc-400">
                        Estoque:{' '}
                        <strong className="text-zinc-200 font-mono">
                          {item.stock !== null ? item.stock : '—'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-zinc-800">
                    <button
                      type="button"
                      disabled={isImported || isImporting}
                      onClick={() => handleImportSingle(item)}
                      className={cn(
                        'flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer',
                        isImported
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500 hover:bg-amber-400 text-zinc-950 disabled:opacity-50'
                      )}
                    >
                      {isImporting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isImported ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      {isImported ? 'Importado' : 'Importar Rascunho'}
                    </button>

                    {item.datasheetUrl && (
                      <a
                        href={item.datasheetUrl}
                        target="_blank"
                        rel="noreferrer"
                        title="Datasheet PDF"
                        className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 text-zinc-300"
                      >
                        <FileText className="w-4 h-4" />
                      </a>
                    )}
                    {item.productUrl && (
                      <a
                        href={item.productUrl}
                        target="_blank"
                        rel="noreferrer"
                        title="Ver na fonte"
                        className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 text-zinc-300"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SideDrawer: Edição e Importação em Massa */}
      <SideDrawer
        open={bulkDrawerOpen}
        onClose={() => setBulkDrawerOpen(false)}
        title={`Editar & Salvar em Massa (${selectedIds.length})`}
        subtitle="Aplique status, categoria ou markup sobre todos os itens selecionados antes de gravar no Firestore."
        icon={<Edit3 className="w-4 h-4" />}
        maxWidthClass="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBulkDrawerOpen(false)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={bulkSaving}
              onClick={handleBulkSave}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
            >
              {bulkSaving ? 'Salvando...' : `Salvar ${selectedIds.length} Produtos`}
            </button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">Status dos Produtos</label>
            <SelectDropdown
              value={bulkStatus}
              onChange={(v) => setBulkStatus(v as 'draft' | 'published' | 'quote_only')}
              className="w-full"
              buttonClassName="w-full min-w-0 normal-case font-medium"
              options={[
                { value: 'draft', label: 'Rascunho' },
                { value: 'published', label: 'Publicado na Loja' },
                { value: 'quote_only', label: 'Somente Cotação' },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">
              Forçar Categoria (opcional)
            </label>
            <SelectDropdown
              value={bulkCategoryId}
              searchable
              placeholder="Usar correspondência automática"
              onChange={setBulkCategoryId}
              className="w-full"
              buttonClassName="w-full min-w-0 normal-case font-medium"
              options={[
                { value: '', label: 'Usar correspondência automática' },
                ...categories.map((c) => ({
                  value: c.id,
                  label: `${c.departmentName} › ${c.name}`,
                })),
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">Markup sobre Preço (%)</label>
            <input
              type="number"
              value={bulkMarkupPct}
              onChange={(e) => setBulkMarkupPct(e.target.value)}
              placeholder="Ex: 25"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>
      </SideDrawer>
    </AdminShell>
  );
}
