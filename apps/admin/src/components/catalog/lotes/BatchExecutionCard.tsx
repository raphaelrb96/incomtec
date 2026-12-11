'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import type { FlattenedPlanBatch } from '@/lib/catalog/categoryPlansService';
import type { CategoryPlanBatchStatus } from '@/types/ai/categoryPlan';
import { BrandAvatar } from '@/components/catalog/lotes/BrandAvatar';
import { cn } from '@/lib/utils';

interface BatchExecutionCardProps {
  item: FlattenedPlanBatch;
  isHighlighted?: boolean;
  isExecutingThis?: boolean;
  isQueueBusy?: boolean;
  queuePosition?: number;
  pipelineSkuCount: number;
  pendingReviewCount: number;
  onGenerate: (item: FlattenedPlanBatch) => void;
  onToggleComplete: (item: FlattenedPlanBatch) => void;
  onInspectSkus: (item: FlattenedPlanBatch) => void;
  onChangeTargetCount: (batchId: string, nextCount: number) => void;
}

const STATUS_CONFIG: Record<
  CategoryPlanBatchStatus,
  { label: string; badgeClass: string; borderClass: string }
> = {
  pending: {
    label: 'Pendente',
    badgeClass: 'border border-zinc-800 bg-zinc-900 text-zinc-300',
    borderClass: 'border-zinc-800',
  },
  generating: {
    label: 'Gerando...',
    badgeClass: 'bg-[#9b111e] text-white',
    borderClass: 'border-2 border-[#9b111e] ring-2 ring-[#9b111e]/30 shadow-md',
  },
  generated: {
    label: 'Gerado na Esteira',
    badgeClass:
      'border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-500/35',
  },
  completed: {
    label: 'Concluído',
    badgeClass: 'bg-emerald-600 text-white',
    borderClass: 'border-emerald-500/45',
  },
  error: {
    label: 'Falha na Geração',
    badgeClass: 'bg-red-600 text-white',
    borderClass: 'border-red-600/50',
  },
};

const SKU_COUNT_PRESETS = [
  { value: '10', label: '10 SKUs' },
  { value: '15', label: '15 SKUs' },
  { value: '20', label: '20 SKUs' },
  { value: '25', label: '25 SKUs' },
  { value: '30', label: 'Máximo' },
];

export function BatchExecutionCard({
  item,
  isHighlighted = false,
  isExecutingThis = false,
  isQueueBusy = false,
  queuePosition,
  pipelineSkuCount,
  pendingReviewCount,
  onGenerate,
  onToggleComplete,
  onInspectSkus,
  onChangeTargetCount,
}: BatchExecutionCardProps) {
  const { batch } = item;
  const [localTargetCount, setLocalTargetCount] = useState<number>(batch.targetCount || 20);

  useEffect(() => {
    setLocalTargetCount(batch.targetCount || 20);
  }, [batch.targetCount]);

  const effectiveStatus: CategoryPlanBatchStatus = isExecutingThis ? 'generating' : batch.status;
  const cfg = STATUS_CONFIG[effectiveStatus] ?? STATUS_CONFIG.pending;
  const visibleKeywords = (batch.keywords || []).slice(0, 3);
  const hiddenKeywordCount = Math.max(0, (batch.keywords || []).length - 3);
  const displaySkuCount = Math.max(pipelineSkuCount, batch.generatedCount || 0);
  const ratioPct =
    localTargetCount > 0
      ? Math.min(100, Math.round((displaySkuCount / localTargetCount) * 100))
      : 0;

  return (
    <div
      id={`batch-card-${batch.batchId}`}
      className={cn(
        'flex flex-col justify-between rounded-2xl border bg-zinc-950 p-4 transition-all',
        cfg.borderClass,
        isHighlighted && effectiveStatus !== 'generating' && 'ring-1 ring-[#9b111e]/35'
      )}
    >
      <div className="space-y-3">
        {/* Topo: Marca + Breadcrumb Curto + Status */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            {item.brandName && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-red-600/30 bg-[#9b111e]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-900 dark:text-red-200">
                <BrandAvatar
                  src={item.brandLogoUrl}
                  name={item.brandName}
                  sizeClass="h-3.5 w-3.5"
                />
                <span>{item.brandName}</span>
              </span>
            )}
            <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              {item.subcategoryName} <span className="text-zinc-600">›</span>{' '}
              <span className="text-zinc-300">{item.subcollectionName}</span>
            </p>
            <h3 className="line-clamp-2 text-sm font-bold leading-snug text-white">
              {batch.title}
            </h3>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold',
                cfg.badgeClass
              )}
            >
              {effectiveStatus === 'generating' && <Loader2 className="h-3 w-3 animate-spin" />}
              {effectiveStatus === 'completed' && <CheckCircle2 className="h-3 w-3" />}
              {effectiveStatus === 'error' && <AlertTriangle className="h-3 w-3" />}
              <span>{cfg.label}</span>
            </span>
            {typeof queuePosition === 'number' &&
              queuePosition > 0 &&
              effectiveStatus === 'pending' && (
                <span className="inline-flex items-center rounded-md border border-red-600/30 bg-[#9b111e]/10 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#9b111e] dark:text-red-300">
                  #{queuePosition} na fila
                </span>
              )}
          </div>
        </div>

        {/* Descrição concisa */}
        {batch.description && (
          <p className="line-clamp-2 text-xs leading-relaxed text-zinc-400">
            {batch.description}
          </p>
        )}

        {/* Palavras-chave (limitado a 3 para visual limpo) */}
        {visibleKeywords.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleKeywords.map((kw) => (
              <span
                key={kw}
                className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-zinc-300"
              >
                {kw}
              </span>
            ))}
            {hiddenKeywordCount > 0 && (
              <span className="rounded-md border border-zinc-800/80 bg-zinc-900/50 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                +{hiddenKeywordCount}
              </span>
            )}
          </div>
        )}

        {/* Erro explícito */}
        {effectiveStatus === 'error' && batch.lastError && (
          <div className="rounded-xl border border-red-600/35 bg-red-600/10 p-2.5 text-[11px] leading-relaxed text-zinc-900 dark:text-red-200">
            <strong className="font-bold text-red-700 dark:text-red-300">Erro: </strong>
            <span className="break-words">{batch.lastError}</span>
          </div>
        )}

        {/* Barra de Meta vs Gerados + Ajuste rápido de quantidade */}
        <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="text-zinc-400">
                Esteira:{' '}
                <strong className="text-white tabular-nums">{displaySkuCount}</strong>/
                <span className="tabular-nums">
                  {localTargetCount >= 30 ? 'Máx.' : localTargetCount}
                </span>
              </span>
              {pendingReviewCount > 0 && (
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                  {pendingReviewCount} pendentes
                </span>
              )}
            </div>

            {/* Seletor de quantidade com pré-definidos incluindo Máximo */}
            <div className="w-24 shrink-0" title="Selecionar quantidade de SKUs do lote">
              <SelectDropdown
                value={String(
                  SKU_COUNT_PRESETS.some((o) => Number(o.value) === localTargetCount)
                    ? localTargetCount
                    : 30
                )}
                options={SKU_COUNT_PRESETS}
                onChange={(val) => {
                  if (effectiveStatus === 'generating' || isQueueBusy) return;
                  const nextCount = Number(val) || 30;
                  setLocalTargetCount(nextCount);
                  onChangeTargetCount(batch.batchId, nextCount);
                }}
                align="right"
                placeholder="Máximo"
                buttonClassName="w-full min-w-0 py-1 px-2 text-[11px] font-semibold"
              />
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-950 border border-zinc-800/80">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-300',
                effectiveStatus === 'completed' || effectiveStatus === 'generated'
                  ? 'bg-emerald-500'
                  : 'bg-[#9b111e]'
              )}
              style={{ width: `${ratioPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Footer de Ações */}
      <div className="mt-3.5 flex items-center gap-2 border-t border-zinc-800/80 pt-3">
        <button
          type="button"
          disabled={effectiveStatus === 'generating' || isQueueBusy}
          onClick={() =>
            onGenerate({
              ...item,
              batch: { ...batch, targetCount: localTargetCount },
            })
          }
          className={cn(
            'cursor-pointer flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50',
            effectiveStatus === 'generated' || effectiveStatus === 'completed'
              ? 'border border-zinc-800 bg-zinc-900 text-white hover:border-red-600/40 hover:bg-zinc-800'
              : 'bg-[#9b111e] text-white hover:bg-[#7d0d18]'
          )}
        >
          {effectiveStatus === 'generating' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : effectiveStatus === 'error' ? (
            <RotateCcw className="h-3.5 w-3.5" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span>
            {effectiveStatus === 'generating'
              ? 'Gerando com IA...'
              : effectiveStatus === 'error'
                ? 'Tentar Novamente'
                : effectiveStatus === 'generated' || effectiveStatus === 'completed'
                  ? localTargetCount >= 30
                    ? 'Gerar + Máximo'
                    : `Gerar +${localTargetCount} SKUs`
                  : localTargetCount >= 30
                    ? 'Gerar Máximo'
                    : `Gerar ${localTargetCount} SKUs`}
          </span>
        </button>

        {/* Botão Olho: Inspecionar SKUs do lote */}
        <button
          type="button"
          disabled={displaySkuCount === 0}
          onClick={() => onInspectSkus(item)}
          title={
            displaySkuCount > 0
              ? `Visualizar ${displaySkuCount} SKUs gerados neste lote`
              : 'Nenhum SKU gerado neste lote ainda'
          }
          className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs font-bold text-zinc-200 transition hover:border-red-600/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Eye className="h-3.5 w-3.5" />
          <span className="tabular-nums">{displaySkuCount}</span>
        </button>

        {/* Botão Check: Concluído manual */}
        <button
          type="button"
          disabled={effectiveStatus === 'generating' || isQueueBusy}
          onClick={() => onToggleComplete(item)}
          title={
            batch.status === 'completed'
              ? 'Reabrir lote'
              : 'Marcar lote como concluído manualmente'
          }
          className={cn(
            'cursor-pointer inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border transition disabled:opacity-40',
            batch.status === 'completed'
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25'
              : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-emerald-500/40 hover:text-emerald-600'
          )}
        >
          <CheckCircle2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
