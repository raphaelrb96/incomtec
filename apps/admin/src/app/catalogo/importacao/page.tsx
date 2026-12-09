'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/AdminShell';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { SpreadsheetImportDrawer } from '@/components/catalog/SpreadsheetImportDrawer';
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
  Pencil,
  Plus,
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
import { fetchCatalogModelsForWorkType } from '@/lib/ai-telemetry/modelResolver';
import type {
  AiSource,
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

const AI_OPTIONS: Array<{
  value: AiSource;
  label: string;
  description: string;
}> = [
    { value: 'gemini', label: 'Google Gemini AI', description: 'Geração & Enriquecimento' },
    { value: 'claude', label: 'Anthropic Claude', description: 'Análise Técnica B2B' },
    { value: 'openai', label: 'OpenAI GPT', description: 'Catálogo Assistido' },
  ];

const FALLBACK_AI_MODELS: Record<
  AiSource,
  Array<{ value: string; label: string; description?: string }>
> = {
  gemini: [
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', description: 'Rápido e econômico' },
    { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', description: 'Alta precisão técnica' },
    { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite', description: 'Geração em lote' },
  ],
  claude: [
    { value: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5', description: 'Equilíbrio técnico' },
    { value: 'claude-haiku-4-5', label: 'Claude Haiku 4.5', description: 'Respostas rápidas' },
  ],
  openai: [
    { value: 'gpt-4o-mini', label: 'GPT-4o Mini', description: 'Rápido e econômico' },
    { value: 'gpt-4o', label: 'GPT-4o', description: 'Alta precisão' },
  ],
};

const KANBAN_COLUMNS: { id: PipelineStage; label: string; subtitle: string; color: string }[] = [
  { id: 'captured', label: '1. Capturados (APIs)', subtitle: 'Busca manual aguardando normalização', color: 'border-zinc-700 bg-zinc-900/60' },
  { id: 'enriching', label: '2. Enriquecimento', subtitle: 'Padronização PT-BR e atributos', color: 'border-sky-500/30 bg-sky-950/20' },
  { id: 'review', label: '3. Revisão & Conferência', subtitle: 'Pronto para análise final (IA entra aqui)', color: 'border-red-600/30 bg-red-950/20' },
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
  priceUsd?: number;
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

  // Taxonomia do Firestore + Integrações Ativas
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [categories, setCategories] = useState<CatNode[]>([]);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [enabledAiProviders, setEnabledAiProviders] = useState<AiSource[]>([]);
  const [integrationsLoaded, setIntegrationsLoaded] = useState(false);
  const [aiModel, setAiModel] = useState('gemini-2.5-flash');
  const [defaultAiModels, setDefaultAiModels] = useState<Partial<Record<AiSource, string>>>({});
  const [catalogAiModels, setCatalogAiModels] = useState<
    Partial<Record<AiSource, Array<{ value: string; label: string; description?: string }>>>
  >({});

  // Geração automática por Departamento / Categoria
  const [autoDepartmentId, setAutoDepartmentId] = useState('');
  const [autoCategoryId, setAutoCategoryId] = useState('');
  const [autoCount, setAutoCount] = useState('15');
  const [autoGenerating, setAutoGenerating] = useState(false);
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvPreviewCount, setCsvPreviewCount] = useState<number>(0);
  const [csvDeptId, setCsvDeptId] = useState('');
  const [csvCatId, setCsvCatId] = useState('');

  // Multiseleção & Ações em massa (funciona nos 3 containers)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDrawerOpen, setBulkDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PipelineProduct | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMpn, setEditMpn] = useState('');
  const [editManufacturer, setEditManufacturer] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [editCatId, setEditCatId] = useState('');
  const [editSpecs, setEditSpecs] = useState<Array<{ key: string; value: string }>>([]);
  const [savingEdit, setSavingEdit] = useState(false);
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
        const deptsMap = new Map<string, string>();
        const cats: CatNode[] = [];
        docs.forEach((d) => {
          if (d.nodeType === 'department') {
            deptsMap.set(d.id, String(d.name || 'Departamento'));
          } else {
            const deptId = String(d.departmentId || '');
            const deptName = String(d.departmentName || 'Geral');
            if (deptId && !deptsMap.has(deptId)) {
              deptsMap.set(deptId, deptName);
            }
            cats.push({
              id: d.id,
              name: String(d.name || 'Categoria'),
              slug: String(d.slug || d.id),
              departmentId: deptId,
              departmentName: deptName,
            });
          }
        });
        setDepartments(
          Array.from(deptsMap.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        );
        setCategories(cats);
      },
      () => { }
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
      .then(async (snap) => {
        if (!snap.exists()) {
          setEnabledAiProviders([]);
          return;
        }
        const d = snap.data() as {
          catalog?: Record<string, Record<string, unknown>>;
          ai?: Record<string, Record<string, unknown>>;
        };
        const ai = d.ai || {};
        const activeAis: AiSource[] = [];
        const defaults: Partial<Record<AiSource, string>> = {};
        (['gemini', 'claude', 'openai'] as AiSource[]).forEach((prov) => {
          const cfg = ai[prov];
          const isEnabled = Boolean(cfg?.enabled);
          const hasKey = typeof cfg?.apiKey === 'string' && cfg.apiKey.trim().length > 0;
          if (isEnabled && hasKey) {
            activeAis.push(prov);
          }
          const defMap = cfg?.defaultModels as Record<string, string> | undefined;
          if (defMap?.products?.trim()) {
            defaults[prov] = defMap.products.trim();
          }
        });
        setEnabledAiProviders(activeAis);
        setDefaultAiModels(defaults);
        setCredentials({
          mouserApiKey: String(d.catalog?.mouser?.apiKey || ''),
          digikeyClientId: String(d.catalog?.digikey?.clientId || ''),
          digikeyClientSecret: String(d.catalog?.digikey?.clientSecret || ''),
          geminiApiKey: String(ai.gemini?.apiKey || ''),
          openaiApiKey: String(ai.openai?.apiKey || ''),
          claudeApiKey: String(ai.claude?.apiKey || ''),
        });

        const catalogEntries = await Promise.all(
          activeAis.map(async (prov) => {
            const list = await fetchCatalogModelsForWorkType(prov, 'conversations');
            const mapped = list.map((m) => ({
              value: m.model,
              label: m.displayName || m.model,
              description: m.description || undefined,
            }));
            return [prov, mapped] as const;
          })
        );
        const byProv: Partial<
          Record<AiSource, Array<{ value: string; label: string; description?: string }>>
        > = {};
        for (const [prov, items] of catalogEntries) {
          if (items.length > 0) byProv[prov] = items;
        }
        setCatalogAiModels(byProv);
      })
      .catch(() => setEnabledAiProviders([]))
      .finally(() => setIntegrationsLoaded(true));

    return () => {
      unsubCat();
      unsubPipeline();
      unsubProducts();
    };
  }, []);

  const activeAiOptions = useMemo(
    () => AI_OPTIONS.filter((opt) => enabledAiProviders.includes(opt.value)),
    [enabledAiProviders]
  );

  const activeModelOptions = useMemo(() => {
    if (engineMode !== 'ai') return [];
    const prov = source as AiSource;
    const fromCatalog = catalogAiModels[prov];
    if (fromCatalog && fromCatalog.length > 0) return fromCatalog;
    return FALLBACK_AI_MODELS[prov] || FALLBACK_AI_MODELS.gemini;
  }, [engineMode, source, catalogAiModels]);

  useEffect(() => {
    if (engineMode !== 'ai' || activeModelOptions.length === 0) return;
    const prov = source as AiSource;
    const preferred = defaultAiModels[prov];
    if (preferred && activeModelOptions.some((m) => m.value === preferred)) {
      setAiModel(preferred);
    } else if (!activeModelOptions.some((m) => m.value === aiModel)) {
      setAiModel(activeModelOptions[0].value);
    }
  }, [engineMode, source, activeModelOptions, defaultAiModels, aiModel]);

  const filteredAutoCategories = useMemo(() => {
    if (!autoDepartmentId) return categories;
    return categories.filter((c) => c.departmentId === autoDepartmentId);
  }, [categories, autoDepartmentId]);

  // Limpa seleção ao trocar de container
  const handleSwitchContainer = (next: ViewContainer) => {
    setSelectedIds([]);
    setViewContainer(next);
  };

  const handleEngineSwitch = (mode: EngineMode) => {
    setEngineMode(mode);
    if (mode === 'manual') {
      setSource('mouser');
    } else {
      setSource(enabledAiProviders[0] || ('gemini' as ImportSource));
    }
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
    if (engineMode === 'ai') {
      if (enabledAiProviders.length === 0 || !enabledAiProviders.includes(source as AiSource)) {
        toast.error('Ative e configure uma integração de IA em Integrações & APIs antes de usar o modo Automatizado.');
        return;
      }
      if (!query.trim() && (autoCategoryId || autoDepartmentId)) {
        await handleAutoGenerateBatch();
        return;
      }
    }

    if (!query.trim()) {
      toast.error(
        engineMode === 'manual'
          ? 'Digite um Part Number (MPN), modelo ou descrição.'
          : 'Descreva o produto que deseja buscar com IA ou selecione departamento/categoria para gerar em lote.'
      );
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
          model: engineMode === 'ai' ? aiModel : undefined,
          credentials,
        }),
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
        `${chosen.length} produto(s) salvo(s) na etapa "${initialStage === 'review' ? '3. Revisão & Conferência' : '1. Capturados (APIs)'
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
    const cat = autoCategoryId ? categories.find((c) => c.id === autoCategoryId) : undefined;
    const dept = autoDepartmentId
      ? departments.find((d) => d.id === autoDepartmentId)
      : cat
        ? { id: cat.departmentId, name: cat.departmentName }
        : undefined;

    if (!cat && !dept) {
      toast.error('Selecione um departamento ou categoria para gerar o lote automático.');
      return;
    }

    const targetDeptId = cat?.departmentId || dept?.id || '';
    const targetDeptName = cat?.departmentName || dept?.name || 'Geral';
    const targetCatId = cat?.id || '';
    const targetCatName = cat?.name || targetDeptName;

    setAutoGenerating(true);
    try {
      const pipelineMpns = pipelineItems.map((p) => p.mpn).filter(Boolean);
      const existingMpns = Array.from(new Set([...Array.from(existingCatalogMpns), ...pipelineMpns]));

      const res = await fetch('/api/catalogo/ai-bulk-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          departmentName: targetDeptName,
          categoryName: targetCatName,
          count: Number(autoCount) || 15,
          model: aiModel,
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
        priceUsd?: number;
        imageUrl?: string;
        datasheetUrl?: string;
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
            ...(item.priceUsd ? { priceUsd: Number(item.priceUsd) } : {}),
            currency: 'BRL',
            imageUrl: item.imageUrl || null,
            datasheetUrl: item.datasheetUrl || null,
            source: 'genkit-gemini',
            engineMode: 'ai',
            pipelineStage: 'review',
            status: 'draft',
            departmentId: targetDeptId,
            departmentName: targetDeptName,
            categoryId: targetCatId,
            categoryName: cat ? cat.name : 'Sem categoria',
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
      subtitle="Busque via APIs, planilha CSV ou IA, organize no Kanban e edite atributos em massa"
      actions={
        <button
          type="button"
          onClick={() => {
            setCsvDeptId(autoDepartmentId || '');
            setCsvCatId(autoCategoryId || '');
            setCsvFile(null);
            setCsvPreviewCount(0);
            setCsvModalOpen(true);
          }}
          className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-semibold transition"
        >
          <Download className="w-3.5 h-3.5" />
          Importar Planilha (CSV)
        </button>
      }
    >
      <div
        className={cn(
          viewContainer === 'kanban'
            ? 'h-[calc(100dvh-148px)] flex flex-col overflow-hidden'
            : ''
        )}
      >
        {/* Barra Superior: Switch de Container + Contadores */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 mb-4 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-3">
          <div className="flex items-center gap-1.5 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
            <button
              type="button"
              onClick={() => handleSwitchContainer('search')}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors',
                viewContainer === 'search'
                  ? 'bg-[#9b111e] text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              )}
            >
              <Search className="w-3.5 h-3.5" />
              Busca
            </button>
            <button
              type="button"
              onClick={() => handleSwitchContainer('kanban')}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors',
                viewContainer === 'kanban'
                  ? 'bg-[#9b111e] text-white'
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
                  ? 'bg-[#9b111e] text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              3. Grade
            </button>
          </div>

          <Link
            href="/integracoes"
            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-red-400 transition-colors px-3 py-1.5"
          >
            <Settings className="w-3.5 h-3.5" />
            Configurar APIs
          </Link>
        </div>

        {/* Barra Flutuante de Ações em Massa */}
        {selectedIds.length > 0 && (
          <div className="shrink-0 mb-4 flex flex-wrap items-center justify-between gap-3 bg-red-600/10 border border-red-600/30 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-red-300">
              <CheckSquare className="w-4 h-4" />
              {selectedIds.length} produto(s) selecionado(s)
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {viewContainer === 'search' ? (
                <button
                  type="button"
                  disabled={savingToPipeline}
                  onClick={handleSaveSearchToPipeline}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold transition-colors disabled:opacity-50"
                >
                  {savingToPipeline ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  Salvar no Pipeline ({engineMode === 'ai' ? 'Etapa 3: Revisão' : 'Etapa 1: Capturados'})
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setBulkDrawerOpen(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold transition-colors"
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

        {/* CONTAINER 1: BUSCA UNIFICADA (MANUAL OU AUTOMATIZADO COM IA ATIVA) */}
        {viewContainer === 'search' && (
          <div className="space-y-5">
            <form
              onSubmit={handleSearch}
              className="relative z-30 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Switch Manual vs Automatizado */}
                <div className="flex items-center gap-1.5 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                  <button
                    type="button"
                    onClick={() => handleEngineSwitch('manual')}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                      engineMode === 'manual' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
                    )}
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    Manual
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEngineSwitch('ai')}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                      engineMode === 'ai' ? 'bg-[#9b111e] text-white' : 'text-zinc-500 hover:text-zinc-300'
                    )}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Automatizado (IA)
                  </button>
                </div>

                <div className="w-64">
                  {engineMode === 'manual' ? (
                    <SelectDropdown
                      value={source}
                      onChange={(v) => setSource(v as ImportSource)}
                      options={MANUAL_OPTIONS}
                      className="w-full"
                      buttonClassName="w-full min-w-0 normal-case font-medium"
                    />
                  ) : activeAiOptions.length > 0 ? (
                    <SelectDropdown
                      value={source}
                      onChange={(v) => setSource(v as ImportSource)}
                      options={activeAiOptions}
                      className="w-full"
                      buttonClassName="w-full min-w-0 normal-case font-medium"
                    />
                  ) : (
                    <Link
                      href="/integracoes"
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-red-600/35 bg-red-600/10 text-xs font-semibold"
                    >
                      <span>
                        {integrationsLoaded ? 'Nenhuma IA ativada' : 'Verificando integrações...'}
                      </span>
                      <Settings className="w-3.5 h-3.5 shrink-0" />
                    </Link>
                  )}
                </div>
              </div>

              {engineMode === 'ai' && integrationsLoaded && activeAiOptions.length === 0 && (
                <div className="rounded-xl border border-red-600/30 bg-red-600/10 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Nenhuma integração de IA está ativada e configurada. Ative uma IA para liberar a busca automatizada.
                  </span>
                  <Link
                    href="/integracoes"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-[11px] font-bold"
                  >
                    <Settings className="w-3 h-3" />
                    Ativar em Integrações
                  </Link>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      engineMode === 'manual'
                        ? 'Ex: E2B-M12KS04-M1-B1, 6ES7214-1AG40-0XB0...'
                        : 'Descreva o produto ou modelo (ou deixe vazio e escolha departamento/categoria abaixo)...'
                    }
                    className="flex-1 px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-red-600"
                  />
                  {engineMode === 'ai' && activeAiOptions.length > 0 && (
                    <div className="w-full sm:w-56 shrink-0">
                      <SelectDropdown
                        value={aiModel}
                        onChange={setAiModel}
                        options={activeModelOptions}
                        placeholder="Modelo de IA..."
                        sectionLabel="Modelo de IA"
                        className="w-full"
                        buttonClassName="w-full min-w-0 h-[42px] normal-case font-medium"
                      />
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={
                      loading ||
                      autoGenerating ||
                      (engineMode === 'ai' && activeAiOptions.length === 0)
                    }
                    className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
                  >
                    {loading || autoGenerating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : engineMode === 'ai' ? (
                      <Sparkles className="w-4 h-4" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                    {engineMode === 'ai'
                      ? autoGenerating
                        ? 'Gerando com IA...'
                        : !query.trim() && (autoCategoryId || autoDepartmentId)
                          ? 'Gerar Lote com IA'
                          : 'Buscar com IA'
                      : 'Buscar'}
                  </button>
                </div>

                {engineMode === 'ai' && activeAiOptions.length > 0 && (
                  <div className="pt-2 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <div className="sm:col-span-5">
                      <SelectDropdown
                        value={autoDepartmentId}
                        searchable
                        placeholder="Departamento (opcional)..."
                        sectionLabel="Departamentos"
                        onChange={(deptId) => {
                          setAutoDepartmentId(deptId);
                          if (deptId && autoCategoryId) {
                            const match = categories.find((c) => c.id === autoCategoryId);
                            if (match && match.departmentId !== deptId) {
                              setAutoCategoryId('');
                            }
                          }
                        }}
                        className="w-full"
                        buttonClassName="w-full min-w-0 normal-case font-medium"
                        options={[
                          { value: '', label: 'Todos os Departamentos' },
                          ...departments.map((d) => ({
                            value: d.id,
                            label: d.name,
                          })),
                        ]}
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <SelectDropdown
                        value={autoCategoryId}
                        searchable
                        placeholder="Categoria (opcional)..."
                        sectionLabel="Categorias"
                        onChange={(catId) => {
                          setAutoCategoryId(catId);
                          if (catId && !autoDepartmentId) {
                            const cat = categories.find((c) => c.id === catId);
                            if (cat?.departmentId) setAutoDepartmentId(cat.departmentId);
                          }
                        }}
                        className="w-full"
                        buttonClassName="w-full min-w-0 normal-case font-medium"
                        options={[
                          { value: '', label: 'Todas as Categorias' },
                          ...filteredAutoCategories.map((c) => ({
                            value: c.id,
                            label: c.name,
                            description: autoDepartmentId ? undefined : c.departmentName,
                          })),
                        ]}
                      />
                    </div>
                    <div className="sm:col-span-2">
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
                  </div>
                )}
              </div>
            </form>

            {warnings.length > 0 && (
              <div className="bg-red-600/10 border border-red-600/30 rounded-xl p-3 text-xs text-red-300 flex items-start gap-2">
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
                          ? 'border-red-600 bg-red-600/5'
                          : 'border-zinc-800/90 bg-zinc-950 hover:border-zinc-700'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {selected ? (
                            <CheckSquare className="w-4 h-4 text-red-400 shrink-0" />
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
                            className="flex items-center gap-1 text-red-400 hover:underline"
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

        {/* CONTAINER 2: KANBAN DE PIPELINE (SCROLL HORIZONTAL VISÍVEL E SCROLL SÓ INTERNO NAS COLUNAS) */}
        {viewContainer === 'kanban' && (
          <div className="flex-1 min-h-0 flex flex-row gap-4 overflow-x-auto overflow-y-hidden pb-2 items-stretch">
            {KANBAN_COLUMNS.map((col, colIdx) => {
              const colItems = pipelineItems.filter((p) => p.pipelineStage === col.id);
              return (
                <div
                  key={col.id}
                  className={cn(
                    'min-w-[300px] flex-1 basis-[300px] shrink-0 rounded-2xl border p-3 flex flex-col gap-2.5 h-full min-h-0',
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

                  <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1">
                    {colItems.map((item) => {
                      const selected = selectedIds.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          onClick={() => toggleSelect(item.id)}
                          className={cn(
                            'cursor-pointer rounded-xl border p-3 transition-all space-y-2 bg-zinc-950/90',
                            selected ? 'border-red-600 ring-1 ring-red-600/40' : 'border-zinc-800 hover:border-zinc-700'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {selected ? (
                                <CheckSquare className="w-3.5 h-3.5 text-red-400 shrink-0" />
                              ) : (
                                <Square className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                              )}
                              <span className="text-[11px] font-mono text-zinc-300">{item.mpn || item.id}</span>
                            </div>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400">
                              {Object.keys(item.specs).length} atrib.
                            </span>
                          </div>

                          <div className="flex items-start gap-2.5">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                className="h-10 w-10 shrink-0 rounded-lg border border-zinc-800 object-cover bg-zinc-900"
                              />
                            ) : null}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-zinc-100 line-clamp-2">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-zinc-500 truncate">
                                {item.departmentName} › {item.categoryName}
                              </p>
                            </div>
                          </div>

                          <div
                            className="flex items-center justify-between pt-1 border-t border-zinc-900"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              disabled={colIdx === 0}
                              onClick={() => handleMoveStage(item.id, KANBAN_COLUMNS[colIdx - 1].id)}
                              className="cursor-pointer p-1 rounded hover:bg-zinc-800 text-zinc-400 disabled:opacity-20"
                              title="Voltar etapa"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setEditTitle(item.title || '');
                                setEditMpn(item.mpn || '');
                                setEditManufacturer(item.manufacturer || '');
                                setEditPrice(item.price !== undefined ? String(item.price) : '');
                                setEditDescription(item.description || '');
                                setEditDeptId(item.departmentId || '');
                                setEditCatId(item.categoryId || '');
                                setEditSpecs(
                                  Object.entries(item.specs || {}).map(([key, value]) => ({
                                    key,
                                    value: String(value),
                                  }))
                                );
                              }}
                              className="cursor-pointer inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-zinc-300 hover:border-amber-500/40 hover:text-amber-300 transition"
                            >
                              <Pencil className="w-3 h-3" />
                              Editar
                            </button>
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
            <div className="relative z-30 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 space-y-3">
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
                      className="text-[11px] font-medium text-red-400 hover:text-red-300 transition-colors"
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
                  className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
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
                    { value: 'quote_only', label: 'Sob Cotação', dotColor: '#9b111e' },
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

                <button
                  type="button"
                  onClick={() => {
                    const visibleIds = sortedGridItems.map((i) => i.id);
                    const allSelected =
                      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
                    setSelectedIds(allSelected ? [] : visibleIds);
                  }}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 transition"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-amber-400" />
                  {sortedGridItems.length > 0 &&
                    sortedGridItems.every((i) => selectedIds.includes(i.id))
                    ? 'Desmarcar Todos'
                    : `Selecionar Todos (${sortedGridItems.length})`}
                </button>

                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`Apagar ${selectedIds.length} item(ns) selecionado(s) da esteira?`)) return;
                      try {
                        for (const id of selectedIds) {
                          await deleteDoc(doc(db, 'import_pipeline', id));
                        }
                        toast.success(`${selectedIds.length} item(ns) apagado(s)!`);
                        setSelectedIds([]);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Erro ao apagar itens');
                      }
                    }}
                    className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Apagar ({selectedIds.length})
                  </button>
                )}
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
                      selected ? 'border-red-600 bg-red-600/5' : 'border-zinc-800 hover:border-zinc-700'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {selected ? (
                          <CheckSquare className="w-4 h-4 text-red-400 shrink-0" />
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

                    <div className="flex items-start gap-3">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-12 w-12 shrink-0 rounded-xl border border-zinc-800 object-cover bg-zinc-950"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-sm font-semibold text-zinc-100 line-clamp-2">
                          {item.title}
                        </h3>
                        <p className="text-xs text-zinc-400 truncate">
                          <span className="font-semibold text-amber-300">
                            {item.manufacturer || 'Sem marca'}
                          </span>{' '}
                          · {item.departmentName} › {item.categoryName}
                        </p>
                        {(item.price || item.priceUsd) && (
                          <div className="flex items-center gap-2 font-mono text-[11px]">
                            {item.price ? (
                              <span className="font-bold text-emerald-400">
                                R$ {Number(item.price).toFixed(2)}
                              </span>
                            ) : null}
                            {item.priceUsd ? (
                              <span className="text-zinc-400">
                                US$ {Number(item.priceUsd).toFixed(2)}
                              </span>
                            ) : null}
                          </div>
                        )}
                      </div>
                    </div>

                    {Object.keys(item.specs).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {Object.entries(item.specs)
                          .slice(0, 4)
                          .map(([k, v]) => (
                            <span
                              key={k}
                              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[10px] text-zinc-300"
                            >
                              <span className="text-zinc-500">{k}:</span>
                              <span className="font-medium text-amber-300">{v}</span>
                            </span>
                          ))}
                        {Object.keys(item.specs).length > 4 && (
                          <span className="rounded-md bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-400">
                            +{Object.keys(item.specs).length - 4}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80 text-[11px] text-zinc-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(item.updatedAtMs).toLocaleString('pt-BR')}
                      </span>
                      <div className="flex items-center gap-2">
                        <span>{Object.keys(item.specs).length} atributos</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingItem(item);
                            setEditTitle(item.title || '');
                            setEditMpn(item.mpn || '');
                            setEditManufacturer(item.manufacturer || '');
                            setEditPrice(item.price !== undefined ? String(item.price) : '');
                            setEditDescription(item.description || '');
                            setEditSpecs(
                              Object.entries(item.specs || {}).map(([key, value]) => ({
                                key,
                                value: String(value),
                              }))
                            );
                          }}
                          className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-[10px] font-semibold text-zinc-300 hover:border-amber-500/40 hover:text-amber-300 transition"
                        >
                          <Pencil className="w-3 h-3" />
                          Editar
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <SpreadsheetImportDrawer
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        departments={departments}
        categories={categories}
      />

      {/* DRAWER DE AÇÕES EM MASSA (ATRIBUTOS, CATEGORIA, ETAPA E PUBLICAÇÃO) */}
      <SideDrawer
        open={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        title="Editar Produto & Atributos"
        subtitle={editingItem ? `${editingItem.mpn || 'Sem MPN'} · ${editingItem.categoryName}` : ''}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={savingEdit || !editingItem}
              onClick={async () => {
                if (!editingItem) return;
                setSavingEdit(true);
                try {
                  const specsObj: Record<string, string> = {};
                  for (const row of editSpecs) {
                    if (row.key.trim()) specsObj[row.key.trim()] = row.value.trim();
                  }
                  const deptName =
                    departments.find((d) => d.id === editDeptId)?.name ||
                    editingItem.departmentName ||
                    'Geral';
                  const catName =
                    categories.find((c) => c.id === editCatId)?.name ||
                    editingItem.categoryName ||
                    'Sem categoria';
                  await updateDoc(doc(db, 'import_pipeline', editingItem.id), {
                    title: editTitle.trim(),
                    mpn: editMpn.trim(),
                    manufacturer: editManufacturer.trim(),
                    departmentId: editDeptId,
                    departmentName: deptName,
                    categoryId: editCatId,
                    categoryName: catName,
                    ...(editPrice !== '' ? { price: Number(editPrice) || 0 } : {}),
                    description: editDescription.trim(),
                    specs: specsObj,
                    updatedAt: serverTimestamp(),
                  });
                  toast.success('Produto atualizado!');
                  setEditingItem(null);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Erro ao atualizar produto');
                } finally {
                  setSavingEdit(false);
                }
              }}
              className="cursor-pointer disabled:cursor-not-allowed rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {savingEdit ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-zinc-300">Título</label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-zinc-300">MPN</label>
              <input
                type="text"
                value={editMpn}
                onChange={(e) => setEditMpn(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-zinc-300">Fabricante</label>
              <input
                type="text"
                value={editManufacturer}
                onChange={(e) => setEditManufacturer(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-zinc-300">Departamento</label>
              <SelectDropdown
                value={editDeptId}
                onChange={(next) => {
                  setEditDeptId(next);
                  setEditCatId('');
                }}
                placeholder="Geral"
                options={[
                  { value: '', label: 'Geral' },
                  ...departments.map((d) => ({ value: d.id, label: d.name })),
                ]}
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-zinc-300">Categoria</label>
              <SelectDropdown
                value={editCatId}
                onChange={setEditCatId}
                placeholder="Sem categoria"
                options={[
                  { value: '', label: 'Sem categoria' },
                  ...categories
                    .filter((c) => !editDeptId || c.departmentId === editDeptId)
                    .map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-zinc-300">Preço Estimado (R$)</label>
            <input
              type="number"
              step="0.01"
              value={editPrice}
              onChange={(e) => setEditPrice(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-zinc-300">Descrição Técnica</label>
            <textarea
              rows={3}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="space-y-2 border-t border-zinc-800 pt-3">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-amber-400">Atributos Técnicos (Specs)</label>
              <button
                type="button"
                onClick={() => setEditSpecs((prev) => [...prev, { key: '', value: '' }])}
                className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-800"
              >
                <Plus className="w-3 h-3" />
                Adicionar Atributo
              </button>
            </div>

            {editSpecs.length === 0 ? (
              <p className="text-[11px] text-zinc-500">Nenhum atributo cadastrado.</p>
            ) : (
              <div className="space-y-2">
                {editSpecs.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={row.key}
                      onChange={(e) =>
                        setEditSpecs((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                        )
                      }
                      placeholder="Chave (ex: tensao)"
                      className="w-2/5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 font-mono text-zinc-200"
                    />
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) =>
                        setEditSpecs((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                        )
                      }
                      placeholder="Valor (ex: 24V DC)"
                      className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-zinc-100"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditSpecs((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="cursor-pointer rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </SideDrawer>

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
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold disabled:opacity-50"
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
