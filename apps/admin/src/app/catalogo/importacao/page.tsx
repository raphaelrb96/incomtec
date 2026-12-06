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
  Kanban,
  LayoutGrid,
  ArrowRight,
  ArrowLeft,
  Trash2,
  Clock,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  increment,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { categoriesRepo } from '@/lib/firestore/repository';
import type {
  EngineMode,
  ImportProductCandidate,
  ImportSource,
} from '@/app/api/catalogo/import-search/route';
import { cn } from '@/lib/utils';
import { FilterSelect } from '@/components/ui/FilterSelect';

type ViewContainer = 'search' | 'kanban' | 'grid';
type PipelineStage = 'captured' | 'enriching' | 'review' | 'published';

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

const KANBAN_COLUMNS: { id: PipelineStage; label: string; subtitle: string; color: string }[] = [
  { id: 'captured', label: '1. Capturados (APIs)', subtitle: 'Busca manual aguardando normalização', color: 'border-zinc-700 bg-zinc-900/60' },
  { id: 'enriching', label: '2. Enriquecimento', subtitle: 'Padronização PT-BR e atributos', color: 'border-sky-500/30 bg-sky-950/20' },
  { id: 'review', label: '3. Revisão & Conferência', subtitle: 'Pronto para análise final (IA entra aqui)', color: 'border-amber-500/30 bg-amber-950/20' },
  { id: 'published', label: '4. Publicados', subtitle: 'Ativos no catálogo oficial', color: 'border-emerald-500/30 bg-emerald-950/20' },
];

interface CatNode {
  id: string;
  name: string;
  slug: string;
  departmentId: string;
  departmentName: string;
}

interface PipelineProduct {
  id: string;
  title: string;
  mpn: string;
  manufacturer: string;
  description: string;
  price?: number;
  currency?: string;
  imageUrl?: string;
  datasheetUrl?: string;
  source: string;
  engineMode: EngineMode;
  pipelineStage: PipelineStage;
  status: 'draft' | 'published' | 'quote_only';
  departmentId: string;
  departmentName: string;
  categoryId: string;
  categoryName: string;
  specs: Record<string, string>;
  updatedAtMs: number;
}

function normalizeText(val: string): string {
  return val.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function toSlug(val: string): string {
  return normalizeText(val).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export default function CatalogoImportacaoPage() {
  const [viewContainer, setViewContainer] = useState<ViewContainer>('search');
  const [query, setQuery] = useState('');
  const [engineMode, setEngineMode] = useState<EngineMode>('manual');
  const [source, setSource] = useState<ImportSource>('mouser');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ImportProductCandidate[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [savingToPipeline, setSavingToPipeline] = useState(false);

  // Pipeline salvo no Firestore + MPNs já existentes no catálogo
  const [pipelineItems, setPipelineItems] = useState<PipelineProduct[]>([]);
  const [existingCatalogMpns, setExistingCatalogMpns] = useState<Set<string>>(new Set());

  // Taxonomia do Firestore
  const [categories, setCategories] = useState<CatNode[]>([]);
  const [credentials, setCredentials] = useState<Record<string, string>>({});

  // Geração 100% automática via Genkit
  const [autoCategoryId, setAutoCategoryId] = useState('');
  const [autoCount, setAutoCount] = useState('15');
  const [autoGenerating, setAutoGenerating] = useState(false);

  // Multiseleção & Ações em massa (funciona nos 3 containers)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDrawerOpen, setBulkDrawerOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState<'draft' | 'published' | 'quote_only'>('draft');
  const [bulkStage, setBulkStage] = useState<PipelineStage | ''>('');
  const [bulkCategoryId, setBulkCategoryId] = useState('');
  const [bulkMarkupPct, setBulkMarkupPct] = useState('0');
  const [bulkAttrKey, setBulkAttrKey] = useState('');
  const [bulkAttrValue, setBulkAttrValue] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);

  // Filtros do container Grade (exibe todos os itens filtrados)
  const [gridSearch, setGridSearch] = useState('');
  const [gridDeptFilter, setGridDeptFilter] = useState('all');
  const [gridCatFilter, setGridCatFilter] = useState('all');
  const [gridStageFilter, setGridStageFilter] = useState<'all' | PipelineStage>('all');
  const [gridStatusFilter, setGridStatusFilter] = useState<'all' | 'draft' | 'published' | 'quote_only'>('all');
  const [gridTypeFilter, setGridTypeFilter] = useState('all');

  useEffect(() => {
    const unsubCat = categoriesRepo.subscribe(
      (docs) => {
        const cats: CatNode[] = [];
        docs.forEach((d) => {
          if (d.nodeType !== 'department') {
            cats.push({
              id: d.id,
              name: String(d.name || 'Categoria'),
              slug: String(d.slug || d.id),
              departmentId: String(d.departmentId || ''),
              departmentName: String(d.departmentName || 'Geral'),
            });
          }
        });
        setCategories(cats);
      },
      () => {}
    );

    const unsubPipeline = onSnapshot(collection(db, 'import_pipeline'), (snap) => {
      const items: PipelineProduct[] = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.updatedAt as Timestamp | undefined;
        return {
          id: d.id,
          title: String(data.title || data.mpn || 'Sem título'),
          mpn: String(data.mpn || ''),
          manufacturer: String(data.manufacturer || ''),
          description: String(data.description || ''),
          price: typeof data.price === 'number' ? data.price : undefined,
          currency: String(data.currency || 'BRL'),
          imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
          datasheetUrl: data.datasheetUrl ? String(data.datasheetUrl) : undefined,
          source: String(data.source || 'manual'),
          engineMode: (data.engineMode as EngineMode) || 'manual',
          pipelineStage: (data.pipelineStage as PipelineStage) || 'captured',
          status: (data.status as 'draft' | 'published' | 'quote_only') || 'draft',
          departmentId: String(data.departmentId || ''),
          departmentName: String(data.departmentName || 'Geral'),
          categoryId: String(data.categoryId || ''),
          categoryName: String(data.categoryName || 'Sem categoria'),
          specs: (data.specs as Record<string, string>) || {},
          updatedAtMs: ts ? ts.toMillis() : Date.now(),
        };
      });
      setPipelineItems(items);
    });

    const unsubProducts = onSnapshot(collection(db, 'products'), (snap) => {
      const mpns = new Set<string>();
      snap.docs.forEach((d) => {
        const mpn = normalizeText(String(d.data().mpn || d.data().sku || ''));
        if (mpn) mpns.add(mpn);
      });
      setExistingCatalogMpns(mpns);
    });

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

    return () => {
      unsubCat();
      unsubPipeline();
      unsubProducts();
    };
  }, []);

  // Limpa seleção ao trocar de container
  const handleSwitchContainer = (next: ViewContainer) => {
    setSelectedIds([]);
    setViewContainer(next);
  };

  const handleEngineSwitch = (mode: EngineMode) => {
    setEngineMode(mode);
    setSource(mode === 'manual' ? 'mouser' : 'gemini');
  };

  const findTaxonomyMatch = (item: ImportProductCandidate) => {
    const rawCat = normalizeText(item.category || '');
    if (rawCat) {
      const catMatch = categories.find(
        (c) =>
          normalizeText(c.name) === rawCat ||
          normalizeText(c.name).includes(rawCat) ||
          rawCat.includes(normalizeText(c.name))
      );
      if (catMatch) return catMatch;
    }
    return null;
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      toast.error('Digite um Part Number (MPN), modelo ou descrição.');
      return;
    }
    setLoading(true);
    setWarnings([]);
    setSelectedIds([]);
    try {
      const res = await fetch('/api/catalogo/import-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.trim(), engineMode, source, credentials }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao consultar');
      const rawResults: ImportProductCandidate[] = data.results || [];
      const pipelineMpns = new Set(pipelineItems.map((p) => normalizeText(p.mpn)).filter(Boolean));
      const filteredResults = rawResults.filter((item) => {
        const normMpn = normalizeText(item.partNumber || '');
        if (!normMpn) return true;
        return !existingCatalogMpns.has(normMpn) && !pipelineMpns.has(normMpn);
      });
      const skippedCount = rawResults.length - filteredResults.length;
      const nextWarnings: string[] = [...(data.warnings || [])];
      if (skippedCount > 0) {
        nextWarnings.push(`${skippedCount} produto(s) já cadastrado(s) no catálogo ou pipeline foram ocultados.`);
      }
      setResults(filteredResults);
      setWarnings(nextWarnings);
      if (filteredResults.length === 0) toast.info('Nenhum produto novo encontrado.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro na busca');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  // Salva resultados selecionados da Busca no Pipeline (Kanban/Grade)
  const handleSaveSearchToPipeline = async () => {
    const chosen = results.filter((r) => selectedIds.includes(r.id));
    if (chosen.length === 0) return;

    setSavingToPipeline(true);
    // Busca manual -> Etapa 1 (captured); Busca com IA -> Etapa 3 (review)
    const initialStage: PipelineStage = engineMode === 'ai' ? 'review' : 'captured';

    try {
      for (const item of chosen) {
        const cat = findTaxonomyMatch(item);
        const docId = toSlug(`${item.manufacturer || 'gen'}-${item.partNumber || item.id}`) || `imp-${Date.now()}`;
        await setDoc(
          doc(db, 'import_pipeline', docId),
          {
            title: item.title,
            mpn: item.partNumber || '',
            manufacturer: item.manufacturer || '',
            description: item.category || '',
            price: item.price ?? null,
            currency: item.currency || 'BRL',
            imageUrl: item.imageUrl || null,
            datasheetUrl: item.datasheetUrl || null,
            source: item.source,
            engineMode,
            pipelineStage: initialStage,
            status: 'draft',
            departmentId: cat?.departmentId || '',
            departmentName: cat?.departmentName || item.departmentSuggestion || 'Geral',
            categoryId: cat?.id || '',
            categoryName: cat?.name || item.category || 'Sem categoria',
            specs: item.specs || {},
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      toast.success(
        `${chosen.length} produto(s) salvo(s) na etapa "${
          initialStage === 'review' ? '3. Revisão & Conferência' : '1. Capturados (APIs)'
        }"!`
      );
      setSelectedIds([]);
      setViewContainer('kanban');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar no pipeline');
    } finally {
      setSavingToPipeline(false);
    }
  };

  const handleMoveStage = async (id: string, nextStage: PipelineStage) => {
    try {
      await updateDoc(doc(db, 'import_pipeline', id), {
        pipelineStage: nextStage,
        updatedAt: serverTimestamp(),
      });
    } catch {
      toast.error('Erro ao mover etapa.');
    }
  };

  const handleAutoGenerateBatch = async () => {
    if (!autoCategoryId) {
      toast.error('Selecione uma categoria para gerar o lote automático.');
      return;
    }
    const cat = categories.find((c) => c.id === autoCategoryId);
    if (!cat) return;

    setAutoGenerating(true);
    try {
      const pipelineMpns = pipelineItems.map((p) => p.mpn).filter(Boolean);
      const existingMpns = Array.from(new Set([...Array.from(existingCatalogMpns), ...pipelineMpns]));

      const res = await fetch('/api/catalogo/ai-bulk-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          departmentName: cat.departmentName,
          categoryName: cat.name,
          count: Number(autoCount) || 15,
          existingMpns,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao gerar lote');

      const generated = (data.products || []) as Array<{
        title: string;
        mpn: string;
        manufacturer: string;
        description: string;
        price?: number;
        specs?: Record<string, string>;
      }>;

      const pipelineSet = new Set(pipelineMpns.map(normalizeText));
      let saved = 0;

      for (const item of generated) {
        const normMpn = normalizeText(item.mpn || '');
        if (normMpn && (existingCatalogMpns.has(normMpn) || pipelineSet.has(normMpn))) continue;

        const docId = toSlug(`${item.manufacturer || 'gen'}-${item.mpn || item.title}`) || `ai-${Date.now()}-${saved}`;
        await setDoc(
          doc(db, 'import_pipeline', docId),
          {
            title: item.title,
            mpn: item.mpn,
            manufacturer: item.manufacturer,
            description: item.description,
            price: item.price ?? null,
            currency: 'BRL',
            imageUrl: null,
            datasheetUrl: null,
            source: 'genkit-gemini',
            engineMode: 'ai',
            pipelineStage: 'review',
            status: 'draft',
            departmentId: cat.departmentId,
            departmentName: cat.departmentName,
            categoryId: cat.id,
            categoryName: cat.name,
            specs: item.specs || {},
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        saved += 1;
      }

      toast.success(`${saved} produto(s) gerados pela IA e enviados para "3. Revisão & Conferência"!`);
      setViewContainer('kanban');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro na geração automática');
    } finally {
      setAutoGenerating(false);
    }
  };

  const handleApplyBulkPipeline = async () => {
    if (selectedIds.length === 0) return;
    setBulkSaving(true);
    try {
      const forcedCat = bulkCategoryId ? categories.find((c) => c.id === bulkCategoryId) : null;
      const markup = Number(bulkMarkupPct) || 0;

      for (const id of selectedIds) {
        const item = pipelineItems.find((p) => p.id === id);
        if (!item) continue;

        const nextSpecs = { ...item.specs };
        if (bulkAttrKey.trim() && bulkAttrValue.trim()) {
          nextSpecs[bulkAttrKey.trim()] = bulkAttrValue.trim();
        }

        const nextPrice =
          typeof item.price === 'number' && markup !== 0
            ? Number((item.price * (1 + markup / 100)).toFixed(2))
            : item.price ?? null;

        const nextStage = bulkStage || (bulkStatus === 'published' ? 'published' : item.pipelineStage);

        await updateDoc(doc(db, 'import_pipeline', id), {
          status: bulkStatus,
          pipelineStage: nextStage,
          ...(forcedCat
            ? {
                departmentId: forcedCat.departmentId,
                departmentName: forcedCat.departmentName,
                categoryId: forcedCat.id,
                categoryName: forcedCat.name,
              }
            : {}),
          specs: nextSpecs,
          price: nextPrice,
          updatedAt: serverTimestamp(),
        });

        // Se publicado, grava também na coleção oficial `products`
        if (bulkStatus === 'published' || nextStage === 'published') {
          const finalCatId = forcedCat?.id || item.categoryId;
          const finalDeptId = forcedCat?.departmentId || item.departmentId;
          await addDoc(collection(db, 'products'), {
            name: item.title,
            slug: toSlug(`${item.mpn}-${item.title}`).slice(0, 80),
            mpn: item.mpn,
            sku: item.mpn,
            manufacturer: item.manufacturer,
            description: item.description,
            price: nextPrice,
            currency: item.currency || 'BRL',
            imageUrl: item.imageUrl || null,
            datasheetUrl: item.datasheetUrl || null,
            departmentId: finalDeptId,
            departmentName: forcedCat?.departmentName || item.departmentName,
            categoryId: finalCatId,
            categoryName: forcedCat?.name || item.categoryName,
            specs: nextSpecs,
            status: 'published',
            isActive: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (finalCatId) {
            await setDoc(doc(db, 'categories', finalCatId), { productCount: increment(1) }, { merge: true });
          }
          if (finalDeptId) {
            await setDoc(doc(db, 'categories', finalDeptId), { productCount: increment(1) }, { merge: true });
          }
        }
      }

      toast.success(`${selectedIds.length} produto(s) atualizado(s) em massa!`);
      setBulkDrawerOpen(false);
      setBulkAttrKey('');
      setBulkAttrValue('');
      setSelectedIds([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro na ação em massa');
    } finally {
      setBulkSaving(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    try {
      for (const id of selectedIds) {
        await deleteDoc(doc(db, 'import_pipeline', id));
      }
      toast.success(`${selectedIds.length} item(ns) removido(s) do pipeline.`);
      setSelectedIds([]);
    } catch {
      toast.error('Erro ao remover itens.');
    }
  };

  // Opções únicas para os filtros da Grade + listagem completa ordenada
  const gridFilterOptions = useMemo(() => {
    const departments = Array.from(
      new Set(pipelineItems.map((i) => i.departmentName).filter(Boolean))
    ).sort();
    const categoryNames = Array.from(
      new Set(
        pipelineItems
          .filter((i) => gridDeptFilter === 'all' || i.departmentName === gridDeptFilter)
          .map((i) => i.categoryName)
          .filter(Boolean)
      )
    ).sort();
    const sources = Array.from(
      new Set(pipelineItems.map((i) => i.source).filter(Boolean))
    ).sort();
    return { departments, categoryNames, sources };
  }, [pipelineItems, gridDeptFilter]);

  const sortedGridItems = useMemo(() => {
    const q = normalizeText(gridSearch);
    return [...pipelineItems]
      .filter((item) => {
        if (gridDeptFilter !== 'all' && item.departmentName !== gridDeptFilter) return false;
        if (gridCatFilter !== 'all' && item.categoryName !== gridCatFilter) return false;
        if (gridStageFilter !== 'all' && item.pipelineStage !== gridStageFilter) return false;
        if (gridStatusFilter !== 'all' && item.status !== gridStatusFilter) return false;
        if (gridTypeFilter !== 'all' && item.source !== gridTypeFilter) return false;
        if (q) {
          const hay = normalizeText(`${item.title} ${item.mpn} ${item.manufacturer}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }, [
    pipelineItems,
    gridSearch,
    gridDeptFilter,
    gridCatFilter,
    gridStageFilter,
    gridStatusFilter,
    gridTypeFilter,
  ]);

  return (
    <AdminShell
      title="Importação de Produtos"
      subtitle="Busque via APIs ou IA, organize no Kanban e edite atributos em massa"
    >
      {/* Barra Superior: Switch de Container + Contadores */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-3">
        <div className="flex items-center gap-1.5 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
          <button
            type="button"
            onClick={() => handleSwitchContainer('search')}
            className={cn(
              'flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors',
              viewContainer === 'search'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            )}
          >
            <Search className="w-3.5 h-3.5" />
            1. Busca (APIs / IA)
          </button>
          <button
            type="button"
            onClick={() => handleSwitchContainer('kanban')}
            className={cn(
              'flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors',
              viewContainer === 'kanban'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            )}
          >
            <Kanban className="w-3.5 h-3.5" />
            2. Kanban ({pipelineItems.length})
          </button>
          <button
            type="button"
            onClick={() => handleSwitchContainer('grid')}
            className={cn(
              'flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors',
              viewContainer === 'grid'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            )}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            3. Grade
          </button>
        </div>

        <Link
          href="/integracoes"
          className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-amber-400 transition-colors px-3 py-1.5"
        >
          <Settings className="w-3.5 h-3.5" />
          Configurar APIs
        </Link>
      </div>

      {/* Barra Flutuante de Ações em Massa */}
      {selectedIds.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <CheckSquare className="w-4 h-4" />
            {selectedIds.length} produto(s) selecionado(s)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {viewContainer === 'search' ? (
              <button
                type="button"
                disabled={savingToPipeline}
                onClick={handleSaveSearchToPipeline}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition-colors disabled:opacity-50"
              >
                {savingToPipeline ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Salvar no Pipeline ({engineMode === 'ai' ? 'Etapa 3: Revisão' : 'Etapa 1: Capturados'})
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setBulkDrawerOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Editar Atributos / Publicar em Massa
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs font-semibold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remover
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium"
            >
              Limpar
            </button>
          </div>
        </div>
      )}

      {/* CONTAINER 1: BUSCA (APIs MANUAIS OU IA) */}
      {viewContainer === 'search' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSearch}
            className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Switch Manual vs IA */}
              <div className="flex items-center gap-1.5 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => handleEngineSwitch('manual')}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                    engineMode === 'manual' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
                  )}
                >
                  <Cpu className="w-3.5 h-3.5" />
                  Busca Manual (APIs → Etapa 1)
                </button>
                <button
                  type="button"
                  onClick={() => handleEngineSwitch('ai')}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                    engineMode === 'ai' ? 'bg-amber-500/20 text-amber-300' : 'text-zinc-500 hover:text-zinc-300'
                  )}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Busca com IA (Completos → Etapa 3)
                </button>
              </div>

              <div className="w-64">
                <SelectDropdown
                  value={source}
                  onChange={(v) => setSource(v as ImportSource)}
                  options={engineMode === 'manual' ? MANUAL_OPTIONS : AI_OPTIONS}
                  className="w-full"
                  buttonClassName="w-full min-w-0 normal-case font-medium"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  engineMode === 'manual'
                    ? 'Ex: E2B-M12KS04-M1-B1, 6ES7214-1AG40-0XB0...'
                    : 'Ex: Gere 10 sensores indutivos M12 24VDC PNP IP67 reais da Omron/Sick...'
                }
                className="flex-1 px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition-colors disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                Buscar
              </button>
            </div>
          </form>

          {engineMode === 'ai' && (
            <div className="bg-amber-500/5 border border-amber-500/25 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Geração 100% Automática em Massa (Genkit + Gemini)
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Escolha a categoria e a quantidade: a IA gera produtos reais, padroniza os atributos e envia direto para a Etapa 3 (Revisão).
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-[240px]">
                  <SelectDropdown
                    value={autoCategoryId}
                    searchable
                    placeholder="Selecione a categoria de destino..."
                    onChange={setAutoCategoryId}
                    className="w-full"
                    buttonClassName="w-full min-w-0 normal-case font-medium"
                    options={categories.map((c) => ({
                      value: c.id,
                      label: `${c.departmentName} › ${c.name}`,
                    }))}
                  />
                </div>
                <div className="w-36">
                  <SelectDropdown
                    value={autoCount}
                    onChange={setAutoCount}
                    className="w-full"
                    buttonClassName="w-full min-w-0 normal-case font-medium"
                    options={[
                      { value: '10', label: '10 produtos' },
                      { value: '15', label: '15 produtos' },
                      { value: '20', label: '20 produtos' },
                      { value: '30', label: '30 produtos' },
                    ]}
                  />
                </div>
                <button
                  type="button"
                  disabled={autoGenerating || !autoCategoryId}
                  onClick={handleAutoGenerateBatch}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition-colors disabled:opacity-50"
                >
                  {autoGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {autoGenerating ? 'Gerando lote...' : 'Gerar Lote Automático'}
                </button>
              </div>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>{warnings.join(' | ')}</div>
            </div>
          )}

          {results.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {results.map((item) => {
                const selected = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => toggleSelect(item.id)}
                    className={cn(
                      'cursor-pointer rounded-2xl border p-4 transition-all space-y-2.5',
                      selected
                        ? 'border-amber-500 bg-amber-500/5'
                        : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {selected ? (
                          <CheckSquare className="w-4 h-4 text-amber-400 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-600 shrink-0" />
                        )}
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                          {item.partNumber || 'N/A'}
                        </span>
                      </div>
                      <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                        {item.source}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-zinc-100 line-clamp-2">{item.title}</h3>
                    <p className="text-xs text-zinc-400 line-clamp-2">{item.category || item.departmentSuggestion || ''}</p>
                    <div className="flex items-center justify-between pt-1 text-xs text-zinc-500">
                      <span>{item.manufacturer || 'Fabricante N/I'}</span>
                      {item.datasheetUrl && (
                        <a
                          href={item.datasheetUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1 text-amber-400 hover:underline"
                        >
                          <FileText className="w-3 h-3" /> Datasheet
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CONTAINER 2: KANBAN DE PIPELINE (LISTA HORIZONTAL FULL-HEIGHT COM SCROLL) */}
      {viewContainer === 'kanban' && (
        <div className="flex flex-row gap-4 overflow-x-auto pb-2 items-stretch h-[calc(100vh-190px)] min-h-[460px]">
          {KANBAN_COLUMNS.map((col, colIdx) => {
            const colItems = pipelineItems.filter((p) => p.pipelineStage === col.id);
            return (
              <div
                key={col.id}
                className={cn(
                  'min-w-[310px] flex-1 basis-[310px] shrink-0 rounded-2xl border p-3 flex flex-col gap-3 h-full',
                  col.color
                )}
              >
                <div className="flex items-center justify-between shrink-0">
                  <div>
                    <h3 className="text-xs font-bold text-zinc-100">{col.label}</h3>
                    <p className="text-[11px] text-zinc-500">{col.subtitle}</p>
                  </div>
                  <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-zinc-950 text-zinc-300 border border-zinc-800">
                    {colItems.length}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                  {colItems.map((item) => {
                    const selected = selectedIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        onClick={() => toggleSelect(item.id)}
                        className={cn(
                          'cursor-pointer rounded-xl border p-3 transition-all space-y-2 bg-zinc-950/90',
                          selected ? 'border-amber-500 ring-1 ring-amber-500/40' : 'border-zinc-800 hover:border-zinc-700'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {selected ? (
                              <CheckSquare className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            ) : (
                              <Square className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                            )}
                            <span className="text-[11px] font-mono text-zinc-300">{item.mpn || item.id}</span>
                          </div>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400">
                            {Object.keys(item.specs).length} atrib.
                          </span>
                        </div>

                        <p className="text-xs font-semibold text-zinc-100 line-clamp-2">{item.title}</p>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {item.departmentName} › {item.categoryName}
                        </p>

                        <div
                          className="flex items-center justify-between pt-1 border-t border-zinc-900"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={colIdx === 0}
                            onClick={() => handleMoveStage(item.id, KANBAN_COLUMNS[colIdx - 1].id)}
                            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 disabled:opacity-20"
                            title="Voltar etapa"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-[10px] text-zinc-500">{item.manufacturer}</span>
                          <button
                            type="button"
                            disabled={colIdx === KANBAN_COLUMNS.length - 1}
                            onClick={() => handleMoveStage(item.id, KANBAN_COLUMNS[colIdx + 1].id)}
                            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 disabled:opacity-20"
                            title="Avançar etapa"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CONTAINER 3: GRADE COMPLETA DE PRODUTOS COM FILTROS */}
      {viewContainer === 'grid' && (
        <div className="space-y-4">
          {/* Subcontainer de Filtros da Grade */}
          <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-200">
                Filtros da Grade ({sortedGridItems.length} de {pipelineItems.length} produtos)
              </span>
              {(gridSearch ||
                gridDeptFilter !== 'all' ||
                gridCatFilter !== 'all' ||
                gridStageFilter !== 'all' ||
                gridStatusFilter !== 'all' ||
                gridTypeFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setGridSearch('');
                    setGridDeptFilter('all');
                    setGridCatFilter('all');
                    setGridStageFilter('all');
                    setGridStatusFilter('all');
                    setGridTypeFilter('all');
                  }}
                  className="text-[11px] font-medium text-amber-400 hover:text-amber-300 transition-colors"
                >
                  Limpar filtros
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
              <input
                type="text"
                value={gridSearch}
                onChange={(e) => setGridSearch(e.target.value)}
                placeholder="Buscar título, MPN ou marca..."
                className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
              />

              <FilterSelect
                value={gridDeptFilter}
                onChange={(val) => {
                  setGridDeptFilter(val);
                  setGridCatFilter('all');
                }}
                allLabel="Todos os Departamentos"
                sectionLabel="Departamento"
                options={gridFilterOptions.departments.map((dept) => ({
                  value: dept,
                  label: dept,
                }))}
              />

              <FilterSelect
                value={gridCatFilter}
                onChange={setGridCatFilter}
                allLabel="Todas as Categorias"
                sectionLabel="Categoria"
                options={gridFilterOptions.categoryNames.map((cat) => ({
                  value: cat,
                  label: cat,
                }))}
              />

              <FilterSelect
                value={gridStageFilter}
                onChange={(val) => setGridStageFilter(val as 'all' | PipelineStage)}
                allLabel="Todas as Posições (Kanban)"
                sectionLabel="Etapa do Kanban"
                options={KANBAN_COLUMNS.map((col) => ({
                  value: col.id,
                  label: col.label,
                  description: col.subtitle,
                }))}
              />

              <FilterSelect
                value={gridStatusFilter}
                onChange={(val) =>
                  setGridStatusFilter(val as 'all' | 'draft' | 'published' | 'quote_only')
                }
                allLabel="Todos os Status"
                sectionLabel="Status do Produto"
                options={[
                  { value: 'draft', label: 'Rascunho', dotColor: '#71717a' },
                  { value: 'published', label: 'Publicado', dotColor: '#10b981' },
                  { value: 'quote_only', label: 'Sob Cotação', dotColor: '#f59e0b' },
                ]}
              />

              <FilterSelect
                value={gridTypeFilter}
                onChange={setGridTypeFilter}
                allLabel="Todos os Tipos / APIs"
                sectionLabel="Origem / Motor"
                options={gridFilterOptions.sources.map((src) => ({
                  value: src,
                  label: src,
                }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {sortedGridItems.map((item) => {
            const selected = selectedIds.includes(item.id);
            return (
              <div
                key={item.id}
                onClick={() => toggleSelect(item.id)}
                className={cn(
                  'cursor-pointer rounded-2xl border p-4 transition-all space-y-2.5 bg-zinc-900/60',
                  selected ? 'border-amber-500 bg-amber-500/5' : 'border-zinc-800 hover:border-zinc-700'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {selected ? (
                      <CheckSquare className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-zinc-600 shrink-0" />
                    )}
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-950 text-zinc-300">
                      {item.mpn || 'N/A'}
                    </span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300">
                    {item.pipelineStage}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-zinc-100 line-clamp-2">{item.title}</h3>
                <p className="text-xs text-zinc-400 truncate">
                  {item.departmentName} › {item.categoryName}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80 text-[11px] text-zinc-500">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(item.updatedAtMs).toLocaleString('pt-BR')}
                  </span>
                  <span>{Object.keys(item.specs).length} atributos</span>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* DRAWER DE AÇÕES EM MASSA (ATRIBUTOS, CATEGORIA, ETAPA E PUBLICAÇÃO) */}
      <SideDrawer
        open={bulkDrawerOpen}
        onClose={() => setBulkDrawerOpen(false)}
        title={`Edição em Massa (${selectedIds.length} itens)`}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBulkDrawerOpen(false)}
              className="px-4 py-2 rounded-xl bg-zinc-800 text-xs font-semibold text-zinc-300"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={bulkSaving}
              onClick={handleApplyBulkPipeline}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold disabled:opacity-50"
            >
              {bulkSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              Aplicar em Massa
            </button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">Status de Publicação</label>
            <SelectDropdown
              value={bulkStatus}
              onChange={(v) => setBulkStatus(v as 'draft' | 'published' | 'quote_only')}
              className="w-full"
              buttonClassName="w-full min-w-0 normal-case font-medium"
              options={[
                { value: 'draft', label: 'Rascunho (Pipeline)' },
                { value: 'published', label: 'Publicar na Loja Oficial' },
                { value: 'quote_only', label: 'Somente Cotação' },
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">Mover para Etapa do Kanban (opcional)</label>
            <SelectDropdown
              value={bulkStage}
              onChange={(v) => setBulkStage(v as PipelineStage | '')}
              className="w-full"
              buttonClassName="w-full min-w-0 normal-case font-medium"
              options={[
                { value: '', label: 'Manter etapa atual' },
                ...KANBAN_COLUMNS.map((c) => ({ value: c.id, label: c.label })),
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">Forçar Categoria</label>
            <SelectDropdown
              value={bulkCategoryId}
              searchable
              placeholder="Manter categoria atual"
              onChange={setBulkCategoryId}
              className="w-full"
              buttonClassName="w-full min-w-0 normal-case font-medium"
              options={[
                { value: '', label: 'Manter categoria atual' },
                ...categories.map((c) => ({
                  value: c.id,
                  label: `${c.departmentName} › ${c.name}`,
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-800">
            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Atributo Técnico (chave)</label>
              <input
                type="text"
                value={bulkAttrKey}
                onChange={(e) => setBulkAttrKey(e.target.value)}
                placeholder="Ex: tensao_alimentacao"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Valor Padronizado</label>
              <input
                type="text"
                value={bulkAttrValue}
                onChange={(e) => setBulkAttrValue(e.target.value)}
                placeholder="Ex: 24 V"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">Markup sobre Preço (%)</label>
            <input
              type="number"
              value={bulkMarkupPct}
              onChange={(e) => setBulkMarkupPct(e.target.value)}
              placeholder="Ex: 25"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
            />
          </div>
        </div>
      </SideDrawer>
    </AdminShell>
  );
}
