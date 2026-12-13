'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  PauseCircle,
  Play,
  Sparkles,
  Square,
} from 'lucide-react';
import { toast } from 'sonner';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import type { BatchPipelineItem } from '@/lib/catalog/categoryPlansService';
import type { AiCategoryPlan } from '@/types/ai/categoryPlan';
import { cn } from '@/lib/utils';

interface CategoryExpansionPanelProps {
  plan: AiCategoryPlan;
  planSkus: BatchPipelineItem[];
  selectedModel: string;
  getAuthToken: () => Promise<string | null>;
  disabled?: boolean;
}

interface SubcategorySummary {
  key: string;
  name: string;
  description: string;
  subcollectionsCount: number;
  existingSkusCount: number;
}

type SubRunStatus = 'idle' | 'running' | 'done' | 'error';

export function CategoryExpansionPanel({
  plan,
  planSkus,
  selectedModel,
  getAuthToken,
  disabled = false,
}: CategoryExpansionPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const [countPerSub, setCountPerSub] = useState<number>(3);
  const [onlyEmpty, setOnlyEmpty] = useState<boolean>(true);
  const [brandFilter, setBrandFilter] = useState<string>('all');

  const [isRunningBulk, setIsRunningBulk] = useState(false);
  const [runningSubKey, setRunningSubKey] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<{
    current: number;
    total: number;
    createdTotal: number;
    currentName: string;
  } | null>(null);
  const [subStatuses, setSubStatuses] = useState<
    Record<
      string,
      {
        status: SubRunStatus;
        created?: number;
        fittedSubcollections?: string[];
        error?: string;
      }
    >
  >({});

  const stopRequestedRef = useRef(false);

  const planBrands = useMemo(() => plan.brands || [], [plan.brands]);

  // Consolida subcategorias únicas da categoria inteira (subindo o nível da árvore)
  const uniqueSubcategories = useMemo<SubcategorySummary[]>(() => {
    const map = new Map<
      string,
      { name: string; description: string; subcollections: Set<string> }
    >();

    const registerSub = (nameRaw: string, desc: string, subcolls: Array<{ name: string }>) => {
      const name = String(nameRaw || '').trim();
      if (!name) return;
      const key = name.toLowerCase();
      const entry = map.get(key) || {
        name,
        description: desc || '',
        subcollections: new Set<string>(),
      };
      for (const c of subcolls || []) {
        const cname = String(c.name || '').trim();
        if (cname) entry.subcollections.add(cname.toLowerCase());
      }
      map.set(key, entry);
    };

    for (const sub of plan.subcategories || []) {
      registerSub(sub.name, sub.description || '', sub.subcollections || []);
    }

    for (const br of planBrands) {
      for (const sub of br.subcategories || []) {
        registerSub(sub.name, sub.description || '', sub.subcollections || []);
      }
    }

    // Contagem de SKUs já presentes na esteira por subcategoria
    const skuCountBySub = new Map<string, number>();
    for (const sku of planSkus) {
      const subName = String(sku.planSubcategory || '').trim().toLowerCase();
      if (!subName) continue;
      skuCountBySub.set(subName, (skuCountBySub.get(subName) || 0) + 1);
    }

    return Array.from(map.entries()).map(([key, info]) => ({
      key,
      name: info.name,
      description: info.description,
      subcollectionsCount: info.subcollections.size,
      existingSkusCount: skuCountBySub.get(key) || 0,
    }));
  }, [plan.subcategories, planBrands, planSkus]);

  const coveredCount = useMemo(
    () => uniqueSubcategories.filter((s) => s.existingSkusCount > 0).length,
    [uniqueSubcategories]
  );
  const emptyCount = uniqueSubcategories.length - coveredCount;

  const targetSubcategories = useMemo(() => {
    if (!onlyEmpty) return uniqueSubcategories;
    return uniqueSubcategories.filter((s) => s.existingSkusCount === 0);
  }, [uniqueSubcategories, onlyEmpty]);

  const brandOptions = useMemo(() => {
    return [
      {
        value: 'all',
        label: 'Todas as marcas (Top mercado)',
        description: 'Seleciona os principais produtos líderes na subcategoria',
      },
      ...planBrands.map((b) => ({
        value: b.name,
        label: b.name,
        description: 'Focar os top produtos nesta marca',
      })),
    ];
  }, [planBrands]);

  const countOptions = useMemo(
    () => [
      { value: '2', label: 'Top 2 por subcategoria', description: 'Cobertura ultra rápida' },
      {
        value: '3',
        label: 'Top 3 por subcategoria (Padrão)',
        description: 'Equilíbrio ideal entre amplitude e custo',
      },
      { value: '5', label: 'Top 5 por subcategoria', description: 'Cobertura intermediária' },
    ],
    []
  );

  const runSingleSubcategory = async (sub: SubcategorySummary): Promise<number> => {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('Sessão expirada. Faça login novamente para executar.');
    }

    setRunningSubKey(sub.key);
    setSubStatuses((prev) => ({
      ...prev,
      [sub.key]: { status: 'running' },
    }));

    try {
      const res = await fetch('/api/catalogo/ai-category-expand', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          planId: plan.id,
          subcategoryName: sub.name,
          brandName: brandFilter === 'all' ? '' : brandFilter,
          count: countPerSub,
          model: selectedModel,
        }),
      });

      const data = (await res.json()) as {
        createdCount?: number;
        fittedSubcollections?: string[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Falha ao gerar produtos da subcategoria.');
      }

      const created = Number(data.createdCount) || 0;
      const fittedSubcollections = Array.isArray(data.fittedSubcollections)
        ? data.fittedSubcollections
        : [];
      setSubStatuses((prev) => ({
        ...prev,
        [sub.key]: { status: 'done', created, fittedSubcollections },
      }));
      return created;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro inesperado';
      setSubStatuses((prev) => ({
        ...prev,
        [sub.key]: { status: 'error', error: msg },
      }));
      throw err;
    } finally {
      setRunningSubKey(null);
    }
  };

  const handleRunSingle = async (sub: SubcategorySummary) => {
    if (disabled || isRunningBulk || runningSubKey) return;
    try {
      const created = await runSingleSubcategory(sub);
      toast.success(
        `${created} produto(s) Top ${countPerSub} encaixados nas subcoleções de "${sub.name}".`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao expandir subcategoria.');
    }
  };

  const handleRunBulkExpansion = async () => {
    if (disabled || isRunningBulk || runningSubKey) return;
    if (targetSubcategories.length === 0) {
      toast.info('Nenhuma subcategoria pendente no filtro selecionado.');
      return;
    }

    stopRequestedRef.current = false;
    setIsRunningBulk(true);
    let createdTotal = 0;

    try {
      const queue = [...targetSubcategories];
      for (let i = 0; i < queue.length; i++) {
        if (stopRequestedRef.current) {
          toast.info(
            `Expansão pausada após ${i} de ${queue.length} subcategorias (${createdTotal} SKUs salvos).`
          );
          break;
        }

        const sub = queue[i];
        setBulkProgress({
          current: i + 1,
          total: queue.length,
          createdTotal,
          currentName: sub.name,
        });

        try {
          const created = await runSingleSubcategory(sub);
          createdTotal += created;
          setBulkProgress({
            current: i + 1,
            total: queue.length,
            createdTotal,
            currentName: sub.name,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Erro na geração';
          if (/401|403|429|RESOURCE_EXHAUSTED|QUOTA|API key/i.test(msg)) {
            toast.error(`Expansão interrompida por erro crítico: ${msg}`);
            break;
          }
          toast.error(`Falha em "${sub.name}": ${msg}`);
        }
      }

      if (!stopRequestedRef.current) {
        toast.success(
          `Preenchimento amplo concluído: ${createdTotal} SKUs salvos em ${queue.length} subcategoria(s).`
        );
      }
    } finally {
      setIsRunningBulk(false);
      setBulkProgress(null);
      stopRequestedRef.current = false;
    }
  };

  const handleRequestStop = () => {
    stopRequestedRef.current = true;
    toast.info('Pausa solicitada: a expansão será interrompida após a subcategoria atual.');
  };

  if (uniqueSubcategories.length === 0) return null;

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-4">
      {/* Cabeçalho do Container de Expansão */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-600/30 bg-[#9b111e]/10 text-[#9b111e]">
            <Layers className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#9b111e] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Sem Fila · Encaixe Raso
              </span>
              <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-300 tabular-nums">
                {coveredCount}/{uniqueSubcategories.length} subcategorias com SKUs ·{' '}
                {emptyCount} vazias
              </span>
            </div>
            <h2 className="text-base font-extrabold tracking-tight text-white">
              Preenchimento Raso por Subcategoria (Top {countPerSub} + Encaixe nas Subcoleções)
            </h2>
            <p className="text-xs text-zinc-400">
              Alternativa direta às filas por marca: clique em uma subcategoria de{' '}
              <strong className="text-zinc-200">{plan.categoryName}</strong> para buscar os{' '}
              <strong className="text-zinc-200">{countPerSub} principais produtos</strong> e
              encaixá-los automaticamente nas subcoleções mapeadas, mesmo que outras fiquem vazias.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="cursor-pointer inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:border-red-600/40 hover:text-white"
        >
          <span>{expanded ? 'Recolher Painel' : 'Abrir Preenchimento Amplo'}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-4 border-t border-zinc-800/80 pt-4">
          {/* Barra de Configuração e Execução */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-800/90 bg-zinc-900/40 p-3.5 lg:grid-cols-12 lg:items-end">
            <div className={cn('space-y-1 lg:col-span-3', isRunningBulk && 'pointer-events-none opacity-60')}>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Volume por Subcategoria
              </label>
              <SelectDropdown
                value={String(countPerSub)}
                options={countOptions}
                onChange={(v) => setCountPerSub(Number(v) || 3)}
                buttonClassName="w-full"
              />
            </div>

            <div className={cn('space-y-1 lg:col-span-3', isRunningBulk && 'pointer-events-none opacity-60')}>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Escopo de Marca
              </label>
              <SelectDropdown
                value={brandFilter}
                options={brandOptions}
                onChange={setBrandFilter}
                searchable
                buttonClassName="w-full"
              />
            </div>

            <div className="space-y-1 lg:col-span-3">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Alvo na Categoria
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
                <button
                  type="button"
                  disabled={isRunningBulk}
                  onClick={() => setOnlyEmpty(true)}
                  className={cn(
                    'cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-bold transition',
                    onlyEmpty
                      ? 'bg-[#9b111e] text-white'
                      : 'text-zinc-400 hover:text-white'
                  )}
                >
                  Vazias ({emptyCount})
                </button>
                <button
                  type="button"
                  disabled={isRunningBulk}
                  onClick={() => setOnlyEmpty(false)}
                  className={cn(
                    'cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-bold transition',
                    !onlyEmpty
                      ? 'bg-[#9b111e] text-white'
                      : 'text-zinc-400 hover:text-white'
                  )}
                >
                  Todas ({uniqueSubcategories.length})
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 lg:col-span-3">
              {isRunningBulk ? (
                <button
                  type="button"
                  onClick={handleRequestStop}
                  className="cursor-pointer inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-600/50 bg-red-600/15 px-4 py-2.5 text-xs font-bold text-red-700 dark:text-red-200 transition hover:bg-red-600/25"
                >
                  <PauseCircle className="h-4 w-4" />
                  <span>Parar Expansão</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={disabled || Boolean(runningSubKey) || targetSubcategories.length === 0}
                  onClick={handleRunBulkExpansion}
                  className="cursor-pointer inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#9b111e] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#7d0d18] disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>
                    Expandir {targetSubcategories.length} Subcategoria
                    {targetSubcategories.length === 1 ? '' : 's'} (~
                    {targetSubcategories.length * countPerSub} SKUs)
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Barra de Progresso Ativa */}
          {bulkProgress && (
            <div className="rounded-xl border border-red-600/40 bg-[#9b111e]/10 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-zinc-900 dark:text-white">
                  <Loader2 className="h-4 w-4 animate-spin text-[#9b111e]" />
                  <span>
                    Expandindo ({bulkProgress.current} de {bulkProgress.total}):{' '}
                    {bulkProgress.currentName}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#9b111e] dark:text-red-300">
                  +{bulkProgress.createdTotal} SKUs salvos como rascunho
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full border border-zinc-800 bg-zinc-950">
                <div
                  className="h-full rounded-full bg-[#9b111e] transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      (bulkProgress.current / Math.max(1, bulkProgress.total)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Lista Compacta das Subcategorias da Categoria */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {uniqueSubcategories.map((sub) => {
              const runState = subStatuses[sub.key];
              const isRunningThis = runningSubKey === sub.key;
              const isEmpty = sub.existingSkusCount === 0;
              const hiddenByFilter = onlyEmpty && !isEmpty && runState?.status !== 'running';

              return (
                <div
                  key={sub.key}
                  className={cn(
                    'flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition',
                    isRunningThis
                      ? 'border-red-600/60 bg-[#9b111e]/10'
                      : isEmpty
                        ? 'border-zinc-800 bg-zinc-900/50'
                        : 'border-zinc-800/70 bg-zinc-950/60',
                    hiddenByFilter && 'opacity-55'
                  )}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'h-2 w-2 shrink-0 rounded-full',
                          isRunningThis
                            ? 'animate-pulse bg-[#9b111e]'
                            : isEmpty
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        )}
                      />
                      <p className="truncate text-xs font-bold text-white">{sub.name}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px]">
                      <span
                        className={cn(
                          'font-mono font-semibold',
                          isEmpty
                            ? 'text-amber-600 dark:text-amber-300'
                            : 'text-emerald-600 dark:text-emerald-400'
                        )}
                      >
                        {sub.existingSkusCount} SKU{sub.existingSkusCount === 1 ? '' : 's'}
                      </span>
                      <span className="text-zinc-500">
                        · {sub.subcollectionsCount} subcoleç{sub.subcollectionsCount === 1 ? 'ão' : 'ões'}
                      </span>
                      {runState?.status === 'done' && (
                        <span
                          className="inline-flex items-center gap-0.5 text-emerald-500 font-semibold"
                          title={
                            runState.fittedSubcollections?.length
                              ? `Encaixado em: ${runState.fittedSubcollections.join(', ')}`
                              : undefined
                          }
                        >
                          <CheckCircle2 className="h-3 w-3" />+{runState.created ?? 0} encaixado
                          {(runState.created ?? 0) === 1 ? '' : 's'}
                        </span>
                      )}
                      {runState?.status === 'error' && (
                        <span className="inline-flex items-center gap-0.5 text-red-400 font-semibold">
                          <Square className="h-2.5 w-2.5" />
                          Erro
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={disabled || isRunningBulk || Boolean(runningSubKey)}
                    onClick={() => handleRunSingle(sub)}
                    title={`Buscar Top ${countPerSub} produtos de ${sub.name} e encaixar nas subcoleções`}
                    className="cursor-pointer inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-bold text-zinc-200 transition hover:border-red-600/50 hover:bg-[#9b111e] hover:text-white disabled:opacity-40"
                  >
                    {isRunningThis ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>Encaixando...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3 w-3" />
                        <span>Top {countPerSub} · Encaixar</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
