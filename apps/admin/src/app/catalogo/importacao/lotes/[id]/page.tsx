'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AdminShell } from '@/components/AdminShell';
import { useAuth } from '@/contexts/AuthContext';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { BatchExecutionCard } from '@/components/catalog/lotes/BatchExecutionCard';
import { BatchSkusDrawer } from '@/components/catalog/lotes/BatchSkusDrawer';
import { ServerQueuePanel } from '@/components/catalog/lotes/ServerQueuePanel';
import { CategoryExpansionPanel } from '@/components/catalog/lotes/CategoryExpansionPanel';
import {
  ExtendPlanDrawer,
  type ExtendScope,
} from '@/components/catalog/lotes/ExtendPlanDrawer';
import {
  QueueExecutionDrawer,
  type StartCustomQueueParams,
} from '@/components/catalog/lotes/QueueExecutionDrawer';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FolderTree,
  LayoutGrid,
  List,
  Loader2,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import {
  deleteCategoryPlan,
  executeCategoryPlanBatch,
  FALLBACK_GEMINI_MODELS,
  findNextActionableBatch,
  flattenPlanBatches,
  loadBatchAiModels,
  loadCatalogBrands,
  normalizePlanDoc,
  toggleBatchManualStatus,
  updateBatchTargetCount,
  type BatchPipelineItem,
  type BrandCatalogOption,
  type FlattenedPlanBatch,
  type PlanModelOption,
} from '@/lib/catalog/categoryPlansService';
import { computeBatchBreakdown, type AiCategoryPlan } from '@/types/ai/categoryPlan';
import { BrandAvatar } from '@/components/catalog/lotes/BrandAvatar';
import { cn } from '@/lib/utils';

type BatchFilterStatus = 'all' | 'pending' | 'done' | 'error';
type ViewMode = 'guided' | 'list';

function BatchPlanDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const planId = useMemo(
    () => decodeURIComponent(String(params?.id || '')).trim(),
    [params]
  );

  const [plan, setPlan] = useState<AiCategoryPlan | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [planSkus, setPlanSkus] = useState<BatchPipelineItem[]>([]);
  const [existingMpns, setExistingMpns] = useState<Set<string>>(new Set());
  const [catalogBrands, setCatalogBrands] = useState<BrandCatalogOption[]>([]);
  const [modelOptions, setModelOptions] = useState<PlanModelOption[]>(FALLBACK_GEMINI_MODELS);
  const [selectedModel, setSelectedModel] = useState('gemini-3.5-flash-lite');
  const [defaultModel, setDefaultModel] = useState('gemini-3.5-flash-lite');

  const [viewMode, setViewMode] = useState<ViewMode>('guided');
  const [selectedBrandId, setSelectedBrandId] = useState<string>('all');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string>('all');
  const [selectedSubcollectionId, setSelectedSubcollectionId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<BatchFilterStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notesExpanded, setNotesExpanded] = useState(false);

  const [executingBatchId, setExecutingBatchId] = useState<string | null>(null);
  const [queueActionLoading, setQueueActionLoading] = useState(false);
  const [queueModalOpen, setQueueModalOpen] = useState(false);
  const [inspectAllResults, setInspectAllResults] = useState(false);
  const [customInspectTarget, setCustomInspectTarget] = useState<{
    title: string;
    subtitle?: string;
    skus: BatchPipelineItem[];
  } | null>(null);

  const [inspectedBatchId, setInspectedBatchId] = useState<string | null>(null);
  const [extendModal, setExtendModal] = useState<{
    open: boolean;
    scope: ExtendScope;
    brandId?: string;
    subcategoryId?: string;
  }>({ open: false, scope: 'brands' });
  const [deletingPlan, setDeletingPlan] = useState(false);

  // Carrega plano em tempo real
  useEffect(() => {
    if (!planId) {
      setLoadingPlan(false);
      setNotFound(true);
      return;
    }

    const colName = COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans';
    const unsub = onSnapshot(
      doc(db, colName, planId),
      (snap) => {
        if (!snap.exists()) {
          setPlan(null);
          setNotFound(true);
        } else {
          setPlan(normalizePlanDoc(snap.id, snap.data() as Record<string, unknown>));
          setNotFound(false);
        }
        setLoadingPlan(false);
      },
      () => {
        setLoadingPlan(false);
      }
    );

    return () => unsub();
  }, [planId]);

  // Carrega SKUs gerados para este plano
  useEffect(() => {
    if (!planId) return;
    const q = query(collection(db, 'import_pipeline'), where('planId', '==', planId));
    const unsub = onSnapshot(q, (snap) => {
      const items: BatchPipelineItem[] = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          title: String(raw.title || ''),
          mpn: String(raw.mpn || ''),
          manufacturer: String(raw.manufacturer || ''),
          description: String(raw.description || ''),
          price: typeof raw.price === 'number' ? raw.price : Number(raw.price) || 0,
          costPrice: typeof raw.costPrice === 'number' ? raw.costPrice : Number(raw.costPrice) || 0,
          costPriceUsd:
            typeof raw.costPriceUsd === 'number'
              ? raw.costPriceUsd
              : Number(raw.costPriceUsd || raw.priceUsd) || 0,
          priceUsd: typeof raw.priceUsd === 'number' ? raw.priceUsd : Number(raw.priceUsd) || 0,
          currency: String(raw.currency || 'BRL'),
          imageUrl: String(raw.imageUrl || ''),
          datasheetUrl: String(raw.datasheetUrl || ''),
          source: String(raw.source || 'gemini'),
          pipelineStage: raw.pipelineStage as BatchPipelineItem['pipelineStage'],
          isAnalyzed: Boolean(raw.isAnalyzed),
          status: raw.status as BatchPipelineItem['status'],
          departmentId: String(raw.departmentId || ''),
          departmentName: String(raw.departmentName || ''),
          categoryId: String(raw.categoryId || ''),
          categoryName: String(raw.categoryName || ''),
          specs:
            raw.specs && typeof raw.specs === 'object'
              ? (raw.specs as Record<string, string>)
              : {},
          planId: String(raw.planId || ''),
          planBrand: String(raw.planBrand || ''),
          planSubcategory: String(raw.planSubcategory || ''),
          planSubcollection: String(raw.planSubcollection || ''),
          planBatchId: String(raw.planBatchId || ''),
          planBatchTitle: String(raw.planBatchTitle || ''),
          createdAtMs: Number(raw.createdAtMs) || 0,
          updatedAtMs: Number(raw.updatedAtMs) || 0,
        };
      });
      items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      setPlanSkus(items);
    });

    return () => unsub();
  }, [planId]);

  // Deduplicação global + catálogo de marcas + modelos IA
  useEffect(() => {
    const productMpns = new Set<string>();
    const pipelineMpns = new Set<string>();

    const syncSets = () => {
      const merged = new Set<string>();
      productMpns.forEach((m) => merged.add(m));
      pipelineMpns.forEach((m) => merged.add(m));
      setExistingMpns(merged);
    };

    const unsubProducts = onSnapshot(collection(db, 'products'), (snap) => {
      productMpns.clear();
      snap.forEach((d) => {
        const mpn = String(d.data().mpn || d.data().sku || '').trim().toLowerCase();
        if (mpn) productMpns.add(mpn);
      });
      syncSets();
    });

    const unsubPipeline = onSnapshot(collection(db, 'import_pipeline'), (snap) => {
      pipelineMpns.clear();
      snap.forEach((d) => {
        const mpn = String(d.data().mpn || '').trim().toLowerCase();
        if (mpn) pipelineMpns.add(mpn);
      });
      syncSets();
    });

    loadCatalogBrands()
      .then(setCatalogBrands)
      .catch(() => undefined);

    loadBatchAiModels()
      .then(({ models, defaultModel: def }) => {
        setModelOptions(models);
        setSelectedModel(def);
        setDefaultModel(def);
      })
      .catch(() => undefined);

    return () => {
      unsubProducts();
      unsubPipeline();
    };
  }, []);

  const skusByBatchId = useMemo(() => {
    const map = new Map<string, BatchPipelineItem[]>();
    for (const item of planSkus) {
      const bId = item.planBatchId || '';
      if (!bId) continue;
      const list = map.get(bId) || [];
      list.push(item);
      map.set(bId, list);
    }
    return map;
  }, [planSkus]);

  const flattenedBatches = useMemo(
    () => (plan ? flattenPlanBatches(plan) : []),
    [plan]
  );

  const hasBrandTree = Boolean(plan?.brands && plan.brands.length > 0);
  const planBrands = useMemo(() => plan?.brands || [], [plan]);

  const breakdown = useMemo(
    () =>
      plan
        ? computeBatchBreakdown(plan.subcategories || [], plan.brands)
        : {
          totalBatches: 0,
          pendingBatches: 0,
          generatingBatches: 0,
          generatedBatches: 0,
          completedBatches: 0,
          errorBatches: 0,
        },
    [plan]
  );

  const nextActionable = useMemo(
    () => (plan ? findNextActionableBatch(plan) : null),
    [plan]
  );

  const actionableQueueCount = breakdown.pendingBatches + breakdown.errorBatches;
  const pendingReviewInPlan = useMemo(
    () => planSkus.filter((s) => !s.isAnalyzed).length,
    [planSkus]
  );

  const filteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return flattenedBatches.filter((item) => {
      if (selectedBrandId !== 'all' && item.brandId !== selectedBrandId) {
        return false;
      }

      if (
        viewMode === 'guided' &&
        selectedSubcategoryId !== 'all' &&
        item.subcategoryId !== selectedSubcategoryId
      ) {
        return false;
      }

      if (
        viewMode === 'guided' &&
        selectedSubcollectionId !== 'all' &&
        item.subcollectionId !== selectedSubcollectionId
      ) {
        return false;
      }

      const st = item.batch.status;
      if (statusFilter === 'pending' && st !== 'pending' && st !== 'generating') {
        return false;
      }
      if (statusFilter === 'done' && st !== 'generated' && st !== 'completed') {
        return false;
      }
      if (statusFilter === 'error' && st !== 'error') {
        return false;
      }

      if (!q) return true;
      return (
        item.batch.title.toLowerCase().includes(q) ||
        (item.batch.description || '').toLowerCase().includes(q) ||
        (item.brandName || '').toLowerCase().includes(q) ||
        item.subcategoryName.toLowerCase().includes(q) ||
        item.subcollectionName.toLowerCase().includes(q) ||
        (item.batch.keywords || []).some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [
    flattenedBatches,
    viewMode,
    selectedBrandId,
    selectedSubcategoryId,
    selectedSubcollectionId,
    statusFilter,
    searchQuery,
  ]);

  const inspectedBatchContext = useMemo(
    () => flattenedBatches.find((b) => b.batch.batchId === inspectedBatchId) || null,
    [flattenedBatches, inspectedBatchId]
  );

  const inspectedSkus = useMemo(
    () => (inspectedBatchId ? skusByBatchId.get(inspectedBatchId) || [] : []),
    [skusByBatchId, inspectedBatchId]
  );

  const selectBrandFilter = (brandId: string) => {
    setSelectedBrandId(brandId);
    setSelectedSubcategoryId('all');
    setSelectedSubcollectionId('all');
  };

  const openExtendDrawer = (
    scope: ExtendScope,
    brandId?: string,
    subcategoryId?: string
  ) => {
    setExtendModal({
      open: true,
      scope,
      brandId: brandId || (selectedBrandId !== 'all' ? selectedBrandId : undefined),
      subcategoryId:
        subcategoryId || (selectedSubcategoryId !== 'all' ? selectedSubcategoryId : undefined),
    });
  };

  const isQueueRunning = plan?.queueState === 'running';
  const showServerQueuePanel =
    plan?.queueState === 'running' ||
    plan?.queueState === 'paused' ||
    Boolean(plan?.queueLastError);

  const currentGeneratingBatch = useMemo(() => {
    if (!plan) return null;
    if (plan.queueCurrentBatchId) {
      const byId = flattenedBatches.find((b) => b.batch.batchId === plan.queueCurrentBatchId);
      if (byId) return byId;
    }
    return flattenedBatches.find((b) => b.batch.status === 'generating') || null;
  }, [plan, flattenedBatches]);

  const upcomingQueueBatches = useMemo(() => {
    const useServerScope = isQueueRunning || plan?.queueState === 'paused';
    const scopeBrand = useServerScope ? plan?.queueBrandId || 'all' : selectedBrandId;
    const scopeSub = useServerScope
      ? plan?.queueSubcategoryId || 'all'
      : selectedSubcategoryId;

    return flattenedBatches.filter(
      (b) =>
        (scopeBrand === 'all' || b.brandId === scopeBrand) &&
        (scopeSub === 'all' || b.subcategoryId === scopeSub) &&
        b.batch.status === 'pending'
    );
  }, [
    flattenedBatches,
    isQueueRunning,
    plan?.queueState,
    plan?.queueBrandId,
    plan?.queueSubcategoryId,
    selectedBrandId,
    selectedSubcategoryId,
  ]);

  const queuePositionByBatchId = useMemo(() => {
    const map = new Map<string, number>();
    upcomingQueueBatches.forEach((b, idx) => {
      map.set(b.batch.batchId, idx + 1);
    });
    return map;
  }, [upcomingQueueBatches]);

  const handleGenerateSingle = async (item: FlattenedPlanBatch) => {
    if (!plan || executingBatchId || isQueueRunning || queueActionLoading) return;

    setExecutingBatchId(item.batch.batchId);
    try {
      const mpnCopy = new Set(existingMpns);
      const res = await executeCategoryPlanBatch({
        plan,
        brandName: item.brandName,
        subcategoryName: item.subcategoryName,
        subcollectionName: item.subcollectionName,
        batch: item.batch,
        model: selectedModel,
        existingMpns: mpnCopy,
      });

      if (res.ok) {
        if (res.createdMpns.length > 0) {
          setExistingMpns((prev) => {
            const next = new Set(prev);
            res.createdMpns.forEach((m) => next.add(m));
            return next;
          });
        }
        const skippedMsg =
          res.skippedCount > 0 ? ` (${res.skippedCount} duplicados ignorados)` : '';
        toast.success(
          `Lote "${item.batch.title}": ${res.createdCount} SKUs salvos como rascunho pendente${skippedMsg}.`
        );
      } else {
        toast.error(res.errorMessage || 'Falha ao gerar SKUs do lote.');
      }
    } finally {
      setExecutingBatchId(null);
    }
  };

  const handleRunPendingQueue = async (custom?: StartCustomQueueParams) => {
    if (!plan || executingBatchId || isQueueRunning || queueActionLoading) return;
    if (!firebaseUser) {
      toast.error('Sessão expirada. Faça login novamente para iniciar a fila no servidor.');
      return;
    }

    const scope = custom?.scope || (plan.queueScope || (selectedBrandId !== 'all' ? 'brand' : 'all'));
    const targetBrandId = custom?.brandId || (scope === 'brand' ? selectedBrandId : 'all');
    const targetSubcategoryId =
      custom?.subcategoryId || (scope === 'subcategory' ? selectedSubcategoryId : 'all');

    const queue = flattenedBatches.filter(
      (b) =>
        (targetBrandId === 'all' || b.brandId === targetBrandId) &&
        (targetSubcategoryId === 'all' || b.subcategoryId === targetSubcategoryId) &&
        (b.batch.status === 'pending' || b.batch.status === 'error')
    );
    if (queue.length === 0) {
      toast.info('Todos os lotes selecionados já foram processados!');
      return;
    }

    setQueueActionLoading(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await fetch('/api/catalogo/ai-plan-queue-start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          planId: plan.id,
          action: 'start',
          scope,
          brandId: targetBrandId,
          subcategoryId: targetSubcategoryId,
          model: selectedModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao iniciar fila no servidor.');
      }

      toast.success(
        `Fila iniciada no servidor (${data.totalCount ?? queue.length} lotes)! Você pode fechar esta aba ou bloquear o celular.`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao iniciar fila no servidor');
    } finally {
      setQueueActionLoading(false);
    }
  };

  const handleRequestPauseQueue = async () => {
    if (!plan || !firebaseUser || queueActionLoading) return;
    setQueueActionLoading(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await fetch('/api/catalogo/ai-plan-queue-start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          planId: plan.id,
          action: 'pause',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Não foi possível pausar a fila.');
      }
      toast.info('Pausa solicitada ao servidor. O lote atual será finalizado com segurança.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao pausar fila');
    } finally {
      setQueueActionLoading(false);
    }
  };

  const handleToggleBatchComplete = async (item: FlattenedPlanBatch) => {
    if (!plan) return;
    try {
      const { nextStatus } = await toggleBatchManualStatus(plan, item.batch);
      toast.success(
        nextStatus === 'completed'
          ? `Lote "${item.batch.title}" marcado como concluído.`
          : `Lote "${item.batch.title}" reaberto.`
      );
    } catch {
      toast.error('Erro ao atualizar status do lote.');
    }
  };

  const handleChangeTargetCount = async (batchId: string, nextCount: number) => {
    if (!plan) return;
    try {
      await updateBatchTargetCount(plan, batchId, nextCount);
    } catch {
      toast.error('Não foi possível ajustar a quantidade alvo do lote.');
    }
  };

  const handleToggleSkuAnalyzed = async (sku: BatchPipelineItem) => {
    const nextAnalyzed = !sku.isAnalyzed;
    await updateDoc(doc(db, 'import_pipeline', sku.id), {
      isAnalyzed: nextAnalyzed,
      pipelineStage: nextAnalyzed ? 'review' : 'captured',
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
    toast.success(
      nextAnalyzed ? 'SKU marcado como analisado.' : 'SKU retornado para pendente.'
    );
  };

  const handleDeleteSku = async (sku: BatchPipelineItem) => {
    await deleteDoc(doc(db, 'import_pipeline', sku.id));
    toast.success(`Rascunho "${sku.mpn}" removido da esteira.`);
  };

  const handleBulkToggleSkusAnalyzed = async (
    items: BatchPipelineItem[],
    analyzed: boolean
  ) => {
    const batch = writeBatch(db);
    const now = Date.now();
    for (const item of items) {
      batch.update(doc(db, 'import_pipeline', item.id), {
        isAnalyzed: analyzed,
        pipelineStage: analyzed ? 'review' : 'captured',
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    toast.success(
      analyzed
        ? `${items.length} SKU(s) marcado(s) como analisado(s).`
        : `${items.length} SKU(s) retornado(s) para pendente.`
    );
  };

  const handleBulkDeleteSkus = async (items: BatchPipelineItem[]) => {
    const batch = writeBatch(db);
    for (const item of items) {
      batch.delete(doc(db, 'import_pipeline', item.id));
    }
    await batch.commit();
    toast.success(`${items.length} rascunho(s) removido(s) da esteira.`);
  };

  const handleDeleteCurrentPlan = async () => {
    if (!plan) return;
    const confirmed = window.confirm(
      `Excluir o planejamento em lote de "${plan.categoryName}"? Os produtos já gerados na esteira não serão removidos.`
    );
    if (!confirmed) return;

    setDeletingPlan(true);
    try {
      await deleteCategoryPlan(plan.id);
      toast.success('Planejamento excluído.');
      router.push('/catalogo/importacao/lotes');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao excluir plano');
      setDeletingPlan(false);
    }
  };

  if (loadingPlan) {
    return (
      <AdminShell title="Trabalho em Lote">
        <div className="flex min-h-[55vh] items-center justify-center gap-2 text-sm text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin text-[#9b111e]" />
          <span>Carregando workspace do planejamento em lote...</span>
        </div>
      </AdminShell>
    );
  }

  if (notFound || !plan) {
    return (
      <AdminShell
        title="Trabalho não encontrado"
        actions={
          <Link
            href="/catalogo/importacao/lotes"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar para Lotes</span>
          </Link>
        }
      >
        <div className="mx-auto max-w-xl p-6">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-8 text-center">
            <FolderTree className="mx-auto h-10 w-10 text-zinc-600" />
            <h1 className="mt-4 text-lg font-bold text-white">Trabalho em lote não encontrado</h1>
            <p className="mt-1 text-xs text-zinc-400">
              Este planejamento pode ter sido removido ou o identificador na URL está incorreto.
            </p>
            <Link
              href="/catalogo/importacao/lotes"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#9b111e] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#7d0d18]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Voltar aos Trabalhos em Lote</span>
            </Link>
          </div>
        </div>
      </AdminShell>
    );
  }

  const totalBatches = plan.totalBatches || breakdown.totalBatches;
  const completedBatches = plan.completedBatches || 0;
  const pct =
    totalBatches > 0 ? Math.min(100, Math.round((completedBatches / totalBatches) * 100)) : 0;
  const isAllDone = totalBatches > 0 && completedBatches >= totalBatches;

  return (
    <AdminShell title={`Lote: ${plan.categoryName}`}>
      <div className="mx-auto max-w-[1480px] space-y-5 p-4 md:p-6">
        {/* TRILHA DE ROTA (BREADCRUMB LIMPO, SEM BOTÕES NO MEIO DO CAMINHO) */}
        <nav
          aria-label="Navegação estrutural"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-800/80 bg-zinc-950 px-3.5 py-2 text-xs text-zinc-400"
        >
          <Link href="/catalogo/importacao" className="font-medium transition hover:text-white">
            Importação de Produtos
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
          <Link
            href="/catalogo/importacao/lotes"
            className="font-medium transition hover:text-white"
          >
            Trabalhos em Lote
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
          <span className="truncate font-bold text-white">{plan.categoryName}</span>
        </nav>

        {/* ZONA A: CARD INICIAL EVOLUÍDO (RESUMO EXECUTIVO + MARCAS + EXTENSÃO + COMANDOS) */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 md:p-6 space-y-5">
          {/* Topo: Identificação + Comandos de Execução */}
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-red-600/30 bg-[#9b111e]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-900 dark:text-red-200">
                  {plan.departmentName}
                </span>
                <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                  {hasBrandTree ? 'Estrutura em 4 Níveis (Marcas Pai)' : 'Estrutura Clássica (3 Níveis)'}
                </span>
                {isAllDone && (
                  <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                    100% Concluído
                  </span>
                )}
              </div>

              <h1 className="text-xl font-extrabold tracking-tight text-white md:text-2xl">
                {plan.categoryName}
              </h1>
            </div>

            {/* Direita: Ver Resultados + Central de Fila & Execução */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setInspectAllResults(true)}
                className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/90 px-4 py-2.5 text-xs font-bold text-zinc-200 transition shadow-sm hover:border-zinc-500 hover:bg-zinc-800 hover:text-white"
                title="Ver os produtos gerados por este trabalho na esteira"
              >
                <Package className="h-4 w-4 text-zinc-400" />
                <span>Ver Resultados ({planSkus.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setQueueModalOpen(true)}
                className={cn(
                  'cursor-pointer inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition shadow-sm',
                  isQueueRunning
                    ? 'bg-[#9b111e] ring-2 ring-[#9b111e]/35 hover:bg-[#7d0d18]'
                    : 'bg-[#9b111e] hover:bg-[#7d0d18]'
                )}
              >
                {isQueueRunning ? (
                  <span className="h-2 w-2 animate-ping rounded-full bg-white" />
                ) : (
                  <SlidersHorizontal className="h-4 w-4" />
                )}
                <span>
                  {isQueueRunning
                    ? 'Fila Ativa · Gerenciar'
                    : `Execução & Fila${actionableQueueCount > 0 ? ` (${actionableQueueCount})` : ''}`}
                </span>
              </button>
            </div>
          </div>

          {/* Métricas dos 4 Níveis + Barra de Progresso */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 lg:grid-cols-12 lg:items-center">
            <div className="space-y-2 lg:col-span-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-200">
                  Progresso Geral ({completedBatches} de {totalBatches} lotes)
                </span>
                <span className="font-extrabold text-white tabular-nums">{pct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full border border-zinc-800 bg-zinc-950">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    isAllDone ? 'bg-emerald-500' : 'bg-[#9b111e]'
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>
                  <strong className="text-white tabular-nums">{planSkus.length}</strong> /{' '}
                  {plan.plannedProductsCount} SKUs na esteira
                </span>
                <span>
                  Pendentes p/ análise:{' '}
                  <strong className="text-amber-700 dark:text-amber-300 tabular-nums">
                    {pendingReviewInPlan}
                  </strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:col-span-7">
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  1. Marcas Pai
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-white tabular-nums">
                  {planBrands.length}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  2. Subcategorias
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-white tabular-nums">
                  {plan.totalSubcategories}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  3. Subcoleções
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-white tabular-nums">
                  {plan.totalSubcollections}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Potencial Mercado
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-white tabular-nums">
                  ~{plan.estimatedTotalProducts}
                </p>
              </div>
            </div>
          </div>

          {/* Lista Separada e Interativa de Marcas + Ação de Extensão (Ocultado) */}
          {false && (
            <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/40 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-[#9b111e]" />
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                      Marcas Pai do Planejamento ({planBrands.length})
                    </h2>
                    <p className="text-[11px] text-zinc-400">
                      Cada marca agrupa toda a árvore de subcategorias e subcoleções. Clique para
                      filtrar ou estenda o plano abaixo.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isQueueRunning}
                    onClick={() => openExtendDrawer('brands')}
                    className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-[#9b111e] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#7d0d18] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>+ Marca</span>
                  </button>
                  <button
                    type="button"
                    disabled={isQueueRunning}
                    onClick={() => openExtendDrawer('subcategories')}
                    className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-white disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>+ Subcategoria</span>
                  </button>
                  <button
                    type="button"
                    disabled={isQueueRunning}
                    onClick={() => openExtendDrawer('subcollections')}
                    className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-white disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>+ Subcoleção</span>
                  </button>
                </div>
              </div>

              {planBrands.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectBrandFilter('all')}
                    className={cn(
                      'cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition',
                      selectedBrandId === 'all'
                        ? 'border-[#9b111e] bg-[#9b111e] text-white'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
                    )}
                  >
                    Todas ({planBrands.length})
                  </button>

                  {planBrands.map((brand) => {
                    const brBatches = brand.subcategories.flatMap((s) =>
                      s.subcollections.flatMap((c) => c.batches)
                    );
                    const brDone = brBatches.filter(
                      (b) => b.status === 'generated' || b.status === 'completed'
                    ).length;
                    const active = selectedBrandId === brand.brandId;

                    return (
                      <button
                        key={brand.brandId}
                        type="button"
                        onClick={() => selectBrandFilter(active ? 'all' : brand.brandId)}
                        className={cn(
                          'cursor-pointer inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition',
                          active
                            ? 'border-[#9b111e] bg-[#9b111e] text-white'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-200 hover:border-red-600/40'
                        )}
                      >
                        <span>
                          <BrandAvatar src={brand.logoUrl} name={brand.name} sizeClass="h-4 w-4" />
                        </span>
                        <span>{brand.name}</span>
                        <span
                          className={cn(
                            'rounded-md px-1.5 py-0.5 font-mono text-[10px]',
                            active
                              ? 'bg-white/20 text-white'
                              : brDone === brBatches.length && brBatches.length > 0
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-zinc-900 text-zinc-400'
                          )}
                        >
                          {brDone}/{brBatches.length}
                        </span>
                        {active && <X className="h-3 w-3 opacity-85" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-red-600/35 bg-[#9b111e]/10 px-3.5 py-2.5 text-xs text-zinc-900 dark:text-red-200">
                  <span>
                    Este plano foi criado antes da estrutura por Marcas Pai. Clique ao lado para
                    adicionar marcas e replicar suas subcategorias automaticamente (0 tokens).
                  </span>
                  <button
                    type="button"
                    onClick={() => openExtendDrawer('brands')}
                    className="cursor-pointer rounded-lg bg-[#9b111e] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#7d0d18]"
                  >
                    Estruturar por Marcas Agora
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Painel Avançado da Fila no Servidor (Agora -> Próximo -> Ritmo/ETA -> Ordem) */}
          {showServerQueuePanel && (
            <ServerQueuePanel
              plan={plan}
              currentBatch={currentGeneratingBatch}
              upcomingBatches={upcomingQueueBatches}
              actionLoading={queueActionLoading}
              onPause={handleRequestPauseQueue}
              onResume={handleRunPendingQueue}
              onJumpToCurrent={
                currentGeneratingBatch
                  ? () => {
                    document
                      .getElementById(`batch-card-${currentGeneratingBatch.batch.batchId}`)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }
                  : undefined
              }
            />
          )}

          {/* Disclosure opcional de Notas de Mercado / Refinamento (Ocultado) */}
          {false && (plan?.marketNotes || plan?.refinementPrompt) && (
            <div>
              <button
                type="button"
                onClick={() => setNotesExpanded((v) => !v)}
                className="cursor-pointer inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400 transition hover:text-white"
              >
                {notesExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                <span>Notas de Mercado & Diretrizes do Plano</span>
              </button>

              {notesExpanded && (
                <div className="mt-2 grid grid-cols-1 gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 text-xs text-zinc-300 md:grid-cols-2">
                  {plan?.marketNotes && (
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Análise de Mercado da IA
                      </p>
                      <p className="leading-relaxed">{plan?.marketNotes}</p>
                    </div>
                  )}
                  {plan?.refinementPrompt && (
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Refinamento Solicitado
                      </p>
                      <p className="leading-relaxed">{plan?.refinementPrompt}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* OPÇÃO 1: PREENCHIMENTO AMPLO DA CATEGORIA (EXPANSÃO POR SUBCATEGORIA · MENOR VOLUME) */}
        <CategoryExpansionPanel
          plan={plan}
          planSkus={planSkus}
          selectedModel={selectedModel}
          modelOptions={modelOptions}
          onChangeModel={setSelectedModel}
          onInspectSkus={(target) => setCustomInspectTarget(target)}
          getAuthToken={async () => (firebaseUser ? firebaseUser.getIdToken() : null)}
          disabled={isQueueRunning || Boolean(executingBatchId)}
        />

        {/* OPÇÃO 2 / ZONA B: EXECUÇÃO DETALHADA POR LOTES (CONTROLES, FILTROS & MODO DE VISUALIZAÇÃO) */}
        <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-zinc-800 bg-zinc-900 p-1 text-xs font-semibold">
              {(
                [
                  { id: 'all', label: `Todos (${flattenedBatches.length})` },
                  { id: 'pending', label: `Pendentes (${breakdown.pendingBatches})` },
                  {
                    id: 'done',
                    label: `Concluídos (${breakdown.generatedBatches + breakdown.completedBatches})`,
                  },
                  { id: 'error', label: `Com Erro (${breakdown.errorBatches})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={
                    statusFilter === tab.id
                      ? 'cursor-pointer rounded-lg bg-[#9b111e] px-3 py-1.5 text-white transition'
                      : 'cursor-pointer rounded-lg px-3 py-1.5 text-zinc-400 transition hover:text-white'
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-[230px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar marca, subcategoria ou lote..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-8 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
              />
            </div>

            <div className="inline-flex items-center rounded-xl border border-zinc-800 bg-zinc-900 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('guided')}
                className={cn(
                  'cursor-pointer inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition',
                  viewMode === 'guided'
                    ? 'bg-[#9b111e] text-white'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Modo Guiado</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={cn(
                  'cursor-pointer inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition',
                  viewMode === 'list'
                    ? 'bg-[#9b111e] text-white'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                <List className="h-3.5 w-3.5" />
                <span>Lista Contínua</span>
              </button>
            </div>
          </div>
        </div>

        {/* ZONA C: ÁREA DE TRABALHO (MODO GUIADO 4 NÍVEIS OU LISTA CONTÍNUA) */}
        <div
          className={cn(
            viewMode === 'guided' ? 'flex flex-col gap-5 lg:flex-row lg:items-start' : 'block'
          )}
        >
          {/* Sidebar Esquerda (Somente Modo Guiado): Árvore em 4 Níveis */}
          {viewMode === 'guided' && (
            <aside className="w-full shrink-0 rounded-2xl border border-zinc-800 bg-zinc-950 p-3.5 lg:sticky lg:top-4 lg:w-72 xl:w-80">
              <div className="mb-3 flex items-center justify-between border-b border-zinc-800 pb-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                  {hasBrandTree ? 'Marcas & Subcategorias' : 'Estrutura da Categoria'}
                </h2>
                {(selectedBrandId !== 'all' ||
                  selectedSubcategoryId !== 'all' ||
                  selectedSubcollectionId !== 'all') && (
                    <button
                      type="button"
                      onClick={() => selectBrandFilter('all')}
                      className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-red-600/30 bg-[#9b111e]/10 px-2 py-1 text-[11px] font-semibold text-[#9b111e] dark:text-red-300 hover:bg-[#9b111e] hover:text-white transition"
                    >
                      <X className="h-3 w-3" />
                      <span>Fechar filtro</span>
                    </button>
                  )}
              </div>

              <div className="space-y-1.5 max-h-[65vh] overflow-y-auto pr-1">
                <button
                  type="button"
                  onClick={() => selectBrandFilter('all')}
                  className={cn(
                    'cursor-pointer flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-semibold transition',
                    selectedBrandId === 'all' && selectedSubcategoryId === 'all'
                      ? 'border-red-600/40 bg-[#9b111e]/10 text-zinc-900 dark:text-white'
                      : 'border-zinc-800/70 bg-zinc-900/40 text-zinc-400 hover:text-white'
                  )}
                >
                  <span>{hasBrandTree ? 'Todas as Marcas' : 'Todas as Subcategorias'}</span>
                  <span className="font-mono text-[10px] tabular-nums">
                    {completedBatches}/{totalBatches}
                  </span>
                </button>

                {/* ÁRVORE EM 4 NÍVEIS (MARCA → SUBCATEGORIA → SUBCOLEÇÃO) */}
                {hasBrandTree
                  ? planBrands.map((brand) => {
                    const brandBatches = brand.subcategories.flatMap((s) =>
                      s.subcollections.flatMap((c) => c.batches)
                    );
                    const brandDone = brandBatches.filter(
                      (b) => b.status === 'generated' || b.status === 'completed'
                    ).length;
                    const isBrandOpen = selectedBrandId === brand.brandId;

                    return (
                      <div key={brand.brandId} className="space-y-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              selectBrandFilter(isBrandOpen ? 'all' : brand.brandId);
                            }}
                            title={
                              isBrandOpen
                                ? `Fechar filtro da marca ${brand.name}`
                                : `Filtrar pela marca ${brand.name}`
                            }
                            className={cn(
                              'cursor-pointer flex flex-1 min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition',
                              isBrandOpen && selectedSubcategoryId === 'all'
                                ? 'border-red-600/40 bg-[#9b111e]/10 text-zinc-900 dark:text-white'
                                : isBrandOpen
                                  ? 'border-zinc-700 bg-zinc-900 text-white'
                                  : 'border-zinc-800/70 bg-zinc-900/40 text-zinc-200 hover:border-zinc-700'
                            )}
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              <ChevronRight
                                className={cn(
                                  'h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform',
                                  isBrandOpen && 'rotate-90 text-[#9b111e]'
                                )}
                              />
                              <BrandAvatar
                                src={brand.logoUrl}
                                name={brand.name}
                                sizeClass="h-4 w-4"
                              />
                              <span className="truncate">{brand.name}</span>
                            </span>
                            <span
                              className={cn(
                                'shrink-0 font-mono text-[10px] tabular-nums',
                                brandDone === brandBatches.length && brandBatches.length > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-zinc-400'
                              )}
                            >
                              {brandDone}/{brandBatches.length}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openExtendDrawer('subcategories', brand.brandId)}
                            title={`Adicionar subcategoria em ${brand.name}`}
                            className="cursor-pointer rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 transition hover:border-red-600/40 hover:text-white"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        {/* Subcategorias dentro da Marca selecionada */}
                        {isBrandOpen && (
                          <div className="ml-3 space-y-1 border-l border-zinc-800 pl-2.5 py-0.5">
                            {brand.subcategories.map((sub) => {
                              const subBatches = sub.subcollections.flatMap((c) => c.batches);
                              const subDone = subBatches.filter(
                                (b) => b.status === 'generated' || b.status === 'completed'
                              ).length;
                              const isSubSelected =
                                selectedSubcategoryId === sub.subcategoryId;

                              return (
                                <div key={sub.subcategoryId} className="space-y-1">
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedSubcategoryId(
                                          isSubSelected ? 'all' : sub.subcategoryId
                                        );
                                        setSelectedSubcollectionId('all');
                                      }}
                                      className={cn(
                                        'cursor-pointer flex flex-1 min-w-0 items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-semibold transition',
                                        isSubSelected && selectedSubcollectionId === 'all'
                                          ? 'bg-[#9b111e] text-white font-bold'
                                          : isSubSelected
                                            ? 'bg-zinc-900 text-white'
                                            : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                                      )}
                                    >
                                      <span className="truncate">{sub.name}</span>
                                      <span className="shrink-0 font-mono text-[10px] opacity-80">
                                        {subDone}/{subBatches.length}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        openExtendDrawer(
                                          'subcollections',
                                          brand.brandId,
                                          sub.subcategoryId
                                        )
                                      }
                                      title={`Adicionar subcoleção em ${sub.name}`}
                                      className="cursor-pointer rounded-md p-1 text-zinc-500 hover:bg-zinc-900 hover:text-white"
                                    >
                                      <Plus className="h-3 w-3" />
                                    </button>
                                  </div>

                                  {/* Subcoleções aninhadas */}
                                  {isSubSelected && sub.subcollections.length > 0 && (
                                    <div className="ml-2.5 space-y-0.5 border-l border-zinc-800 pl-2">
                                      {sub.subcollections.map((coll) => {
                                        const collDone = coll.batches.filter(
                                          (b) =>
                                            b.status === 'generated' || b.status === 'completed'
                                        ).length;
                                        const isCollActive =
                                          selectedSubcollectionId === coll.subcollectionId;

                                        return (
                                          <button
                                            key={coll.subcollectionId}
                                            type="button"
                                            onClick={() =>
                                              setSelectedSubcollectionId(
                                                isCollActive ? 'all' : coll.subcollectionId
                                              )
                                            }
                                            className={cn(
                                              'cursor-pointer flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-[10px] font-medium transition',
                                              isCollActive
                                                ? 'bg-red-600/20 text-zinc-900 dark:text-red-200 font-bold border border-red-600/40'
                                                : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                                            )}
                                          >
                                            <span className="truncate">{coll.name}</span>
                                            <span className="shrink-0 font-mono opacity-80">
                                              {collDone}/{coll.batches.length}
                                            </span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                  : /* MODO LEGADO (SEM MARCAS PAI) */
                  plan.subcategories.map((sub) => {
                    const subBatches = sub.subcollections.flatMap((c) => c.batches);
                    const subDone = subBatches.filter(
                      (b) => b.status === 'generated' || b.status === 'completed'
                    ).length;
                    const isSubSelected = selectedSubcategoryId === sub.subcategoryId;

                    return (
                      <div key={sub.subcategoryId} className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSubcategoryId(sub.subcategoryId);
                            setSelectedSubcollectionId('all');
                          }}
                          className={cn(
                            'cursor-pointer flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition',
                            isSubSelected && selectedSubcollectionId === 'all'
                              ? 'border-red-600/40 bg-[#9b111e]/10 text-zinc-900 dark:text-white'
                              : 'border-zinc-800/70 bg-zinc-900/40 text-zinc-300 hover:border-zinc-700'
                          )}
                        >
                          <span className="truncate">{sub.name}</span>
                          <span className="shrink-0 font-mono text-[10px] tabular-nums">
                            {subDone}/{subBatches.length}
                          </span>
                        </button>
                        {isSubSelected && sub.subcollections.length > 0 && (
                          <div className="ml-3 space-y-1 border-l border-zinc-800 pl-2.5 py-0.5">
                            {sub.subcollections.map((coll) => {
                              const collDone = coll.batches.filter(
                                (b) => b.status === 'generated' || b.status === 'completed'
                              ).length;
                              const isCollActive =
                                selectedSubcollectionId === coll.subcollectionId;

                              return (
                                <button
                                  key={coll.subcollectionId}
                                  type="button"
                                  onClick={() =>
                                    setSelectedSubcollectionId(
                                      isCollActive ? 'all' : coll.subcollectionId
                                    )
                                  }
                                  className={cn(
                                    'cursor-pointer flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium transition',
                                    isCollActive
                                      ? 'bg-[#9b111e] text-white font-bold'
                                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                                  )}
                                >
                                  <span className="truncate">{coll.name}</span>
                                  <span className="shrink-0 font-mono text-[10px] opacity-85">
                                    {collDone}/{coll.batches.length}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}              </div>
            </aside>
          )}

          {/* Coluna Direita / Grade Principal de Lotes */}
          <div className="min-w-0 flex-1 space-y-4">
            {/* Banner Próximo Lote Recomendado */}
            {nextActionable && !isQueueRunning && statusFilter === 'all' && !searchQuery && (
              <div className="flex flex-col gap-3 rounded-2xl border border-red-600/30 bg-[#9b111e]/10 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#9b111e] dark:text-red-300">
                    Próximo Lote Sugerido na Sequência
                  </p>
                  <p className="truncate text-sm font-bold text-zinc-900 dark:text-white">
                    {nextActionable.batch.title}
                  </p>
                  <p className="truncate text-[11px] text-zinc-700 dark:text-zinc-300">
                    {nextActionable.brandName ? `${nextActionable.brandName} › ` : ''}
                    {nextActionable.subcategoryName} › {nextActionable.subcollectionName} ·{' '}
                    {nextActionable.batch.targetCount} SKUs
                  </p>
                </div>

                <button
                  type="button"
                  disabled={Boolean(executingBatchId)}
                  onClick={() => handleGenerateSingle(nextActionable)}
                  className="cursor-pointer inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#9b111e] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#7d0d18] disabled:opacity-50"
                >
                  {executingBatchId === nextActionable.batch.batchId ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>Gerar Lote Agora</span>
                </button>
              </div>
            )}

            {/* Grid de Lotes */}
            {filteredBatches.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950 p-10 text-center">
                <p className="text-sm font-bold text-white">
                  Nenhum lote corresponde aos filtros selecionados
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Limpe os filtros ou adicione novas subcategorias/subcoleções através de
                  Estender Plano.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    selectBrandFilter('all');
                    setStatusFilter('all');
                    setSearchQuery('');
                  }}
                  className="cursor-pointer mt-4 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:border-red-600/40"
                >
                  Mostrar Todos os Lotes
                </button>
              </div>
            ) : (
              <div
                className={cn(
                  'grid gap-3.5',
                  viewMode === 'guided'
                    ? 'grid-cols-1 xl:grid-cols-2'
                    : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
                )}
              >
                {filteredBatches.map((item) => {
                  const batchSkus = skusByBatchId.get(item.batch.batchId) || [];
                  const pendingCount = batchSkus.filter((s) => !s.isAnalyzed).length;

                  return (
                    <BatchExecutionCard
                      key={item.batch.batchId}
                      item={item}
                      isHighlighted={nextActionable?.batch.batchId === item.batch.batchId}
                      isExecutingThis={executingBatchId === item.batch.batchId}
                      isQueueBusy={isQueueRunning}
                      queuePosition={queuePositionByBatchId.get(item.batch.batchId)}
                      pipelineSkuCount={batchSkus.length}
                      pendingReviewCount={pendingCount}
                      onGenerate={handleGenerateSingle}
                      onToggleComplete={handleToggleBatchComplete}
                      onInspectSkus={(target) => setInspectedBatchId(target.batch.batchId)}
                      onChangeTargetCount={handleChangeTargetCount}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Drawer Unificado: Inspeção de SKUs Gerados (Grid, Expansão Estratégica & Resultados Gerais) */}
      <BatchSkusDrawer
        open={Boolean(inspectedBatchId || inspectAllResults || customInspectTarget)}
        onClose={() => {
          setInspectedBatchId(null);
          setInspectAllResults(false);
          setCustomInspectTarget(null);
        }}
        plan={plan}
        batchContext={inspectedBatchContext}
        customTitle={
          inspectAllResults
            ? `Resultados Gerais · ${plan.categoryName}`
            : customInspectTarget?.title
        }
        customSubtitle={
          inspectAllResults
            ? `${planSkus.length} SKU(s) gerados na esteira`
            : customInspectTarget?.subtitle
        }
        skus={
          inspectAllResults
            ? planSkus
            : customInspectTarget
              ? customInspectTarget.skus
              : inspectedSkus
        }
        onToggleAnalyzed={handleToggleSkuAnalyzed}
        onDeleteSku={handleDeleteSku}
        onBulkToggleAnalyzed={handleBulkToggleSkusAnalyzed}
        onBulkDeleteSkus={handleBulkDeleteSkus}
        onRegenerateBatch={handleGenerateSingle}
      />

      {/* Drawer: Central de Fila & Execução Personalizada */}
      <QueueExecutionDrawer
        open={queueModalOpen}
        onClose={() => setQueueModalOpen(false)}
        plan={plan}
        flattenedBatches={flattenedBatches}
        nextActionable={nextActionable}
        pipelineCount={planSkus.length}
        selectedModel={selectedModel}
        modelOptions={modelOptions}
        onChangeModel={setSelectedModel}
        initialBrandId={selectedBrandId}
        initialSubcategoryId={selectedSubcategoryId}
        executingBatchId={executingBatchId}
        queueActionLoading={queueActionLoading}
        deletingPlan={deletingPlan}
        onRunNextBatch={handleGenerateSingle}
        onStartQueue={(params) => void handleRunPendingQueue(params)}
        onPauseQueue={() => void handleRequestPauseQueue()}
        onDeletePlan={() => void handleDeleteCurrentPlan()}
      />

      {/* Drawer: Estender Planejamento (Marcas, Subcategorias, Subcoleções) */}
      <ExtendPlanDrawer
        open={extendModal.open}
        onClose={() => setExtendModal((prev) => ({ ...prev, open: false }))}
        plan={plan}
        catalogBrands={catalogBrands}
        modelOptions={modelOptions}
        defaultModel={defaultModel}
        initialScope={extendModal.scope}
        initialBrandId={extendModal.brandId}
        initialSubcategoryId={extendModal.subcategoryId}
      />
    </AdminShell>
  );
}

export default function CatalogoImportacaoLoteDetailPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="Detalhes do Trabalho em Lote">
          <div className="flex min-h-[55vh] items-center justify-center gap-2 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#9b111e]" />
            <span>Carregando detalhes do lote...</span>
          </div>
        </AdminShell>
      }
    >
      <BatchPlanDetailContent />
    </Suspense>
  );
}
