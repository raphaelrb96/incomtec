'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  FolderTree,
  Layers,
  Loader2,
  Package,
  PauseCircle,
  Play,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import type {
  FlattenedPlanBatch,
  PlanModelOption,
} from '@/lib/catalog/categoryPlansService';
import type { AiCategoryPlan, PlanQueueScope } from '@/types/ai/categoryPlan';
import { cn } from '@/lib/utils';

export interface StartCustomQueueParams {
  scope: PlanQueueScope;
  brandId: string;
  subcategoryId: string;
}

interface QueueExecutionDrawerProps {
  open: boolean;
  onClose: () => void;
  plan: AiCategoryPlan;
  flattenedBatches: FlattenedPlanBatch[];
  nextActionable: FlattenedPlanBatch | null;
  pipelineCount: number;
  selectedModel: string;
  modelOptions: PlanModelOption[];
  onChangeModel: (model: string) => void;
  initialBrandId: string;
  initialSubcategoryId: string;
  executingBatchId: string | null;
  queueActionLoading: boolean;
  deletingPlan: boolean;
  onRunNextBatch: (item: FlattenedPlanBatch) => void;
  onStartQueue: (params: StartCustomQueueParams) => void;
  onPauseQueue: () => void;
  onDeletePlan: () => void;
}

export function QueueExecutionDrawer({
  open,
  onClose,
  plan,
  flattenedBatches,
  nextActionable,
  pipelineCount,
  selectedModel,
  modelOptions,
  onChangeModel,
  initialBrandId,
  initialSubcategoryId,
  executingBatchId,
  queueActionLoading,
  deletingPlan,
  onRunNextBatch,
  onStartQueue,
  onPauseQueue,
  onDeletePlan,
}: QueueExecutionDrawerProps) {
  const planBrands = useMemo(() => plan.brands || [], [plan.brands]);
  const hasBrands = planBrands.length > 0;
  const isQueueRunning = plan.queueState === 'running';

  const [scope, setScope] = useState<PlanQueueScope>('all');
  const [brandId, setBrandId] = useState<string>('');
  const [subcategoryId, setSubcategoryId] = useState<string>('');

  useEffect(() => {
    if (!open) return;

    if (initialSubcategoryId && initialSubcategoryId !== 'all') {
      setScope('subcategory');
      setBrandId(
        initialBrandId && initialBrandId !== 'all'
          ? initialBrandId
          : planBrands[0]?.brandId || ''
      );
      setSubcategoryId(initialSubcategoryId);
    } else if (initialBrandId && initialBrandId !== 'all') {
      setScope('brand');
      setBrandId(initialBrandId);
      const br = planBrands.find((b) => b.brandId === initialBrandId);
      setSubcategoryId(br?.subcategories[0]?.subcategoryId || '');
    } else {
      setScope('all');
      const firstBrand = planBrands[0];
      setBrandId(firstBrand?.brandId || '');
      setSubcategoryId(
        firstBrand?.subcategories[0]?.subcategoryId ||
          plan.subcategories[0]?.subcategoryId ||
          ''
      );
    }
  }, [open, initialBrandId, initialSubcategoryId, planBrands, plan.subcategories]);

  const brandOptions = useMemo(() => {
    return planBrands.map((b) => {
      const pending = b.subcategories
        .flatMap((s) => s.subcollections.flatMap((c) => c.batches))
        .filter((bt) => bt.status === 'pending' || bt.status === 'error').length;
      return {
        value: b.brandId,
        label: b.name,
        description: `${pending} lote(s) pendente(s)`,
      };
    });
  }, [planBrands]);

  const availableSubcategories = useMemo(() => {
    if (hasBrands) {
      const br = planBrands.find((b) => b.brandId === brandId) || planBrands[0];
      return br?.subcategories || [];
    }
    return plan.subcategories || [];
  }, [hasBrands, planBrands, brandId, plan.subcategories]);

  useEffect(() => {
    if (
      scope === 'subcategory' &&
      availableSubcategories.length > 0 &&
      !availableSubcategories.some((s) => s.subcategoryId === subcategoryId)
    ) {
      setSubcategoryId(availableSubcategories[0].subcategoryId);
    }
  }, [scope, availableSubcategories, subcategoryId]);

  const subcategoryOptions = useMemo(() => {
    return availableSubcategories.map((s) => {
      const pending = s.subcollections
        .flatMap((c) => c.batches)
        .filter((bt) => bt.status === 'pending' || bt.status === 'error').length;
      return {
        value: s.subcategoryId,
        label: s.name,
        description: `${pending} lote(s) pendente(s)`,
      };
    });
  }, [availableSubcategories]);

  const scopedActionableBatches = useMemo(() => {
    return flattenedBatches.filter((item) => {
      const isActionable =
        item.batch.status === 'pending' || item.batch.status === 'error';
      if (!isActionable) return false;
      if (scope === 'brand') {
        return item.brandId === brandId;
      }
      if (scope === 'subcategory') {
        return (
          (!hasBrands || !brandId || item.brandId === brandId) &&
          item.subcategoryId === subcategoryId
        );
      }
      return true;
    });
  }, [flattenedBatches, scope, brandId, subcategoryId, hasBrands]);

  const scopedNextBatch = scopedActionableBatches[0] || nextActionable;

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title="Central de Fila & Execução"
      subtitle={`${plan.departmentName} › ${plan.categoryName}`}
      icon={<SlidersHorizontal className="h-4 w-4 text-[#9b111e]" />}
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={deletingPlan || isQueueRunning}
            onClick={onDeletePlan}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-red-600/30 bg-red-600/10 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300 transition hover:bg-red-600/20 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Excluir Plano</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            Fechar
          </button>
        </div>
      }
    >
      <div className="space-y-5 text-xs">
        {/* Configuração de Fila Personalizada */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-4">
          <div className="space-y-1">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
              Fila Personalizada no Servidor
            </h3>
            <p className="text-[11px] text-zinc-400">
              Escolha executar todos os lotes pendentes ou limitar a fila apenas a uma Marca ou
              Subcategoria específica.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={cn(
                'cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold transition',
                scope === 'all'
                  ? 'bg-[#9b111e] text-white'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              <FolderTree className="h-3.5 w-3.5" />
              <span>Todas</span>
            </button>
            <button
              type="button"
              disabled={!hasBrands}
              onClick={() => setScope('brand')}
              className={cn(
                'cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold transition disabled:opacity-40',
                scope === 'brand'
                  ? 'bg-[#9b111e] text-white'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              <Tag className="h-3.5 w-3.5" />
              <span>Por Marca</span>
            </button>
            <button
              type="button"
              onClick={() => setScope('subcategory')}
              className={cn(
                'cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold transition',
                scope === 'subcategory'
                  ? 'bg-[#9b111e] text-white'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Subcategoria</span>
            </button>
          </div>

          {(scope === 'brand' || scope === 'subcategory') && hasBrands && (
            <div className="space-y-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Marca Alvo
              </label>
              <SelectDropdown
                value={brandId}
                options={brandOptions}
                onChange={setBrandId}
                searchable
                placeholder="Selecionar Marca..."
                buttonClassName="w-full"
              />
            </div>
          )}

          {scope === 'subcategory' && (
            <div className="space-y-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Subcategoria Alvo
              </label>
              <SelectDropdown
                value={subcategoryId}
                options={subcategoryOptions}
                onChange={setSubcategoryId}
                searchable
                placeholder="Selecionar Subcategoria..."
                buttonClassName="w-full"
              />
            </div>
          )}

          <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-[11px]">
            <span className="text-zinc-400">Lotes pendentes neste escopo:</span>
            <strong className="font-mono text-white">
              {scopedActionableBatches.length} lote(s)
            </strong>
          </div>

          {/* Modelo de IA perto dos botões de execução */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Modelo de IA para Geração dos Lotes
            </label>
            <SelectDropdown
              value={selectedModel}
              options={modelOptions}
              onChange={onChangeModel}
              searchable
              placeholder="Selecionar modelo Gemini..."
              buttonClassName="w-full"
            />
          </div>

          <div className="flex flex-col gap-2">
            {isQueueRunning ? (
              <button
                type="button"
                disabled={queueActionLoading}
                onClick={onPauseQueue}
                className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
              >
                <PauseCircle className="h-4 w-4" />
                <span>
                  {queueActionLoading ? 'Pausando fila...' : 'Pausar Fila após Lote Atual'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={
                  Boolean(executingBatchId) ||
                  queueActionLoading ||
                  scopedActionableBatches.length === 0
                }
                onClick={() => {
                  onStartQueue({
                    scope,
                    brandId: scope === 'all' ? 'all' : brandId || 'all',
                    subcategoryId: scope === 'subcategory' ? subcategoryId || 'all' : 'all',
                  });
                  onClose();
                }}
                className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-xl bg-[#9b111e] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#7d0d18] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {queueActionLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                <span>
                  Executar Fila Personalizada ({scopedActionableBatches.length})
                </span>
              </button>
            )}

            {scopedNextBatch && !isQueueRunning && (
              <button
                type="button"
                disabled={Boolean(executingBatchId) || queueActionLoading}
                onClick={() => {
                  onRunNextBatch(scopedNextBatch);
                  onClose();
                }}
                className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2 text-xs font-bold text-zinc-200 transition hover:border-red-600/40 hover:text-white disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#9b111e]" />
                <span>
                  Executar Apenas Próximo Lote ({scopedNextBatch.batch.targetCount} SKUs)
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Atalhos Rápidos */}
        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/catalogo/importacao"
            className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-white"
          >
            <Package className="h-4 w-4 text-[#9b111e]" />
            <span>Esteira ({pipelineCount})</span>
          </Link>
          <Link
            href={`/catalogo/importacao/lotes/${encodeURIComponent(plan.id)}/logs`}
            className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-white"
          >
            <Activity className="h-4 w-4 text-[#9b111e]" />
            <span>Logs da Fila</span>
          </Link>
        </div>
      </div>
    </SideDrawer>
  );
}
