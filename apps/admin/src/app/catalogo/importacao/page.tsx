'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AdminShell } from '@/components/AdminShell';
import { useAuth } from '@/contexts/AuthContext';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { SpreadsheetImportDrawer } from '@/components/catalog/SpreadsheetImportDrawer';
import { BatchSkusDrawer } from '@/components/catalog/lotes/BatchSkusDrawer';
import type { BatchPipelineItem } from '@/lib/catalog/categoryPlansService';
import { ImageFullscreenModal } from '@/components/media/ImageFullscreenModal';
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
  LayoutGrid,
  Trash2,
  Clock,
  SlidersHorizontal,
  Pencil,
  Plus,
  Eye,
  ChevronDown,
  ChevronUp,
  Package,
  RotateCcw,
  FolderTree,
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  ImageOff,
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
import { COLLECTIONS } from '@/lib/firestore/collections';
import {
  applyLedgerDeltaClient,
  recordProductLedgerBatch,
  subscribeGlobalLedger,
} from '@/lib/ledger/ledgerClient';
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

type ViewContainer = 'onboarding' | 'busca' | 'produtos';
type PipelineStage = 'captured' | 'enriching' | 'review' | 'published';
type PipelineTabStatus = 'pending' | 'analyzed' | 'published' | 'available' | 'all';
type ProductWorkflowStatus = 'draft' | 'quote_only' | 'published' | 'available';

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
  sectionType?: string;
}

interface PipelineProduct {
  id: string;
  title: string;
  mpn: string;
  manufacturer: string;
  description: string;
  price?: number;
  costPrice?: number;
  costPriceUsd?: number;
  priceUsd?: number;
  currency?: string;
  imageUrl?: string;
  isFallbackImage?: boolean;
  datasheetUrl?: string;
  source: string;
  engineMode: EngineMode;
  pipelineStage: PipelineStage;
  isAnalyzed?: boolean;
  status: ProductWorkflowStatus;
  inStock?: boolean;
  departmentId: string;
  departmentName: string;
  categoryId: string;
  categoryName: string;
  sectionType?: string;
  specs: Record<string, string>;
  updatedAtMs: number;
}

function classifyPipelineItem(item: PipelineProduct): PipelineTabStatus {
  if (item.status === 'available' || (item.status === 'published' && item.inStock)) {
    return 'available';
  }
  if (item.status === 'published') {
    return 'published';
  }
  if (item.status === 'quote_only' || (item.status === 'draft' && Boolean(item.isAnalyzed))) {
    return 'analyzed';
  }
  return 'pending';
}

function hasCompletePrices(costPrice?: number, costPriceUsd?: number, salePrice?: number): boolean {
  const hasCost = (Number(costPrice) || 0) > 0 || (Number(costPriceUsd) || 0) > 0;
  const hasSale = (Number(salePrice) || 0) > 0;
  return hasCost && hasSale;
}

function normalizeText(val: string): string {
  return val.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function toSlug(val: string): string {
  return normalizeText(val).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function CatalogoImportacaoContent() {
  const { firebaseUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawViewParam = searchParams.get('view');
  const viewContainer: ViewContainer =
    rawViewParam === 'busca' || rawViewParam === 'search'
      ? 'busca'
      : rawViewParam === 'produtos' || rawViewParam === 'drafts' || rawViewParam === 'all'
        ? 'produtos'
        : 'onboarding';

  const [draftFilterTab, setDraftFilterTab] = useState<PipelineTabStatus>('pending');
  const [autoStrategicFill, setAutoStrategicFill] = useState<boolean>(false);
  const [query, setQuery] = useState('');
  const [engineMode, setEngineMode] = useState<EngineMode>('ai');
  const [source, setSource] = useState<ImportSource>('gemini');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ImportProductCandidate[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [savingToPipeline, setSavingToPipeline] = useState(false);

  // Pipeline salvo no Firestore + MPNs já existentes no catálogo
  const [pipelineItems, setPipelineItems] = useState<PipelineProduct[]>([]);
  const [existingCatalogMpns, setExistingCatalogMpns] = useState<Set<string>>(new Set());
  const [batchPlanSummary, setBatchPlanSummary] = useState({
    totalPlans: 0,
    activePlans: 0,
    pendingBatches: 0,
    generatedSkus: 0,
  });

  // Taxonomia do Firestore + Integrações Ativas
  const [departments, setDepartments] = useState<
    Array<{ id: string; name: string; sectionType?: string }>
  >([]);
  const [categories, setCategories] = useState<CatNode[]>([]);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [enabledAiProviders, setEnabledAiProviders] = useState<AiSource[]>([]);
  const [integrationsLoaded, setIntegrationsLoaded] = useState(false);
  const [aiModel, setAiModel] = useState('gemini-2.5-flash');
  const [defaultAiModels, setDefaultAiModels] = useState<Partial<Record<AiSource, string>>>({});
  const [catalogAiModels, setCatalogAiModels] = useState<
    Partial<Record<AiSource, Array<{ value: string; label: string; description?: string }>>>
  >({});

  // Planejamento automático por Seção / Departamento / Categoria
  const [autoSectionType, setAutoSectionType] = useState('');
  const [autoDepartmentId, setAutoDepartmentId] = useState('');
  const [autoCategoryId, setAutoCategoryId] = useState('');
  const [autoGenerating, setAutoGenerating] = useState(false);
  const [planQueueItems, setPlanQueueItems] = useState<
    Array<{
      id: string;
      queueGroupId: string;
      departmentId: string;
      departmentName: string;
      categoryId: string;
      categoryName: string;
      model: string;
      refinementPrompt?: string;
      status: 'queued' | 'running' | 'completed' | 'error' | 'paused';
      planId?: string;
      summary?: {
        totalBrands?: number;
        totalSubcategories?: number;
        totalSubcollections?: number;
        totalBatches?: number;
      };
      errorMessage?: string;
      createdAtMs?: number;
      finishedAtMs?: number;
    }>
  >([]);
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvPreviewCount, setCsvPreviewCount] = useState<number>(0);
  const [csvDeptId, setCsvDeptId] = useState('');
  const [csvCatId, setCsvCatId] = useState('');

  // Multiseleção & Ações em massa
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [viewingItem, setViewingItem] = useState<PipelineProduct | null>(null);
  const [fullscreenImg, setFullscreenImg] = useState<{ src: string; alt: string } | null>(null);
  const [bulkDrawerOpen, setBulkDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PipelineProduct | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMpn, setEditMpn] = useState('');
  const [editManufacturer, setEditManufacturer] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCostPrice, setEditCostPrice] = useState('');
  const [editCostPriceUsd, setEditCostPriceUsd] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [editCatId, setEditCatId] = useState('');
  const [editSpecs, setEditSpecs] = useState<Array<{ key: string; value: string }>>([]);
  const [brokenImageIds, setBrokenImageIds] = useState<Record<string, boolean>>({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [bulkStatus, setBulkStatus] = useState<ProductWorkflowStatus>('draft');
  const [bulkSectionType, setBulkSectionType] = useState('');
  const [bulkDepartmentId, setBulkDepartmentId] = useState('');
  const [bulkCategoryId, setBulkCategoryId] = useState('');
  const [bulkMarkupPct, setBulkMarkupPct] = useState('0');
  const [bulkAttrKey, setBulkAttrKey] = useState('');
  const [bulkAttrValue, setBulkAttrValue] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);

  // Filtros da esteira (Seção, Departamento e Categoria)
  const [gridSearch, setGridSearch] = useState('');
  const [gridSectionFilter, setGridSectionFilter] = useState('all');
  const [gridDeptFilter, setGridDeptFilter] = useState('all');
  const [gridCatFilter, setGridCatFilter] = useState('all');
  const [onlyWithImage, setOnlyWithImage] = useState(false);

  useEffect(() => {
    const unsubCat = categoriesRepo.subscribe(
      (docs) => {
        const deptsMap = new Map<string, { id: string; name: string; sectionType?: string }>();
        const cats: CatNode[] = [];
        docs.forEach((d) => {
          if (d.nodeType === 'department') {
            deptsMap.set(d.id, {
              id: d.id,
              name: String(d.name || 'Departamento'),
              sectionType: d.sectionType ? String(d.sectionType) : undefined,
            });
          } else {
            const deptId = String(d.departmentId || '');
            const deptName = String(d.departmentName || 'Geral');
            if (deptId && !deptsMap.has(deptId)) {
              deptsMap.set(deptId, {
                id: deptId,
                name: deptName,
                sectionType: d.sectionType ? String(d.sectionType) : undefined,
              });
            }
            cats.push({
              id: d.id,
              name: String(d.name || 'Categoria'),
              slug: String(d.slug || d.id),
              departmentId: deptId,
              departmentName: deptName,
              sectionType: d.sectionType ? String(d.sectionType) : 'industrial',
            });
          }
        });
        setDepartments(
          Array.from(deptsMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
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
          costPrice: typeof data.costPrice === 'number' ? data.costPrice : undefined,
          costPriceUsd:
            typeof data.costPriceUsd === 'number'
              ? data.costPriceUsd
              : typeof data.priceUsd === 'number'
                ? data.priceUsd
                : undefined,
          priceUsd: typeof data.priceUsd === 'number' ? data.priceUsd : undefined,
          currency: String(data.currency || 'BRL'),
          imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
          isFallbackImage: Boolean(data.isFallbackImage),
          datasheetUrl: data.datasheetUrl ? String(data.datasheetUrl) : undefined,
          source: String(data.source || 'manual'),
          engineMode: (data.engineMode as EngineMode) || 'manual',
          pipelineStage: (data.pipelineStage as PipelineStage) || 'captured',
          isAnalyzed: Boolean(data.isAnalyzed),
          status: (data.status as ProductWorkflowStatus) || 'draft',
          inStock: Boolean(data.inStock),
          departmentId: String(data.departmentId || ''),
          departmentName: String(data.departmentName || 'Geral'),
          categoryId: String(data.categoryId || ''),
          categoryName: String(data.categoryName || 'Sem categoria'),
          sectionType: data.sectionType ? String(data.sectionType) : undefined,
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

    const unsubLedger = subscribeGlobalLedger((ledger) => {
      if (!ledger) return;
      const iq = ledger.importQueue;
      setBatchPlanSummary({
        totalPlans: Number(iq.plansActive ?? 0),
        activePlans: Number(iq.plansActive ?? 0),
        pendingBatches: Number(iq.batchesActive ?? 0),
        generatedSkus:
          Number(iq.pipelinePending ?? 0) +
          Number(iq.pipelineProcessing ?? 0) +
          Number(iq.pipelineReady ?? 0) +
          Number(iq.pipelinePublished ?? 0),
      });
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
        if (activeAis.length > 0) {
          setSource((prev) => (activeAis.includes(prev as AiSource) ? prev : activeAis[0]));
        }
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

    const unsubPlanQueues = onSnapshot(collection(db, 'ai_plan_queue_items'), (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as {
          queueGroupId: string;
          departmentId: string;
          departmentName: string;
          categoryId: string;
          categoryName: string;
          model: string;
          refinementPrompt?: string;
          status: 'queued' | 'running' | 'completed' | 'error' | 'paused';
          planId?: string;
          summary?: {
            totalBrands?: number;
            totalSubcategories?: number;
            totalSubcollections?: number;
            totalBatches?: number;
          };
          errorMessage?: string;
          createdAtMs?: number;
          finishedAtMs?: number;
        }),
      }));
      const rank = (s: string) =>
        s === 'running' ? 0 : s === 'queued' ? 1 : s === 'paused' ? 2 : s === 'error' ? 3 : 4;
      list.sort((a, b) => {
        const diff = rank(a.status) - rank(b.status);
        if (diff !== 0) return diff;
        return (b.createdAtMs || 0) - (a.createdAtMs || 0);
      });
      setPlanQueueItems(list);
    });

    return () => {
      unsubCat();
      unsubPipeline();
      unsubProducts();
      unsubLedger();
      unsubPlanQueues();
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

  const lastModelProviderRef = React.useRef<string>('');

  useEffect(() => {
    if (engineMode !== 'ai' || activeModelOptions.length === 0) return;
    const prov = source as AiSource;
    const preferred = defaultAiModels[prov];
    const providerKey = `${prov}:${preferred || ''}`;
    const isCurrentValid = activeModelOptions.some((m) => m.value === aiModel);

    if (lastModelProviderRef.current !== providerKey) {
      lastModelProviderRef.current = providerKey;
      if (preferred && activeModelOptions.some((m) => m.value === preferred)) {
        setAiModel(preferred);
        return;
      }
    }

    if (!isCurrentValid) {
      setAiModel(activeModelOptions[0].value);
    }
  }, [engineMode, source, activeModelOptions, defaultAiModels, aiModel]);

  const sectionOptions = useMemo(() => {
    const raw = new Set<string>();
    departments.forEach((d) => {
      if (d.sectionType) raw.add(d.sectionType);
    });
    categories.forEach((c) => {
      if (c.sectionType) raw.add(c.sectionType);
    });
    return Array.from(raw)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'))
      .map((s) => ({ value: s, label: s }));
  }, [departments, categories]);

  const filteredAutoDepartments = useMemo(() => {
    if (!autoSectionType) return departments;
    const deptIdsFromCats = new Set(
      categories.filter((c) => c.sectionType === autoSectionType).map((c) => c.departmentId)
    );
    return departments.filter(
      (d) => d.sectionType === autoSectionType || deptIdsFromCats.has(d.id)
    );
  }, [departments, categories, autoSectionType]);

  const filteredAutoCategories = useMemo(() => {
    return categories.filter((c) => {
      if (autoDepartmentId && c.departmentId !== autoDepartmentId) return false;
      if (autoSectionType) {
        const dept = departments.find((d) => d.id === c.departmentId);
        const matchesSection =
          c.sectionType === autoSectionType || dept?.sectionType === autoSectionType;
        if (!matchesSection) return false;
      }
      return true;
    });
  }, [categories, departments, autoDepartmentId, autoSectionType]);

  // Limpa seleção e navega entre onboarding e containers imersivos via URL
  const handleSwitchContainer = (next: ViewContainer) => {
    setSelectedIds([]);
    if (next === 'onboarding') {
      router.push('/catalogo/importacao');
    } else {
      router.push(`/catalogo/importacao?view=${next}`);
    }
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
      await handleCreateCategoryPlan();
      return;
    }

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
        body: JSON.stringify({
          query: query.trim(),
          engineMode,
          source,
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
            pipelineStage: 'captured',
            isAnalyzed: false,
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
      toast.success(`${chosen.length} produto(s) salvo(s) em Rascunhos (Pendentes)!`);
      setSelectedIds([]);
      setDraftFilterTab('pending');
      router.push('/catalogo/importacao?view=produtos');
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

  const handlePlanQueueAction = async (payload: {
    itemId?: string;
    queueGroupId?: string;
    action: 'pause' | 'resume' | 'retry' | 'dismiss' | 'clear_finished';
  }) => {
    try {
      const token = firebaseUser ? await firebaseUser.getIdToken() : null;
      if (!token) {
        toast.error('Sessão expirada. Faça login novamente.');
        return;
      }
      const res = await fetch('/api/catalogo/ai-plan-department-queue', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error || 'Falha ao atualizar item da fila.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao atualizar fila.');
    }
  };

  const handleCreateCategoryPlan = async () => {
    const cat = autoCategoryId ? categories.find((c) => c.id === autoCategoryId) : undefined;
    const dept = autoDepartmentId
      ? departments.find((d) => d.id === autoDepartmentId)
      : cat
        ? { id: cat.departmentId, name: cat.departmentName }
        : undefined;

    if (!dept) {
      toast.error('Selecione um departamento para iniciar o planejamento.');
      return;
    }

    const token = firebaseUser ? await firebaseUser.getIdToken() : null;
    if (!token) {
      toast.error('Sessão expirada. Faça login novamente para iniciar o planejamento.');
      return;
    }

    setAutoGenerating(true);
    setWarnings([]);
    try {
      const deptCats = cat
        ? [{ id: cat.id, name: cat.name }]
        : categories
            .filter((c) => c.departmentId === dept.id)
            .map((c) => ({ id: c.id, name: c.name }));

      const qRes = await fetch('/api/catalogo/ai-plan-department-queue', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          departmentId: dept.id,
          departmentName: dept.name,
          ...(cat ? { categoryId: cat.id, categoryName: cat.name } : {}),
          model: aiModel,
          refinementPrompt: query.trim(),
          categories: deptCats,
          skipExisting: !cat,
        }),
      });
      const qData = (await qRes.json()) as {
        error?: string;
        totalCount?: number;
        skippedCount?: number;
      };
      if (!qRes.ok) {
        throw new Error(qData.error || 'Erro ao iniciar fila de planejamento no servidor');
      }

      const queuedCount = Number(qData.totalCount) || 1;
      const skipped = Number(qData.skippedCount) || 0;
      toast.success(
        cat
          ? `Planejamento de "${cat.name}" colocado em fila no servidor!`
          : `Fila criada no servidor: ${queuedCount} categoria(s) em execução${
              skipped > 0 ? ` (${skipped} já planejada(s) pulada(s))` : ''
            }.`
      );
      setQuery('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao planejar categoria com IA';
      setWarnings([msg]);
      toast.error(msg);
    } finally {
      setAutoGenerating(false);
    }
  };

  const handleApplyBulkPipeline = async () => {
    if (selectedIds.length === 0) return;
    setBulkSaving(true);
    try {
      const forcedCat = bulkCategoryId ? categories.find((c) => c.id === bulkCategoryId) : null;
      const forcedDept = bulkDepartmentId
        ? departments.find((d) => d.id === bulkDepartmentId)
        : null;
      const markup = Number(bulkMarkupPct) || 0;
      let downgradedToQuoteCount = 0;
      const publishedForLedger: Array<{
        status: string;
        departmentId?: string;
        departmentName?: string;
        categoryId?: string;
        categoryName?: string;
        manufacturerName?: string;
      }> = [];

      for (const id of selectedIds) {
        const item = pipelineItems.find((p) => p.id === id);
        if (!item) continue;

        const nextSpecs = { ...item.specs };
        if (bulkAttrKey.trim() && bulkAttrValue.trim()) {
          nextSpecs[bulkAttrKey.trim()] = bulkAttrValue.trim();
        }

        const nextPrice =
          typeof item.price === 'number' && markup !== 0
            ? Math.round(item.price * (1 + markup / 100))
            : item.price !== undefined && item.price !== null
              ? Math.round(item.price)
              : null;

        // Regra de negócio: só produto com preço de custo e de venda pode ir para loja oficial / disponível
        const wantsStorefront = bulkStatus === 'published' || bulkStatus === 'available';
        const priceOk = hasCompletePrices(
          item.costPrice,
          item.costPriceUsd ?? item.priceUsd,
          nextPrice ?? undefined
        );

        let effectiveStatus: ProductWorkflowStatus = bulkStatus;
        if (wantsStorefront && !priceOk) {
          effectiveStatus = 'quote_only';
          downgradedToQuoteCount += 1;
        }

        const nextAnalyzed = effectiveStatus !== 'draft';
        const nextStage: PipelineStage =
          effectiveStatus === 'published' || effectiveStatus === 'available'
            ? 'published'
            : effectiveStatus === 'quote_only'
              ? 'review'
              : 'captured';
        const nextInStock = effectiveStatus === 'available';

        const taxonomyPatch = forcedCat
          ? {
              departmentId: forcedCat.departmentId,
              departmentName: forcedCat.departmentName,
              categoryId: forcedCat.id,
              categoryName: forcedCat.name,
              ...(forcedCat.sectionType ? { sectionType: forcedCat.sectionType } : {}),
            }
          : forcedDept
            ? {
                departmentId: forcedDept.id,
                departmentName: forcedDept.name,
                ...(forcedDept.sectionType ? { sectionType: forcedDept.sectionType } : {}),
              }
            : bulkSectionType
              ? { sectionType: bulkSectionType }
              : {};

        await updateDoc(doc(db, 'import_pipeline', id), {
          status: effectiveStatus,
          isAnalyzed: nextAnalyzed,
          pipelineStage: nextStage,
          inStock: nextInStock,
          ...taxonomyPatch,
          specs: nextSpecs,
          price: nextPrice,
          updatedAt: serverTimestamp(),
        });

        // Se publicado ou disponível em estoque (com preço completo), grava também na coleção oficial `products`
        if (effectiveStatus === 'published' || effectiveStatus === 'available') {
          const finalCatId = forcedCat?.id || item.categoryId;
          const finalDeptId = forcedCat?.departmentId || forcedDept?.id || item.departmentId;
          await addDoc(collection(db, 'products'), {
            name: item.title,
            slug: toSlug(`${item.mpn}-${item.title}`).slice(0, 80),
            mpn: item.mpn,
            sku: item.mpn,
            manufacturer: item.manufacturer,
            description: item.description,
            price: nextPrice,
            ...(typeof item.costPrice === 'number' ? { costPrice: item.costPrice } : {}),
            ...(typeof item.costPriceUsd === 'number'
              ? { costPriceUsd: item.costPriceUsd }
              : {}),
            currency: item.currency || 'BRL',
            imageUrl: item.imageUrl || null,
            datasheetUrl: item.datasheetUrl || null,
            departmentId: finalDeptId,
            departmentName:
              forcedCat?.departmentName || forcedDept?.name || item.departmentName,
            categoryId: finalCatId,
            categoryName: forcedCat?.name || item.categoryName,
            specs: nextSpecs,
            status: 'published',
            inStock: nextInStock,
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
          publishedForLedger.push({
            status: 'published',
            departmentId: finalDeptId || undefined,
            departmentName:
              forcedCat?.departmentName || forcedDept?.name || item.departmentName || undefined,
            categoryId: finalCatId || undefined,
            categoryName: forcedCat?.name || item.categoryName || undefined,
            manufacturerName: item.manufacturer || undefined,
          });
        }
      }

      if (publishedForLedger.length > 0) {
        await recordProductLedgerBatch('create', publishedForLedger);
        try {
          await applyLedgerDeltaClient({
            global: {
              'importQueue.pipelinePending': -publishedForLedger.length,
              'importQueue.pipelinePublished': publishedForLedger.length,
            },
          });
        } catch {
          // não-bloqueante
        }
      }

      if (downgradedToQuoteCount > 0) {
        toast.warning(
          `${downgradedToQuoteCount} item(ns) sem preço completo (custo + venda) ficaram como Analisado (Somente Cotação).`
        );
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

  const resolveItemSectionType = (item: PipelineProduct): string => {
    if (item.sectionType) return item.sectionType;
    const matchedCat = categories.find((c) => c.id === item.categoryId);
    if (matchedCat?.sectionType) return matchedCat.sectionType;
    const matchedDept = departments.find((d) => d.id === item.departmentId);
    return matchedDept?.sectionType || '';
  };

  // Opções únicas para os filtros de Seção, Departamento e Categoria
  const gridFilterOptions = useMemo(() => {
    const deptNames = Array.from(
      new Set(
        pipelineItems
          .filter((i) => {
            if (gridSectionFilter === 'all') return true;
            const sec =
              i.sectionType ||
              categories.find((c) => c.id === i.categoryId)?.sectionType ||
              departments.find((d) => d.id === i.departmentId)?.sectionType ||
              '';
            return sec === gridSectionFilter;
          })
          .map((i) => i.departmentName)
          .filter(Boolean)
      )
    ).sort();
    const categoryNames = Array.from(
      new Set(
        pipelineItems
          .filter((i) => {
            if (gridDeptFilter !== 'all' && i.departmentName !== gridDeptFilter) return false;
            if (gridSectionFilter !== 'all') {
              const sec =
                i.sectionType ||
                categories.find((c) => c.id === i.categoryId)?.sectionType ||
                departments.find((d) => d.id === i.departmentId)?.sectionType ||
                '';
              if (sec !== gridSectionFilter) return false;
            }
            return true;
          })
          .map((i) => i.categoryName)
          .filter(Boolean)
      )
    ).sort();
    return { departments: deptNames, categoryNames };
  }, [pipelineItems, gridSectionFilter, gridDeptFilter, categories, departments]);

  const draftCount = useMemo(
    () => pipelineItems.filter((p) => p.status === 'draft').length,
    [pipelineItems]
  );

  const handleToggleAnalyzed = async (item: PipelineProduct, nextAnalyzed: boolean) => {
    try {
      await updateDoc(doc(db, 'import_pipeline', item.id), {
        isAnalyzed: nextAnalyzed,
        status: nextAnalyzed ? 'quote_only' : 'draft',
        pipelineStage: nextAnalyzed ? 'review' : 'captured',
        updatedAt: serverTimestamp(),
      });
      toast.success(
        nextAnalyzed
          ? `"${item.title}" movido para Analisados (Cotação).`
          : `"${item.title}" movido para Pendentes.`
      );
    } catch {
      toast.error('Erro ao atualizar status de análise.');
    }
  };

  const sortedGridItems = useMemo(() => {
    const q = normalizeText(gridSearch);
    return [...pipelineItems]
      .filter((item) => {
        if (gridSectionFilter !== 'all') {
          const sec =
            item.sectionType ||
            categories.find((c) => c.id === item.categoryId)?.sectionType ||
            departments.find((d) => d.id === item.departmentId)?.sectionType ||
            '';
          if (sec !== gridSectionFilter) return false;
        }
        if (gridDeptFilter !== 'all' && item.departmentName !== gridDeptFilter) return false;
        if (gridCatFilter !== 'all' && item.categoryName !== gridCatFilter) return false;
        if (onlyWithImage && !(item.imageUrl && item.imageUrl.trim())) return false;
        if (q) {
          const hay = normalizeText(`${item.title} ${item.mpn} ${item.manufacturer}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aHasImg = Boolean(a.imageUrl && a.imageUrl.trim()) ? 1 : 0;
        const bHasImg = Boolean(b.imageUrl && b.imageUrl.trim()) ? 1 : 0;
        if (aHasImg !== bHasImg) return bHasImg - aHasImg;
        return b.updatedAtMs - a.updatedAtMs;
      });
  }, [
    pipelineItems,
    gridSearch,
    gridSectionFilter,
    gridDeptFilter,
    gridCatFilter,
    onlyWithImage,
    categories,
    departments,
  ]);

  const draftPendingItems = useMemo(
    () => sortedGridItems.filter((i) => classifyPipelineItem(i) === 'pending'),
    [sortedGridItems]
  );
  const draftAnalyzedItems = useMemo(
    () => sortedGridItems.filter((i) => classifyPipelineItem(i) === 'analyzed'),
    [sortedGridItems]
  );
  const draftPublishedItems = useMemo(
    () => sortedGridItems.filter((i) => classifyPipelineItem(i) === 'published'),
    [sortedGridItems]
  );
  const draftAvailableItems = useMemo(
    () => sortedGridItems.filter((i) => classifyPipelineItem(i) === 'available'),
    [sortedGridItems]
  );
  const displayedListItems = useMemo(() => {
    if (draftFilterTab === 'pending') return draftPendingItems;
    if (draftFilterTab === 'analyzed') return draftAnalyzedItems;
    if (draftFilterTab === 'published') return draftPublishedItems;
    if (draftFilterTab === 'available') return draftAvailableItems;
    return sortedGridItems;
  }, [
    draftFilterTab,
    draftPendingItems,
    draftAnalyzedItems,
    draftPublishedItems,
    draftAvailableItems,
    sortedGridItems,
  ]);

  const openEditDrawer = (item: PipelineProduct) => {
    setEditingItem(item);
    setEditTitle(item.title || '');
    setEditMpn(item.mpn || '');
    setEditManufacturer(item.manufacturer || '');
    setEditPrice(item.price !== undefined ? String(item.price) : '');
    setEditCostPrice(item.costPrice !== undefined ? String(item.costPrice) : '');
    setEditCostPriceUsd(
      item.costPriceUsd !== undefined
        ? String(item.costPriceUsd)
        : item.priceUsd !== undefined
          ? String(item.priceUsd)
          : ''
    );
    setEditDescription(item.description || '');
    setEditImageUrl(item.imageUrl || '');
    setEditDeptId(item.departmentId || '');
    setEditCatId(item.categoryId || '');
    setEditSpecs(
      Object.entries(item.specs || {}).map(([key, value]) => ({
        key,
        value: String(value),
      }))
    );
  };

  const renderPipelineCard = (item: PipelineProduct) => {
    const selected = selectedIds.includes(item.id);
    const isExpanded = expandedIds.includes(item.id);
    const specsCount = Object.keys(item.specs || {}).length;
    const isBlankPlaceholderUrl = Boolean(
      item.imageUrl && /spacer\.gif|1x1\.gif|blank\.gif/i.test(item.imageUrl)
    );
    const hasImgUrl = Boolean(item.imageUrl) && !isBlankPlaceholderUrl && !brokenImageIds[item.id];
    const isUsingFallback = Boolean(item.isFallbackImage);
    const hasOwnPhoto = hasImgUrl && !isUsingFallback;
    const tabClass = classifyPipelineItem(item);
    const statusLabel =
      tabClass === 'available'
        ? 'Disponível'
        : tabClass === 'published'
          ? 'Publicado'
          : tabClass === 'analyzed'
            ? 'Analisado'
            : 'Pendente';

    return (
      <div
        key={item.id}
        onClick={() => toggleSelect(item.id)}
        className={cn(
          'cursor-pointer rounded-2xl border p-3.5 transition-all space-y-2.5 bg-zinc-950',
          selected ? 'border-red-600 ring-1 ring-red-600/30 bg-red-600/5' : 'border-zinc-800 hover:border-zinc-700'
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {selected ? (
              <CheckSquare className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <Square className="w-4 h-4 text-zinc-600 shrink-0" />
            )}
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 truncate">
              {item.mpn || 'N/A'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {hasOwnPhoto ? (
              <span
                title="Produto com imagem própria válida"
                className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
              >
                <ImageIcon className="w-2.5 h-2.5" />
                Com foto
              </span>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openEditDrawer(item);
                }}
                title={
                  hasImgUrl && isUsingFallback
                    ? 'Usando imagem fallback — clique para adicionar a foto real do produto'
                    : 'Produto sem foto — clique para adicionar a URL da imagem'
                }
                className="cursor-pointer inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25 transition"
              >
                <ImageOff className="w-2.5 h-2.5" />
                {hasImgUrl && isUsingFallback ? 'Foto fallback' : 'Sem foto'}
              </button>
            )}
            <span
              className={cn(
                'text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0',
                tabClass === 'available'
                  ? 'bg-sky-500/15 border-sky-500/35 text-sky-700 dark:text-sky-300'
                  : tabClass === 'published'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : tabClass === 'analyzed'
                      ? 'bg-[#9b111e]/15 border-red-600/30 text-zinc-900 dark:text-red-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              )}
            >
              {statusLabel}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-3">
          {hasImgUrl ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFullscreenImg({ src: item.imageUrl!, alt: item.title });
              }}
              title="Ampliar imagem"
              className="h-12 w-12 shrink-0 rounded-lg border border-zinc-800 overflow-hidden bg-zinc-900 cursor-pointer"
            >
              <img
                src={item.imageUrl}
                alt={item.title}
                onLoad={(e) => {
                  if (e.currentTarget.naturalWidth <= 4 || e.currentTarget.naturalHeight <= 4) {
                    setBrokenImageIds((prev) => ({ ...prev, [item.id]: true }));
                  }
                }}
                onError={() =>
                  setBrokenImageIds((prev) => ({ ...prev, [item.id]: true }))
                }
                className="h-full w-full object-cover"
              />
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openEditDrawer(item);
              }}
              title="Sem foto — clique para adicionar"
              className="cursor-pointer h-12 w-12 shrink-0 rounded-lg border border-dashed border-amber-500/40 bg-zinc-900 hover:border-amber-400 flex items-center justify-center transition"
            >
              <ImageOff className="w-4 h-4 text-amber-400" />
            </button>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-xs font-semibold text-zinc-100 line-clamp-2 leading-snug">
              {item.title}
            </h3>
            <p className="text-[11px] text-zinc-400 truncate">
              <span className="font-semibold text-red-400">
                {item.manufacturer || 'Sem marca'}
              </span>{' '}
              · {item.departmentName} › {item.categoryName}
            </p>
            {(item.price || item.costPrice || item.priceUsd) && (
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                {item.costPrice ? (
                  <span className="text-zinc-400">
                    Custo: R$ {Math.round(Number(item.costPrice)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                ) : null}
                {item.price ? (
                  <span className="font-bold text-emerald-400">
                    Venda: R$ {Math.round(Number(item.price)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                ) : null}
                {(item.costPriceUsd || item.priceUsd) ? (
                  <span className="text-zinc-500">
                    (US$ {Math.round(Number(item.costPriceUsd || item.priceUsd)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                  </span>
                ) : null}
              </div>
            )}
          </div>
        </div>

        {isExpanded && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-2.5 space-y-1.5 text-[11px] text-zinc-400"
          >
            <p className="line-clamp-3 leading-relaxed">
              {item.description || 'Sem descrição cadastrada.'}
            </p>
            <div className="flex items-center justify-between pt-1 text-[10px] text-zinc-500">
              <span>Origem: {item.source}</span>
              {item.datasheetUrl && (
                <a
                  href={item.datasheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-red-400 hover:underline font-semibold"
                >
                  <FileText className="w-3 h-3" />
                  Datasheet
                </a>
              )}
            </div>
          </div>
        )}

        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center justify-between pt-2 border-t border-zinc-800/80 text-[11px] text-zinc-500"
        >
          <button
            type="button"
            onClick={() =>
              setExpandedIds((prev) =>
                prev.includes(item.id)
                  ? prev.filter((id) => id !== item.id)
                  : [...prev, item.id]
              )
            }
            className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 hover:text-zinc-200 cursor-pointer"
            title={isExpanded ? 'Recolher card' : 'Expandir resumo'}
          >
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
            <span>{specsCount} espec.</span>
          </button>

          <div className="flex items-center gap-1.5">
            {item.status === 'draft' && (
              <button
                type="button"
                onClick={() => handleToggleAnalyzed(item, !item.isAnalyzed)}
                title={item.isAnalyzed ? 'Voltar para Pendentes' : 'Marcar como Analisado'}
                aria-label={item.isAnalyzed ? 'Voltar para Pendentes' : 'Marcar como Analisado'}
                className={cn(
                  'cursor-pointer p-1.5 rounded-lg border transition',
                  item.isAnalyzed
                    ? 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                )}
              >
                {item.isAnalyzed ? (
                  <RotateCcw className="w-3.5 h-3.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setViewingItem(item)}
              title="Visualizar detalhes completos"
              aria-label="Visualizar detalhes completos"
              className="cursor-pointer p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-red-600/40 hover:text-red-400 transition"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => openEditDrawer(item)}
              title="Editar produto"
              aria-label="Editar produto"
              className="cursor-pointer p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-red-600/40 hover:text-red-400 transition"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const shellTitle =
    viewContainer === 'busca'
      ? 'Busca & Planejamento'
      : viewContainer === 'produtos'
        ? 'Produtos & SKUs'
        : 'Importação de Produtos';

  return (
    <AdminShell title={shellTitle}>
      <div className="space-y-4">
        {/* MINI ONBOARDING IMERSIVO (3 PORTAIS) */}
        {viewContainer === 'onboarding' && (
          <div className="mx-auto max-w-5xl py-6 md:py-12 space-y-8">
            <div className="text-center space-y-2.5 max-w-2xl mx-auto">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-600/30 bg-[#9b111e]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#9b111e] dark:text-red-300">
                <Sparkles className="w-3.5 h-3.5" />
                Central de Importação INCOMTEC
              </span>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">
                Escolha o seu ambiente de trabalho
              </h1>
              <p className="text-xs md:text-sm text-zinc-400 leading-relaxed">
                Cada opção abre uma tela imersiva e focada apenas no essencial para você buscar,
                revisar SKUs ou conduzir trabalhos em lote sem poluição visual.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Portal 1: Busca & Planejamento */}
              <button
                type="button"
                onClick={() => handleSwitchContainer('busca')}
                className="group cursor-pointer text-left rounded-2xl border border-zinc-800 bg-zinc-950 p-6 transition-all duration-200 hover:border-[#9b111e] hover:bg-zinc-900/60 hover:-translate-y-0.5 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-red-600/35 bg-[#9b111e]/15 text-[#9b111e] transition-transform duration-200 group-hover:scale-105">
                      <Search className="w-5 h-5" />
                    </div>
                    <span className="rounded-full border border-red-600/30 bg-[#9b111e]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#9b111e] dark:text-red-300">
                      IA + Raw Text
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-base font-extrabold text-white group-hover:text-red-400 transition-colors">
                      Busca & Planejamento
                    </h2>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Inicie novos planejamentos por categoria com IA (já com best sellers) ou
                      importe produtos via texto estruturado (Importação Manual).
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-zinc-800/80 pt-3.5 text-xs font-bold text-[#9b111e] dark:text-red-300">
                  <span>Abrir tela de Busca</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>

              {/* Portal 2: Produtos & SKUs */}
              <button
                type="button"
                onClick={() => handleSwitchContainer('produtos')}
                className="group cursor-pointer text-left rounded-2xl border border-zinc-800 bg-zinc-950 p-6 transition-all duration-200 hover:border-[#9b111e] hover:bg-zinc-900/60 hover:-translate-y-0.5 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-900 text-zinc-100 transition-transform duration-200 group-hover:scale-105 group-hover:border-red-600/40 group-hover:text-[#9b111e]">
                      <Package className="w-5 h-5" />
                    </div>
                    <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 font-mono text-[10px] font-bold text-zinc-300 tabular-nums">
                      {pipelineItems.length} SKUs
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-base font-extrabold text-white group-hover:text-red-400 transition-colors">
                      Produtos & SKUs
                    </h2>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Gerencie toda a esteira em 5 abas diretas: Pendentes, Analisados, Publicados,
                      Disponíveis e Todos, com edição em massa.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-zinc-800/80 pt-3.5 text-xs font-bold text-zinc-200 group-hover:text-[#9b111e] dark:group-hover:text-red-300">
                  <span>
                    {draftPendingItems.length > 0
                      ? `${draftPendingItems.length} pendente(s) p/ revisão`
                      : 'Abrir esteira de SKUs'}
                  </span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </button>

              {/* Portal 3: Trabalhos em Lote */}
              <Link
                href="/catalogo/importacao/lotes"
                className="group text-left rounded-2xl border border-zinc-800 bg-zinc-950 p-6 transition-all duration-200 hover:border-[#9b111e] hover:bg-zinc-900/60 hover:-translate-y-0.5 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-900 text-zinc-100 transition-transform duration-200 group-hover:scale-105 group-hover:border-red-600/40 group-hover:text-[#9b111e]">
                      <FolderTree className="w-5 h-5" />
                    </div>
                    <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 font-mono text-[10px] font-bold text-zinc-300 tabular-nums">
                      {batchPlanSummary.activePlans} ativo{batchPlanSummary.activePlans === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-base font-extrabold text-white group-hover:text-red-400 transition-colors">
                      Trabalhos de Importação
                    </h2>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Acesse a central de planejamentos em lote por Marca, Subcategoria e
                      Subcoleção, filas automáticas no servidor e importação estratégica.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-zinc-800/80 pt-3.5 text-xs font-bold text-zinc-200 group-hover:text-[#9b111e] dark:group-hover:text-red-300">
                  <span>
                    {batchPlanSummary.pendingBatches > 0
                      ? `${batchPlanSummary.pendingBatches} lote(s) pendente(s)`
                      : 'Abrir Trabalhos em Lote'}
                  </span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            </div>
          </div>
        )}

        {/* Barra Flutuante de Ações em Massa (Busca) */}
        {selectedIds.length > 0 && viewContainer === 'busca' && (
          <div className="shrink-0 mb-4 flex flex-wrap items-center justify-between gap-3 bg-red-600/10 border border-red-600/30 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-red-300">
              <CheckSquare className="w-4 h-4" />
              {selectedIds.length} produto(s) selecionado(s)
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingToPipeline}
                onClick={handleSaveSearchToPipeline}
                className="cursor-pointer flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold transition-colors disabled:opacity-50"
              >
                {savingToPipeline ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Salvar na Esteira (Rascunho Pendente)
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="cursor-pointer px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium"
              >
                Limpar
              </button>
            </div>
          </div>
        )}

        {/* CONTAINER IMERSIVO 1: BUSCA & PLANEJAMENTO */}
        {viewContainer === 'busca' && (
          <div className="mx-auto max-w-5xl space-y-5">
            {/* Barra Imersiva Superior da Busca */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-950 px-4 py-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleSwitchContainer('onboarding')}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-red-600/40 hover:text-white"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar</span>
                </button>
                <div className="h-4 w-px bg-zinc-800" />
                <div>
                  <h2 className="text-sm font-extrabold text-white">Busca & Planejamento com IA</h2>
                  <p className="text-[11px] text-zinc-400">
                    Defina o recorte do catálogo para planejar lotes ou use a Importação Manual por texto bruto.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyWithImage((v) => !v)}
                  className={cn(
                    'cursor-pointer inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition',
                    onlyWithImage
                      ? 'border-[#9b111e] bg-[#9b111e]/15 text-white'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                  )}
                  title="Filtrar apenas produtos que possuem foto cadastrada"
                >
                  <ImageIcon
                    className={cn('w-3.5 h-3.5', onlyWithImage ? 'text-[#9b111e]' : 'text-zinc-400')}
                  />
                  Produtos com imagem
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCsvDeptId(autoDepartmentId || '');
                    setCsvCatId(autoCategoryId || '');
                    setCsvFile(null);
                    setCsvPreviewCount(0);
                    setCsvModalOpen(true);
                  }}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-red-600/40 hover:bg-zinc-800 hover:text-white"
                >
                  <FileText className="w-3.5 h-3.5 text-[#9b111e]" />
                  <span>Importação Manual</span>
                </button>
                <Link
                  href="/integracoes"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800/80 px-3 py-2 text-xs font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-red-400"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>APIs</span>
                </Link>
              </div>
            </div>

            <form
              onSubmit={handleSearch}
              className="relative z-30 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Switch Automático (Padrão) vs Manual (Desativado Temporariamente) */}
                <div className="flex items-center gap-1.5 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                  <button
                    type="button"
                    onClick={() => handleEngineSwitch('ai')}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                      engineMode === 'ai' ? 'bg-[#9b111e] text-white' : 'text-zinc-500 hover:text-zinc-300'
                    )}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Automático (IA)
                  </button>
                  <button
                    type="button"
                    disabled
                    title="Modo manual temporariamente desativado"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-zinc-500 opacity-45 cursor-not-allowed"
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    Manual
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
                {engineMode === 'ai' && activeAiOptions.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <div className="sm:col-span-4">
                      <SelectDropdown
                        value={autoSectionType}
                        searchable
                        placeholder="Seção (opcional)..."
                        sectionLabel="Seções"
                        onChange={(sec) => {
                          setAutoSectionType(sec);
                          setAutoDepartmentId('');
                          setAutoCategoryId('');
                        }}
                        className="w-full"
                        buttonClassName="w-full min-w-0 normal-case font-medium"
                        options={[
                          { value: '', label: 'Todas as Seções' },
                          ...sectionOptions,
                        ]}
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <SelectDropdown
                        value={autoDepartmentId}
                        searchable
                        placeholder="Departamento (opcional)..."
                        sectionLabel="Departamentos"
                        onChange={(deptId) => {
                          setAutoDepartmentId(deptId);
                          if (deptId && !autoSectionType) {
                            const foundDept = departments.find((d) => d.id === deptId);
                            if (foundDept?.sectionType) {
                              setAutoSectionType(foundDept.sectionType);
                            }
                          }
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
                          ...filteredAutoDepartments.map((d) => ({
                            value: d.id,
                            label: d.name,
                          })),
                        ]}
                      />
                    </div>
                    <div className="sm:col-span-4">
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
                  </div>
                )}

                {/* Switch: Preenchimento Estratégico Inicial (Ocultado) */}
                {false && engineMode === 'ai' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-600/30 bg-[#9b111e]/10 px-4 py-3">
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-[#9b111e] shrink-0" />
                        <span className="text-xs font-bold text-zinc-900 dark:text-white">
                          Importação Estratégica Inicial (Best Sellers)
                        </span>
                        <span className="rounded-full bg-[#9b111e] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                          Automático
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-snug">
                        Ao criar o planejamento, já busca os principais produtos líderes de venda
                        da categoria e encaixa automaticamente na marca, subcategoria e subcoleção
                        corretas.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSwitchContainer('produtos')}
                        className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900/90 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 hover:border-red-600/50 hover:text-white transition"
                        title="Abrir a lista de produtos e SKUs gerados"
                      >
                        <Package className="w-3.5 h-3.5 text-red-400" />
                        Ver Lista de Produtos
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={autoStrategicFill}
                        onClick={() => setAutoStrategicFill((v) => !v)}
                        className={cn(
                          'cursor-pointer relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors',
                          autoStrategicFill
                            ? 'border-[#9b111e] bg-[#9b111e]'
                            : 'border-zinc-700 bg-zinc-800'
                        )}
                      >
                        <span
                          className={cn(
                            'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                            autoStrategicFill ? 'translate-x-5' : 'translate-x-1'
                          )}
                        />
                      </button>
                    </div>
                  </div>
                )}

                {/* Linha de Refinamento + Modelo */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      engineMode === 'manual'
                        ? 'Ex: E2B-M12KS04-M1-B1, 6ES7214-1AG40-0XB0...'
                        : 'Refinamento opcional do lote (marcas, normas, linha técnica, aplicação)...'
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
                      (engineMode === 'ai' &&
                        (activeAiOptions.length === 0 || !autoDepartmentId))
                    }
                    title={
                      engineMode === 'ai' && !autoDepartmentId
                        ? 'Selecione um Departamento para iniciar o planejamento'
                        : !autoCategoryId
                          ? 'Cria múltiplos planejamentos em fila no servidor (1 por categoria do departamento)'
                          : 'Cria um planejamento para esta categoria na fila do servidor'
                    }
                    className="flex items-center justify-center gap-2 px-5 h-[42px] rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0 cursor-pointer"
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
                        ? 'Iniciando...'
                        : !autoCategoryId
                          ? 'Iniciar Fila de Planejamento'
                          : 'Iniciar Planejamento'
                      : 'Buscar'}
                  </button>
                </div>
              </div>
            </form>

            {/* Cards Detalhados da Fila de Planejamentos (1 Documento por Departamento + Categoria) */}
            {planQueueItems.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Sparkles className="w-4 h-4 text-[#9b111e]" />
                    <span className="font-bold text-white">
                      Planejamentos em Fila ({planQueueItems.length})
                    </span>
                    <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-zinc-300 tabular-nums">
                      Executando: {planQueueItems.filter((i) => i.status === 'running').length}
                    </span>
                    <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-zinc-300 tabular-nums">
                      Em Fila: {planQueueItems.filter((i) => i.status === 'queued').length}
                    </span>
                    <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 tabular-nums">
                      Concluídos: {planQueueItems.filter((i) => i.status === 'completed').length}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href="/catalogo/importacao/lotes"
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-zinc-200 hover:border-[#9b111e]/50 hover:text-white transition"
                    >
                      Ver Trabalhos em Lote
                    </Link>
                    {planQueueItems.some(
                      (i) => i.status === 'completed' || i.status === 'error' || i.status === 'paused'
                    ) && (
                      <button
                        type="button"
                        onClick={() => handlePlanQueueAction({ action: 'clear_finished' })}
                        className="cursor-pointer rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-zinc-400 hover:text-white transition"
                      >
                        Limpar Finalizados
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {planQueueItems.map((item) => {
                    const isRunningItem = item.status === 'running';
                    const isQueuedItem = item.status === 'queued';
                    const isCompletedItem = item.status === 'completed';
                    const isPausedItem = item.status === 'paused';
                    const isErrorItem = item.status === 'error';

                    return (
                      <div
                        key={item.id}
                        className={cn(
                          'rounded-2xl border p-4 space-y-3 transition',
                          isRunningItem
                            ? 'border-[#9b111e]/60 bg-[#9b111e]/10'
                            : isCompletedItem
                              ? 'border-emerald-500/30 bg-zinc-950'
                              : isErrorItem
                                ? 'border-rose-500/35 bg-rose-950/15'
                                : 'border-zinc-800 bg-zinc-950'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                                {item.departmentName}
                              </span>
                              <span className="rounded-md border border-zinc-800 bg-zinc-900/70 px-2 py-0.5 text-[10px] font-mono text-zinc-400">
                                {item.model}
                              </span>
                            </div>
                            <h3 className="text-sm font-extrabold text-white truncate">
                              {item.categoryName}
                            </h3>
                          </div>

                          <span
                            className={cn(
                              'shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider',
                              isRunningItem
                                ? 'border-[#9b111e] bg-[#9b111e] text-white'
                                : isQueuedItem
                                  ? 'border-amber-500/35 bg-amber-500/15 text-amber-300'
                                  : isCompletedItem
                                    ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                                    : isPausedItem
                                      ? 'border-zinc-700 bg-zinc-900 text-zinc-300'
                                      : 'border-rose-500/35 bg-rose-500/15 text-rose-300'
                            )}
                          >
                            {isRunningItem && <Loader2 className="w-3 h-3 animate-spin" />}
                            {isQueuedItem && <Clock className="w-3 h-3" />}
                            {isCompletedItem && <CheckCircle2 className="w-3 h-3" />}
                            {isErrorItem && <AlertCircle className="w-3 h-3" />}
                            <span>
                              {isRunningItem
                                ? 'Planejando...'
                                : isQueuedItem
                                  ? 'Em Fila'
                                  : isCompletedItem
                                    ? 'Concluído'
                                    : isPausedItem
                                      ? 'Pausado'
                                      : 'Erro'}
                            </span>
                          </span>
                        </div>

                        {item.refinementPrompt && (
                          <p className="text-[11px] text-zinc-400 line-clamp-1">
                            Refinamento: <span className="text-zinc-300">{item.refinementPrompt}</span>
                          </p>
                        )}

                        {isRunningItem && (
                          <p className="text-[11px] text-zinc-300">
                            Executando no servidor: mapeando marcas pai, subcategorias e subcoleções. Você pode recarregar a página sem perder o processo.
                          </p>
                        )}

                        {isQueuedItem && (
                          <p className="text-[11px] text-zinc-400">
                            Pendente de execução automática na fila do servidor.
                          </p>
                        )}

                        {isCompletedItem && (
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-300">
                            <span className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1">
                              <strong className="text-white">{item.summary?.totalBrands ?? 0}</strong> marcas
                            </span>
                            <span className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1">
                              <strong className="text-white">{item.summary?.totalSubcategories ?? 0}</strong> subcategorias
                            </span>
                            <span className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1">
                              <strong className="text-white">{item.summary?.totalBatches ?? 0}</strong> lotes
                            </span>
                          </div>
                        )}

                        {isErrorItem && item.errorMessage && (
                          <p className="text-[11px] text-rose-300 line-clamp-2">
                            {item.errorMessage}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-800/80 pt-2.5">
                          {isCompletedItem && item.planId && (
                            <Link
                              href={`/catalogo/importacao/lotes/${encodeURIComponent(item.planId)}`}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#9b111e] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#7d0d18] transition"
                            >
                              <FolderTree className="w-3.5 h-3.5" />
                              <span>Abrir Trabalho em Lote</span>
                            </Link>
                          )}

                          {isQueuedItem && (
                            <button
                              type="button"
                              onClick={() =>
                                handlePlanQueueAction({ itemId: item.id, action: 'pause' })
                              }
                              className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300 hover:text-white"
                            >
                              Pausar
                            </button>
                          )}

                          {isPausedItem && (
                            <button
                              type="button"
                              onClick={() =>
                                handlePlanQueueAction({
                                  queueGroupId: item.queueGroupId,
                                  action: 'resume',
                                })
                              }
                              className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:border-[#9b111e]/60"
                            >
                              Retomar Fila
                            </button>
                          )}

                          {isErrorItem && (
                            <button
                              type="button"
                              onClick={() =>
                                handlePlanQueueAction({ itemId: item.id, action: 'retry' })
                              }
                              className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:border-[#9b111e]/60"
                            >
                              Tentar Novamente
                            </button>
                          )}

                          {!isRunningItem && (
                            <button
                              type="button"
                              onClick={() =>
                                handlePlanQueueAction({ itemId: item.id, action: 'dismiss' })
                              }
                              className="cursor-pointer rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-400 hover:text-white"
                            >
                              Remover
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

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

        {/* CONTAINER IMERSIVO 2: PRODUTOS & SKUs (5 ABAS DIRETAS, SEM TÍTULO/BOTÕES DE LOTE) */}
        {viewContainer === 'produtos' && (
          <div className="space-y-4">
            {/* Subcontainer de Abas (5 Abas) & Filtros */}
            <div className="relative z-30 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchContainer('onboarding')}
                    className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-red-600/40 hover:text-white"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Voltar</span>
                  </button>

                  <div className="inline-flex flex-wrap items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftFilterTab('pending');
                        setSelectedIds([]);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                        draftFilterTab === 'pending'
                          ? 'bg-[#9b111e] text-white'
                          : 'text-zinc-400 hover:text-zinc-100'
                      )}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Pendentes ({draftPendingItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftFilterTab('analyzed');
                        setSelectedIds([]);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                        draftFilterTab === 'analyzed'
                          ? 'bg-[#9b111e] text-white'
                          : 'text-zinc-400 hover:text-zinc-100'
                      )}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Analisados ({draftAnalyzedItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftFilterTab('published');
                        setSelectedIds([]);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                        draftFilterTab === 'published'
                          ? 'bg-emerald-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-100'
                      )}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Publicados ({draftPublishedItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftFilterTab('available');
                        setSelectedIds([]);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                        draftFilterTab === 'available'
                          ? 'bg-sky-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-100'
                      )}
                    >
                      <Package className="w-3.5 h-3.5" />
                      Disponíveis ({draftAvailableItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftFilterTab('all');
                        setSelectedIds([]);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                        draftFilterTab === 'all'
                          ? 'bg-[#9b111e] text-white'
                          : 'text-zinc-400 hover:text-zinc-100'
                      )}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      Todos ({sortedGridItems.length})
                    </button>
                  </div>
                </div>
                {(gridSearch ||
                  gridSectionFilter !== 'all' ||
                  gridDeptFilter !== 'all' ||
                  gridCatFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setGridSearch('');
                        setGridSectionFilter('all');
                        setGridDeptFilter('all');
                        setGridCatFilter('all');
                      }}
                      className="cursor-pointer text-[11px] font-medium text-red-400 hover:text-red-300 transition-colors"
                    >
                      Limpar filtros
                    </button>
                  )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2 rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-2.5 text-[11px] text-zinc-400">
                <div>
                  <strong className="text-zinc-200">Pendentes:</strong> rascunhos aguardando análise.
                </div>
                <div>
                  <strong className="text-zinc-200">Analisados:</strong> sem preço completo (custo + venda), disponíveis somente para cotação.
                </div>
                <div>
                  <strong className="text-emerald-400">Publicados:</strong> disponíveis para cotação e na loja oficial com preço de custo e venda.
                </div>
                <div>
                  <strong className="text-sky-400">Disponíveis:</strong> cotação + loja oficial com preço + estoque próprio ou de fornecedor.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <input
                  type="text"
                  value={gridSearch}
                  onChange={(e) => setGridSearch(e.target.value)}
                  placeholder="Buscar título, MPN ou marca..."
                  className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
                />

                <FilterSelect
                  value={gridSectionFilter}
                  onChange={(val) => {
                    setGridSectionFilter(val);
                    setGridDeptFilter('all');
                    setGridCatFilter('all');
                  }}
                  allLabel="Todas as Seções"
                  sectionLabel="Seção"
                  options={sectionOptions}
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

                <button
                  type="button"
                  onClick={() => setOnlyWithImage((v) => !v)}
                  className={cn(
                    'cursor-pointer inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition',
                    onlyWithImage
                      ? 'border-[#9b111e] bg-[#9b111e]/15 text-white'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                  )}
                  title="Filtrar apenas produtos que possuem foto cadastrada"
                >
                  <ImageIcon
                    className={cn('w-3.5 h-3.5', onlyWithImage ? 'text-[#9b111e]' : 'text-zinc-400')}
                  />
                  Produtos com imagem
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const visibleIds = displayedListItems.map((i) => i.id);
                    const allSelected =
                      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
                    setSelectedIds(allSelected ? [] : visibleIds);
                  }}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 transition"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-red-400" />
                  {displayedListItems.length > 0 &&
                    displayedListItems.every((i) => selectedIds.includes(i.id))
                    ? 'Desmarcar Todos'
                    : `Selecionar Todos (${displayedListItems.length})`}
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

            {/* Container de Ações em Massa (entre o card de filtros e o grid de produtos) */}
            {selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-600/30 bg-red-600/10 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-red-300">
                  <CheckSquare className="w-4 h-4" />
                  {selectedIds.length} produto(s) selecionado(s)
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkDrawerOpen(true)}
                    className="cursor-pointer flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold transition-colors"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Editar Atributos / Publicar em Massa
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteSelected}
                    className="cursor-pointer flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs font-semibold transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remover
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="cursor-pointer px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium"
                  >
                    Limpar
                  </button>
                </div>
              </div>
            )}

            {displayedListItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/60 py-12 px-4 text-center text-xs text-zinc-500">
                {draftFilterTab === 'pending'
                  ? 'Nenhum rascunho pendente encontrado.'
                  : draftFilterTab === 'analyzed'
                    ? 'Nenhum item analisado para cotação ainda.'
                    : draftFilterTab === 'published'
                      ? 'Nenhum produto publicado na loja oficial ainda.'
                      : draftFilterTab === 'available'
                        ? 'Nenhum produto disponível em estoque ainda.'
                        : 'Nenhum produto encontrado para os filtros aplicados.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {displayedListItems.map(renderPipelineCard)}
              </div>
            )}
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
                    imageUrl: editImageUrl.trim() || null,
                    isFallbackImage: false,
                    ...(editPrice !== '' ? { price: Number(editPrice) || 0 } : {}),
                    ...(editCostPrice !== '' ? { costPrice: Number(editCostPrice) || 0 } : {}),
                    ...(editCostPriceUsd !== ''
                      ? {
                          costPriceUsd: Number(editCostPriceUsd) || 0,
                          priceUsd: Number(editCostPriceUsd) || 0,
                        }
                      : {}),
                    description: editDescription.trim(),
                    specs: specsObj,
                    updatedAt: serverTimestamp(),
                  });
                  setBrokenImageIds((prev) => {
                    const next = { ...prev };
                    delete next[editingItem.id];
                    return next;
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
            <label className="mb-1 block font-semibold text-zinc-300">URL da Imagem do Produto</label>
            <div className="flex items-center gap-3">
              {editImageUrl.trim() ? (
                <img
                  src={editImageUrl.trim()}
                  alt={editTitle || 'Prévia'}
                  className="h-11 w-11 shrink-0 rounded-lg border border-zinc-800 object-cover bg-zinc-900"
                />
              ) : (
                <div className="h-11 w-11 shrink-0 rounded-lg border border-dashed border-zinc-700 bg-zinc-900 flex items-center justify-center">
                  <ImageOff className="w-4 h-4 text-zinc-500" />
                </div>
              )}
              <input
                type="url"
                value={editImageUrl}
                onChange={(e) => setEditImageUrl(e.target.value)}
                placeholder="https://exemplo.com/imagem-produto.jpg"
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-zinc-300">
                Preço de Custo (R$)
              </label>
              <input
                type="number"
                step="0.01"
                value={editCostPrice}
                onChange={(e) => setEditCostPrice(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-zinc-100 focus:border-red-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-zinc-300">
                Preço de Venda (R$)
              </label>
              <input
                type="number"
                step="0.01"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono font-bold text-emerald-400 focus:border-red-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-zinc-300">
                Custo Ref. (US$)
              </label>
              <input
                type="number"
                step="0.01"
                value={editCostPriceUsd}
                onChange={(e) => setEditCostPriceUsd(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-zinc-300 focus:border-red-600 focus:outline-none"
              />
            </div>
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

      {/* Modal Padronizado de Edição em Massa (mesmo modal da página de Trabalhos) */}
      <BatchSkusDrawer
        open={bulkDrawerOpen}
        onClose={() => setBulkDrawerOpen(false)}
        plan={null}
        batchContext={null}
        customTitle={`Edição & Publicação em Massa (${selectedIds.length} selecionado(s))`}
        customSubtitle="Edite atributos, preços, taxonomia, imagens ou publique direto para /produtos"
        skus={
          pipelineItems.filter((i) =>
            selectedIds.includes(i.id)
          ) as unknown as BatchPipelineItem[]
        }
        onToggleAnalyzed={async (item) => {
          const nextAnalyzed = !item.isAnalyzed;
          await updateDoc(doc(db, 'import_pipeline', item.id), {
            isAnalyzed: nextAnalyzed,
            pipelineStage: nextAnalyzed ? 'review' : 'captured',
            updatedAt: serverTimestamp(),
          });
          toast.success(
            nextAnalyzed ? 'SKU marcado como analisado.' : 'SKU retornado para pendente.'
          );
        }}
        onDeleteSku={async (item) => {
          await deleteDoc(doc(db, 'import_pipeline', item.id));
          setSelectedIds((prev) => prev.filter((id) => id !== item.id));
          toast.success(`Rascunho "${item.mpn}" removido da esteira.`);
        }}
      />

      {/* Modal de Visualização Aprofundada (Olho) */}
      <SideDrawer
        open={Boolean(viewingItem)}
        onClose={() => setViewingItem(null)}
        title={viewingItem?.title || 'Detalhes do Produto'}
        subtitle={
          viewingItem
            ? `MPN: ${viewingItem.mpn || 'N/A'} • ${viewingItem.manufacturer || 'Sem marca'}`
            : undefined
        }
        icon={<Eye className="w-4 h-4" />}
        maxWidthClass="max-w-2xl"
        footer={
          viewingItem ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
              >
                Fechar
              </button>
              <div className="flex items-center gap-2">
                {viewingItem.status === 'draft' && (
                  <button
                    type="button"
                    onClick={async () => {
                      const next = !viewingItem.isAnalyzed;
                      await handleToggleAnalyzed(viewingItem, next);
                      setViewingItem((prev) =>
                        prev ? { ...prev, isAnalyzed: next } : prev
                      );
                    }}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer transition',
                      viewingItem.isAnalyzed
                        ? 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                        : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25'
                    )}
                  >
                    {viewingItem.isAnalyzed ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" />
                        Voltar para Pendentes
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Marcar como Analisado
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOnlyWithImage((v) => !v)}
                  className={cn(
                    'cursor-pointer inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition',
                    onlyWithImage
                      ? 'border-[#9b111e] bg-[#9b111e]/15 text-white'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                  )}
                  title="Filtrar apenas produtos que possuem foto cadastrada"
                >
                  <ImageIcon
                    className={cn('w-3.5 h-3.5', onlyWithImage ? 'text-[#9b111e]' : 'text-zinc-400')}
                  />
                  Produtos com imagem
                </button>

                <button
                  type="button"
                  onClick={() => {
                  const target = viewingItem;
                  setViewingItem(null);
                  setEditingItem(target);
                  setEditTitle(target.title || '');
                  setEditMpn(target.mpn || '');
                  setEditManufacturer(target.manufacturer || '');
                  setEditPrice(target.price !== undefined ? String(target.price) : '');
                  setEditDescription(target.description || '');
                  setEditDeptId(target.departmentId || '');
                  setEditCatId(target.categoryId || '');
                  setEditSpecs(
                    Object.entries(target.specs || {}).map(([key, value]) => ({
                      key,
                      value: String(value),
                    }))
                  );
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar Produto
              </button>
              </div>
            </div>
          ) : null
        }
      >
        {viewingItem && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-col sm:flex-row gap-4 items-start bg-zinc-900/50 border border-zinc-800 rounded-2xl p-4">
              {viewingItem.imageUrl ? (
                <button
                  type="button"
                  onClick={() =>
                    setFullscreenImg({ src: viewingItem.imageUrl!, alt: viewingItem.title })
                  }
                  className="relative w-28 h-28 rounded-xl border border-zinc-800 overflow-hidden bg-zinc-950 shrink-0 group cursor-pointer"
                >
                  <img
                    src={viewingItem.imageUrl}
                    alt={viewingItem.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                    <Eye className="w-5 h-5" />
                  </span>
                </button>
              ) : (
                <div className="w-28 h-28 rounded-xl border border-zinc-800 bg-zinc-950 flex items-center justify-center shrink-0">
                  <Package className="w-8 h-8 text-zinc-600" />
                </div>
              )}

              <div className="flex-1 min-w-0 space-y-2">
                <h3 className="text-sm font-bold text-white leading-snug">{viewingItem.title}</h3>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 font-mono text-zinc-300">
                    MPN: {viewingItem.mpn || 'N/A'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-red-600/10 border border-red-600/30 font-semibold text-red-400">
                    {viewingItem.manufacturer || 'Sem marca'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  {viewingItem.departmentName} › {viewingItem.categoryName}
                </p>
                <div className="flex flex-wrap items-center gap-3 font-mono text-xs pt-1">
                  {viewingItem.price ? (
                    <span className="font-bold text-emerald-400">
                      R$ {Math.round(Number(viewingItem.price)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  ) : null}
                  {viewingItem.priceUsd ? (
                    <span className="text-zinc-400">
                      US$ {Math.round(Number(viewingItem.priceUsd)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  ) : null}
                  {viewingItem.datasheetUrl && (
                    <a
                      href={viewingItem.datasheetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-red-400 hover:underline font-sans font-semibold"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Abrir Datasheet
                    </a>
                  )}
                </div>
              </div>
            </div>

            {viewingItem.description && (
              <div className="space-y-1.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Descrição
                </h4>
                <p className="text-xs text-zinc-300 leading-relaxed bg-zinc-900/40 border border-zinc-800 rounded-xl p-3">
                  {viewingItem.description}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Especificações Técnicas ({Object.keys(viewingItem.specs || {}).length})
              </h4>
              {Object.keys(viewingItem.specs || {}).length === 0 ? (
                <p className="text-xs text-zinc-500 italic">
                  Nenhuma especificação técnica registrada para este item.
                </p>
              ) : (
                <div className="rounded-xl border border-zinc-800 overflow-hidden divide-y divide-zinc-800/80">
                  {Object.entries(viewingItem.specs).map(([k, v]) => (
                    <div
                      key={k}
                      className="grid grid-cols-12 gap-2 px-3 py-2 bg-zinc-950/70 text-xs"
                    >
                      <span className="col-span-5 font-medium text-zinc-400 truncate">{k}</span>
                      <span className="col-span-7 font-mono text-zinc-100 break-words">
                        {String(v)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SideDrawer>

      <ImageFullscreenModal
        open={Boolean(fullscreenImg)}
        src={fullscreenImg?.src || ''}
        alt={fullscreenImg?.alt}
        onClose={() => setFullscreenImg(null)}
      />
    </AdminShell>
  );
}

export default function CatalogoImportacaoPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="Importação de Produtos">
          <div className="flex min-h-[50vh] items-center justify-center gap-2 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#9b111e]" />
            <span>Carregando central de importação...</span>
          </div>
        </AdminShell>
      }
    >
      <CatalogoImportacaoContent />
    </Suspense>
  );
}
