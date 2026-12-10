'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderTree,
  Layers,
  Tag,
  Trash2,
} from 'lucide-react';
import { computeBatchBreakdown, type AiCategoryPlan } from '@/types/ai/categoryPlan';
import { findNextActionableBatch } from '@/lib/catalog/categoryPlansService';
import { cn } from '@/lib/utils';

interface PlanJobCardProps {
  plan: AiCategoryPlan;
  deleting?: boolean;
  onDelete: (plan: AiCategoryPlan) => void;
}

function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function PlanJobCard({ plan, deleting = false, onDelete }: PlanJobCardProps) {
  const breakdown = computeBatchBreakdown(plan.subcategories || [], plan.brands);
  const totalBatches = plan.totalBatches || breakdown.totalBatches;
  const completedBatches = plan.completedBatches || 0;
  const remainingBatches = Math.max(0, totalBatches - completedBatches);
  const pct =
    totalBatches > 0 ? Math.min(100, Math.round((completedBatches / totalBatches) * 100)) : 0;
  const isCompleted = totalBatches > 0 && completedBatches >= totalBatches;
  const hasErrors = breakdown.errorBatches > 0;
  const nextBatch = findNextActionableBatch(plan);

  const brandList =
    Array.isArray(plan.brands) && plan.brands.length > 0
      ? plan.brands.map((b) => b.name)
      : Array.isArray(plan.brandNames)
        ? plan.brandNames
        : [];
  const visibleBrands = brandList.slice(0, 4);
  const hiddenBrandsCount = Math.max(0, brandList.length - visibleBrands.length);

  return (
    <div
      className={cn(
        'group flex flex-col justify-between rounded-2xl border bg-zinc-950 p-5 transition-all hover:shadow-md',
        isCompleted
          ? 'border-emerald-500/35 hover:border-emerald-500/60'
          : hasErrors
            ? 'border-red-600/40 hover:border-red-600/70'
            : 'border-zinc-800 hover:border-red-600/45'
      )}
    >
      <div className="space-y-3.5">
        {/* Topo: Departamento + Saúde do Trabalho + Excluir */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-red-600/30 bg-[#9b111e]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-900 dark:text-red-200">
              <Layers className="h-3 w-3 text-[#9b111e] dark:text-red-400" />
              {plan.departmentName}
            </span>

            {hasErrors ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">
                <AlertTriangle className="h-3 w-3" />
                {breakdown.errorBatches} {breakdown.errorBatches === 1 ? 'erro' : 'erros'}
              </span>
            ) : isCompleted ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                Concluído
              </span>
            ) : completedBatches > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                <Clock className="h-3 w-3" />
                Em andamento
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-zinc-400">
                Pronto para iniciar
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={deleting}
            onClick={() => onDelete(plan)}
            title="Excluir planejamento em lote"
            className="cursor-pointer rounded-lg p-1.5 text-zinc-500 transition hover:bg-red-600/15 hover:text-red-600 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Título e Nota de Mercado */}
        <Link
          href={`/catalogo/importacao/lotes/${encodeURIComponent(plan.id)}`}
          className="block space-y-1.5 focus:outline-none"
        >
          <div className="flex items-center gap-2">
            <FolderTree className="h-4 w-4 shrink-0 text-[#9b111e]" />
            <h2 className="truncate text-base font-bold text-white transition group-hover:text-[#9b111e]">
              {plan.categoryName}
            </h2>
          </div>
          <p className="line-clamp-2 min-h-[2.1rem] text-xs leading-relaxed text-zinc-400">
            {plan.marketNotes ||
              `${plan.totalSubcategories} subcategorias e ${plan.totalSubcollections} subcoleções mapeadas.`}
          </p>
        </Link>

        {/* Lista de Marcas Pai Mapeadas */}
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3 py-2">
          <div className="mb-1.5 flex items-center justify-between text-[10px]">
            <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-zinc-400">
              <Tag className="h-3 w-3 text-[#9b111e]" />
              Marcas ({brandList.length})
            </span>
            <span className="text-zinc-500">Atualizado {formatShortDate(plan.updatedAtIso)}</span>
          </div>
          {visibleBrands.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1">
              {visibleBrands.map((bName) => (
                <span
                  key={bName}
                  className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[10px] font-semibold text-zinc-200"
                >
                  {bName}
                </span>
              ))}
              {hiddenBrandsCount > 0 && (
                <span className="rounded-md border border-red-600/30 bg-[#9b111e]/10 px-1.5 py-0.5 text-[10px] font-bold text-zinc-900 dark:text-red-200">
                  +{hiddenBrandsCount}
                </span>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-zinc-500">
              Formato legado (adicione marcas pai em Ver Detalhes)
            </p>
          )}
        </div>

        {/* Progresso Visual */}
        <div className="space-y-1.5 rounded-xl border border-zinc-800/90 bg-zinc-900/60 p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-zinc-300">
              {completedBatches} de {totalBatches} lotes
            </span>
            <span
              className={cn(
                'font-extrabold tabular-nums',
                isCompleted ? 'text-emerald-600 dark:text-emerald-400' : 'text-white'
              )}
            >
              {pct}%
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full border border-zinc-800 bg-zinc-950">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-300',
                isCompleted ? 'bg-emerald-500' : 'bg-[#9b111e]'
              )}
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-zinc-400">
            <span>
              <strong className="text-zinc-200">{plan.totalGeneratedProducts}</strong> /{' '}
              {plan.plannedProductsCount} SKUs na esteira
            </span>
            <span>Mercado ~{plan.estimatedTotalProducts}</span>
          </div>
        </div>

        {/* Micro KPIs */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 px-2 py-2">
            <p className="text-[10px] font-medium text-zinc-400">Marcas</p>
            <p className="mt-0.5 text-sm font-bold text-white tabular-nums">
              {brandList.length}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 px-2 py-2">
            <p className="text-[10px] font-medium text-zinc-400">Subcategorias</p>
            <p className="mt-0.5 text-sm font-bold text-white tabular-nums">
              {plan.totalSubcategories}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 px-2 py-2">
            <p className="text-[10px] font-medium text-zinc-400">Restantes</p>
            <p
              className={cn(
                'mt-0.5 text-sm font-bold tabular-nums',
                remainingBatches === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-white'
              )}
            >
              {remainingBatches}
            </p>
          </div>
        </div>

        {/* Dica de Próximo Lote */}
        <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/40 px-3 py-2 text-[11px] text-zinc-400">
          {nextBatch ? (
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">
                <span className="font-semibold text-zinc-300">Próximo:</span>{' '}
                {nextBatch.brandName ? `${nextBatch.brandName} · ` : ''}
                {nextBatch.batch.title}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                {nextBatch.batch.targetCount} SKUs
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate font-medium">Todos os lotes foram processados</span>
            </div>
          )}
        </div>
      </div>

      {/* Footer CTA: padronizado para "Ver Detalhes" */}
      <div className="mt-4 border-t border-zinc-800/80 pt-3.5">
        <Link
          href={`/catalogo/importacao/lotes/${encodeURIComponent(plan.id)}`}
          className={cn(
            'flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition',
            isCompleted
              ? 'border border-zinc-800 bg-zinc-900 text-white hover:border-emerald-500/40 hover:bg-zinc-800'
              : 'bg-[#9b111e] text-white hover:bg-[#7d0d18]'
          )}
        >
          <span>Ver Detalhes</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </div>
  );
}
