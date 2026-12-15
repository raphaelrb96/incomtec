'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AdminShell } from '@/components/AdminShell';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { PlanJobCard } from '@/components/catalog/lotes/PlanJobCard';
import {
  CreatePlanDrawer,
  type PlanCatOption,
  type PlanDeptOption,
} from '@/components/catalog/lotes/CreatePlanDrawer';
import { StrategicQueueDrawer } from '@/components/catalog/lotes/StrategicQueueDrawer';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  FolderTree,
  Layers,
  Loader2,
  Package,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { categoriesRepo } from '@/lib/firestore/repository';
import {
  deleteCategoryPlan,
  FALLBACK_GEMINI_MODELS,
  loadBatchAiModels,
  loadCatalogBrands,
  normalizePlanDoc,
  type BrandCatalogOption,
  type PlanModelOption,
} from '@/lib/catalog/categoryPlansService';
import { computeBatchBreakdown, type AiCategoryPlan } from '@/types/ai/categoryPlan';

type PlanFilterStatus = 'all' | 'active' | 'completed' | 'errors';

function LotesHubContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const legacyPlanParam = searchParams.get('plan');

  const [plans, setPlans] = useState<AiCategoryPlan[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [departments, setDepartments] = useState<PlanDeptOption[]>([]);
  const [categories, setCategories] = useState<PlanCatOption[]>([]);
  const [catalogBrands, setCatalogBrands] = useState<BrandCatalogOption[]>([]);
  const [modelOptions, setModelOptions] = useState<PlanModelOption[]>(FALLBACK_GEMINI_MODELS);
  const [defaultModel, setDefaultModel] = useState('gemini-3.5-flash-lite');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PlanFilterStatus>('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [strategicQueueOpen, setStrategicQueueOpen] = useState(false);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [skuStatsByPlanId, setSkuStatsByPlanId] = useState<
    Record<string, { analyzed: number; pending: number }>
  >({});

  // Redireciona links legados ?plan=<id> direto para /catalogo/importacao/lotes/<id>
  useEffect(() => {
    if (legacyPlanParam) {
      router.replace(`/catalogo/importacao/lotes/${encodeURIComponent(legacyPlanParam)}`);
    }
  }, [legacyPlanParam, router]);

  useEffect(() => {
    const colName = COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans';
    const unsubPlans = onSnapshot(
      collection(db, colName),
      (snap) => {
        const list = snap.docs.map((d) =>
          normalizePlanDoc(d.id, d.data() as Record<string, unknown>)
        );
        list.sort((a, b) => (b.updatedAtIso || '').localeCompare(a.updatedAtIso || ''));
        setPlans(list);
        setLoadingPlans(false);
      },
      () => {
        setLoadingPlans(false);
      }
    );

    categoriesRepo
      .list()
      .then((rows) => {
        const depts: PlanDeptOption[] = [];
        const cats: PlanCatOption[] = [];
        for (const r of rows) {
          const item = r as unknown as Record<string, unknown>;
          const id = String(item.id || '');
          const name = String(item.name || '');
          if (!id || !name) continue;

          if (item.nodeType === 'department') {
            depts.push({ id, name });
          } else if (item.nodeType === 'category') {
            cats.push({
              id,
              name,
              departmentId: String(item.departmentId || ''),
            });
          }
        }
        depts.sort((a, b) => a.name.localeCompare(b.name));
        cats.sort((a, b) => a.name.localeCompare(b.name));
        setDepartments(depts);
        setCategories(cats);
      })
      .catch(() => undefined);

    loadCatalogBrands()
      .then(setCatalogBrands)
      .catch(() => undefined);

    loadBatchAiModels()
      .then(({ models, defaultModel: def }) => {
        setModelOptions(models);
        setDefaultModel(def);
      })
      .catch(() => undefined);

    const unsubPipeline = onSnapshot(collection(db, 'import_pipeline'), (snap) => {
      const stats: Record<string, { analyzed: number; pending: number }> = {};
      snap.docs.forEach((d) => {
        const data = d.data() as {
          planId?: string;
          isAnalyzed?: boolean;
          status?: string;
          pipelineStage?: string;
        };
        const pid = String(data.planId || '').trim();
        if (!pid) return;
        if (!stats[pid]) stats[pid] = { analyzed: 0, pending: 0 };
        const isAnalyzed = Boolean(
          data.isAnalyzed ||
            data.status === 'published' ||
            data.status === 'quote_only' ||
            data.pipelineStage === 'published'
        );
        if (isAnalyzed) stats[pid].analyzed += 1;
        else stats[pid].pending += 1;
      });
      setSkuStatsByPlanId(stats);
    });

    return () => {
      unsubPlans();
      unsubPipeline();
    };
  }, []);

  const globalMetrics = useMemo(() => {
    let totalBatches = 0;
    let completedBatches = 0;
    let plannedSkus = 0;
    let generatedSkus = 0;
    let plansCompleted = 0;
    let plansWithErrors = 0;

    for (const p of plans) {
      totalBatches += p.totalBatches || 0;
      completedBatches += p.completedBatches || 0;
      plannedSkus += p.plannedProductsCount || 0;
      generatedSkus += p.totalGeneratedProducts || 0;
      const breakdown = computeBatchBreakdown(p.subcategories || [], p.brands);
      if (breakdown.errorBatches > 0) plansWithErrors += 1;
      if (p.totalBatches > 0 && p.completedBatches >= p.totalBatches) {
        plansCompleted += 1;
      }
    }

    return {
      totalPlans: plans.length,
      plansCompleted,
      plansWithErrors,
      totalBatches,
      completedBatches,
      plannedSkus,
      generatedSkus,
    };
  }, [plans]);

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return plans.filter((p) => {
      if (deptFilter !== 'all' && p.departmentId !== deptFilter) {
        return false;
      }

      if (statusFilter !== 'all') {
        const isDone = p.totalBatches > 0 && p.completedBatches >= p.totalBatches;
        const breakdown = computeBatchBreakdown(p.subcategories || [], p.brands);
        if (statusFilter === 'completed' && !isDone) return false;
        if (statusFilter === 'active' && isDone) return false;
        if (statusFilter === 'errors' && breakdown.errorBatches === 0) return false;
      }

      if (!q) return true;
      const brandsMatch = (p.brandNames || []).some((b) => b.toLowerCase().includes(q));
      return (
        p.categoryName.toLowerCase().includes(q) ||
        p.departmentName.toLowerCase().includes(q) ||
        (p.marketNotes || '').toLowerCase().includes(q) ||
        brandsMatch
      );
    });
  }, [plans, searchQuery, statusFilter, deptFilter]);

  const handleDeletePlan = async (plan: AiCategoryPlan) => {
    const confirmed = window.confirm(
      `Excluir o planejamento em lote de "${plan.categoryName}"? Os produtos já enviados para a esteira de importação não serão apagados.`
    );
    if (!confirmed) return;

    setDeletingPlanId(plan.id);
    try {
      await deleteCategoryPlan(plan.id);
      toast.success(`Planejamento "${plan.categoryName}" removido.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Falha ao excluir planejamento');
    } finally {
      setDeletingPlanId(null);
    }
  };

  if (legacyPlanParam) {
    return (
      <AdminShell title="Trabalhos em Lote">
        <div className="flex min-h-[45vh] items-center justify-center gap-2 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-[#9b111e]" />
          <span>Abrindo detalhes do trabalho em lote...</span>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell title="Trabalhos de Catalogação em Lote">
      <div className="mx-auto max-w-[1440px] space-y-5 p-4 md:p-6">
        {/* Trilha de Rota (Breadcrumb limpo, separado dos botões de ação) */}
        <nav
          aria-label="Navegação estrutural"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-800/80 bg-zinc-950 px-3.5 py-2 text-xs text-zinc-400"
        >
          <Link href="/catalogo/importacao" className="font-medium transition hover:text-white">
            Importação de Produtos
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
          <span className="font-bold text-white">Trabalhos em Lote</span>
        </nav>

        {/* Header Principal do Hub */}
        <div className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-600/30 bg-[#9b111e]/10 text-[#9b111e]">
              <FolderTree className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-white md:text-xl">
                Central de Trabalhos em Lote
              </h2>
              <p className="text-xs text-zinc-400">
                Gerencie trabalhos organizados por <strong>Marca → Subcategoria → Subcoleção → Lotes</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/catalogo/importacao?view=produtos"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-white"
            >
              <Package className="h-3.5 w-3.5" />
              <span>Produtos</span>
            </Link>
            <Link
              href="/catalogo/importacao?view=busca"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Novo Planejamento</span>
            </Link>
            <button
              type="button"
              onClick={() => setStrategicQueueOpen(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#9b111e] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#7d0d18]"
              title="Abrir fila automática de Best Sellers por categoria"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Filas Automáticas</span>
            </button>
          </div>
        </div>

        {/* KPIs Globais Compactos */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Trabalhos Criados
            </p>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-white tabular-nums">
                {globalMetrics.totalPlans}
              </span>
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {globalMetrics.plansCompleted} concluídos
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Progresso de Lotes
            </p>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-white tabular-nums">
                {globalMetrics.completedBatches}
                <span className="text-sm font-semibold text-zinc-500">
                  /{globalMetrics.totalBatches}
                </span>
              </span>
              <span className="text-[11px] text-zinc-400">
                {globalMetrics.totalBatches > 0
                  ? Math.round((globalMetrics.completedBatches / globalMetrics.totalBatches) * 100)
                  : 0}
                % executado
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              SKUs na Esteira
            </p>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-white tabular-nums">
                {globalMetrics.generatedSkus}
              </span>
              <span className="text-[11px] text-zinc-400">
                de {globalMetrics.plannedSkus} planejados
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Status Operacional
            </p>
            <div className="mt-1 flex items-center gap-2">
              {globalMetrics.plansWithErrors > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white">
                  {globalMetrics.plansWithErrors}{' '}
                  {globalMetrics.plansWithErrors === 1
                    ? 'trabalho com alerta'
                    : 'trabalhos com alerta'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Operação saudável
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Barra de Busca e Filtros */}
        <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por categoria, departamento ou marca..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              value={deptFilter}
              onChange={setDeptFilter}
              allLabel="Todos os Departamentos"
              searchable
              searchPlaceholder="Filtrar departamento..."
              options={departments.map((d) => ({ value: d.id, label: d.name }))}
            />

            <div className="inline-flex items-center rounded-xl border border-zinc-800 bg-zinc-900 p-1 text-xs font-semibold">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'active', label: 'Em Andamento' },
                  { id: 'completed', label: 'Concluídos' },
                  { id: 'errors', label: 'Com Erros' },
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
        </div>

        {/* Grid de Cards de Trabalho */}
        {loadingPlans ? (
          <div className="flex min-h-[240px] items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#9b111e]" />
            <span>Carregando planejamentos em lote...</span>
          </div>
        ) : plans.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-950 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-red-600/30 bg-[#9b111e]/10 text-[#9b111e]">
              <Layers className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-bold text-white">
              Nenhum trabalho em lote criado ainda
            </h2>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-zinc-400">
              Crie um planejamento granular estruturado por Marcas → Subcategorias → Subcoleções →
              Lotes, replicado em código para economizar tokens.
            </p>
            <Link
              href="/catalogo/importacao?view=busca"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#9b111e] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#7d0d18]"
            >
              <Sparkles className="h-4 w-4" />
              <span>Criar Primeiro Planejamento com IA</span>
            </Link>
          </div>
        ) : filteredPlans.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-950 px-6 py-12 text-center">
            <p className="text-sm font-bold text-white">
              Nenhum trabalho encontrado com os filtros atuais
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Ajuste os filtros de departamento, status ou termo de busca.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setDeptFilter('all');
              }}
              className="cursor-pointer mt-4 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:border-red-600/40"
            >
              Limpar Filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredPlans.map((plan) => (
              <PlanJobCard
                key={plan.id}
                plan={plan}
                analyzedSkusCount={skuStatsByPlanId[plan.id]?.analyzed || 0}
                pendingSkusCount={skuStatsByPlanId[plan.id]?.pending || 0}
                deleting={deletingPlanId === plan.id}
                onDelete={handleDeletePlan}
              />
            ))}
          </div>
        )}
      </div>

      <CreatePlanDrawer
        open={createDrawerOpen}
        onClose={() => setCreateDrawerOpen(false)}
        departments={departments}
        categories={categories}
        catalogBrands={catalogBrands}
        modelOptions={modelOptions}
        defaultModel={defaultModel}
        onCreated={(planId) => {
          router.push(`/catalogo/importacao/lotes/${encodeURIComponent(planId)}`);
        }}
      />

      <StrategicQueueDrawer
        open={strategicQueueOpen}
        onClose={() => setStrategicQueueOpen(false)}
        plans={filteredPlans}
        modelOptions={modelOptions}
        defaultModel={defaultModel}
      />
    </AdminShell>
  );
}

export default function CatalogoImportacaoLotesPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="Trabalhos em Lote">
          <div className="flex min-h-[50vh] items-center justify-center gap-2 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#9b111e]" />
            <span>Carregando trabalhos em lote...</span>
          </div>
        </AdminShell>
      }
    >
      <LotesHubContent />
    </Suspense>
  );
}
