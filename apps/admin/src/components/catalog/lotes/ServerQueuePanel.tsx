'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Gauge,
  ListOrdered,
  Loader2,
  PauseCircle,
  Play,
  ShieldCheck,
} from 'lucide-react';
import type { FlattenedPlanBatch } from '@/lib/catalog/categoryPlansService';
import type { AiCategoryPlan } from '@/types/ai/categoryPlan';
import { BrandAvatar } from '@/components/catalog/lotes/BrandAvatar';
import { cn } from '@/lib/utils';

interface ServerQueuePanelProps {
  plan: AiCategoryPlan;
  currentBatch: FlattenedPlanBatch | null;
  upcomingBatches: FlattenedPlanBatch[];
  actionLoading: boolean;
  onPause: () => void;
  onResume: () => void;
  onJumpToCurrent?: () => void;
}

function formatDurationShort(ms: number): string {
  if (!ms || ms <= 0) return '—';
  const totalSec = Math.max(1, Math.round(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  if (min === 0) return `${sec}s`;
  return `${min}m ${sec.toString().padStart(2, '0')}s`;
}

export function ServerQueuePanel({
  plan,
  currentBatch,
  upcomingBatches,
  actionLoading,
  onPause,
  onResume,
  onJumpToCurrent,
}: ServerQueuePanelProps) {
  const [queueListOpen, setQueueListOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isRunning = plan.queueState === 'running';
  const isPaused = plan.queueState === 'paused';

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  const processed = plan.queueProcessedCount || 0;
  const total = Math.max(plan.queueTotalCount || 0, processed + upcomingBatches.length + (currentBatch ? 1 : 0), 1);
  const pct = Math.min(100, Math.round((processed / total) * 100));
  const createdSkus = plan.queueCreatedSkus || 0;

  const avgDurationMs = plan.queueAvgBatchDurationMs || 0;
  const lastDurationMs = plan.queueLastBatchDurationMs || 0;
  const elapsedCurrentMs =
    isRunning && plan.queueUpdatedAtMs ? Math.max(0, nowMs - plan.queueUpdatedAtMs) : 0;
  const isStaleLock = isRunning && plan.queueUpdatedAtMs ? nowMs - plan.queueUpdatedAtMs > 120_000 : false;

  const batchesPerMin = avgDurationMs > 0 ? 60_000 / avgDurationMs : 0;
  const avgTargetSkus =
    upcomingBatches.length > 0
      ? upcomingBatches.reduce((acc, b) => acc + (b.batch.targetCount || 20), 0) /
        upcomingBatches.length
      : currentBatch?.batch.targetCount || 20;
  const skusPerMin = batchesPerMin > 0 ? Math.round(batchesPerMin * avgTargetSkus) : 0;
  const remainingCount = upcomingBatches.length + (currentBatch ? 1 : 0);
  const etaMs = avgDurationMs > 0 ? remainingCount * avgDurationMs : 0;

  const nextInQueue = upcomingBatches[0] || null;
  const secondInQueue = upcomingBatches[1] || null;

  return (
    <div
      className={cn(
        'rounded-2xl border p-4 space-y-4 transition-all',
        isRunning
          ? 'border-2 border-[#9b111e] ring-2 ring-[#9b111e]/25 bg-[#9b111e]/10 shadow-lg'
          : isPaused
            ? 'border-amber-500/45 bg-amber-500/5'
            : 'border-red-600/35 bg-red-600/5'
      )}
    >
      {/* Topo: Estado da Fila + Barra + Ações */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
              isRunning
                ? 'border-[#9b111e]/40 bg-[#9b111e] text-white'
                : isPaused
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'border-red-600/40 bg-red-600/15 text-red-700 dark:text-red-300'
            )}
          >
            {isRunning ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
            ) : isPaused ? (
              <PauseCircle className="h-4.5 w-4.5" />
            ) : (
              <AlertTriangle className="h-4.5 w-4.5" />
            )}
          </div>

          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              {isRunning && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9b111e] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-white" />
                  AO VIVO
                </span>
              )}
              <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white">
                {isRunning
                  ? 'Fila Sequencial Ativa no Servidor'
                  : isPaused
                    ? 'Fila Sequencial Pausada'
                    : 'Alerta da Fila no Servidor'}
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full border border-zinc-800/30 bg-zinc-950/80 px-2 py-0.5 text-[10px] font-bold text-zinc-200">
                <ShieldCheck className="h-3 w-3 text-emerald-400" />
                {plan.queueScope === 'subcategory'
                  ? 'Escopo: Subcategoria'
                  : plan.queueScope === 'brand'
                    ? 'Escopo: Marca'
                    : '1 lote por vez · Lock Firestore'}
              </span>
            </div>
            <p className="text-[11px] text-zinc-700 dark:text-zinc-300">
              {isRunning
                ? 'Você pode fechar esta aba ou bloquear o celular — o progresso continua e salva automaticamente como rascunho pendente.'
                : isPaused
                  ? 'A fila foi interrompida com segurança após o último lote concluído.'
                  : plan.queueLastError}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {currentBatch && onJumpToCurrent && (
            <button
              type="button"
              onClick={onJumpToCurrent}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-white"
            >
              <ArrowRight className="h-3.5 w-3.5 rotate-90 text-[#9b111e]" />
              <span>Ir ao lote atual</span>
            </button>
          )}
          <Link
            href={`/catalogo/importacao/lotes/${encodeURIComponent(plan.id)}/logs`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-white"
          >
            <Activity className="h-3.5 w-3.5 text-[#9b111e]" />
            <span>Logs da Fila</span>
          </Link>
          {isRunning && !isStaleLock && (
            <button
              type="button"
              disabled={actionLoading}
              onClick={onPause}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-900 dark:text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
            >
              <PauseCircle className="h-3.5 w-3.5" />
              <span>{actionLoading ? 'Pausando...' : 'Pausar após lote atual'}</span>
            </button>
          )}

          {(isPaused || isStaleLock) && upcomingBatches.length > 0 && (
            <button
              type="button"
              disabled={actionLoading}
              onClick={onResume}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#9b111e] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#7d0d18] disabled:opacity-50"
            >
              {actionLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>{isStaleLock ? 'Destravar e Retomar Fila' : 'Retomar Fila'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Alerta explícito de erro caso tenha pausado automaticamente */}
      {plan.queueLastError && (isRunning || isPaused) && (
        <div className="rounded-xl border border-red-600/35 bg-red-600/10 px-3 py-2 text-[11px] text-zinc-900 dark:text-red-200">
          <strong>Observação:</strong> {plan.queueLastError}
        </div>
      )}

      {/* Barra de Progresso da Fila */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-zinc-800 dark:text-zinc-200">
            Andamento desta fila:{' '}
            <strong className="tabular-nums">
              {processed} de {total}
            </strong>{' '}
            lotes concluídos
          </span>
          <div className="flex items-center gap-3 text-[11px] font-semibold">
            <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">
              +{createdSkus} SKUs gerados
            </span>
            <span className="font-extrabold text-zinc-900 dark:text-white tabular-nums">
              {pct}%
            </span>
          </div>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-zinc-800/40 bg-zinc-950">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-500',
              isPaused ? 'bg-amber-500' : 'bg-[#9b111e]'
            )}
            style={{ width: `${Math.max(pct, isRunning ? 4 : 0)}%` }}
          />
        </div>
      </div>

      {/* 3 Cards em Tempo Real: Agora -> Próximo -> Ritmo & ETA */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* Card 1: Lote em Execução Agora */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            <span className="inline-flex items-center gap-1 text-[#9b111e] dark:text-red-400">
              <Activity className="h-3 w-3" />
              Em Execução Agora
            </span>
            {isRunning && (
              <span className="inline-flex items-center gap-1 font-mono text-zinc-300">
                <Clock className="h-3 w-3" />
                {formatDurationShort(elapsedCurrentMs)}
              </span>
            )}
          </div>

          {currentBatch ? (
            <>
              <div className="flex items-center gap-1.5 pt-0.5">
                {currentBatch.brandName && (
                  <BrandAvatar
                    src={currentBatch.brandLogoUrl}
                    name={currentBatch.brandName}
                    sizeClass="h-3.5 w-3.5"
                  />
                )}
                <span className="truncate text-[10px] font-bold text-zinc-400">
                  {currentBatch.brandName ? `${currentBatch.brandName} › ` : ''}
                  {currentBatch.subcategoryName}
                </span>
              </div>
              <p className="line-clamp-1 text-xs font-bold text-white">
                {currentBatch.batch.title}
              </p>
              <p className="text-[10px] text-zinc-400">
                Meta: <strong className="text-zinc-200">{currentBatch.batch.targetCount} SKUs</strong>
              </p>
            </>
          ) : (
            <p className="pt-1 text-xs text-zinc-400">
              {isRunning
                ? plan.queueCurrentBatchTitle || 'Preparando próximo passo...'
                : 'Nenhum lote em andamento no momento.'}
            </p>
          )}
        </div>

        {/* Card 2: Próximo da Fila (#1) */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <ArrowRight className="h-3 w-3 text-[#9b111e]" />
              Próximo da Fila (#1)
            </span>
            <span className="font-mono text-zinc-400">{upcomingBatches.length} na espera</span>
          </div>

          {nextInQueue ? (
            <>
              <div className="flex items-center gap-1.5 pt-0.5">
                {nextInQueue.brandName && (
                  <BrandAvatar
                    src={nextInQueue.brandLogoUrl}
                    name={nextInQueue.brandName}
                    sizeClass="h-3.5 w-3.5"
                  />
                )}
                <span className="truncate text-[10px] font-bold text-zinc-400">
                  {nextInQueue.brandName ? `${nextInQueue.brandName} › ` : ''}
                  {nextInQueue.subcategoryName}
                </span>
              </div>
              <p className="line-clamp-1 text-xs font-bold text-white">
                {nextInQueue.batch.title}
              </p>
              <p className="truncate text-[10px] text-zinc-400">
                {secondInQueue
                  ? `Depois (#2): ${secondInQueue.batch.title}`
                  : `Último lote da fila (${nextInQueue.batch.targetCount} SKUs)`}
              </p>
            </>
          ) : (
            <p className="pt-1 text-xs text-zinc-400">
              {isRunning
                ? 'Este é o último lote restante da fila.'
                : 'Não há lotes pendentes aguardando.'}
            </p>
          )}
        </div>

        {/* Card 3: Ritmo de Trabalho & Previsão (ETA) */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <Gauge className="h-3 w-3 text-emerald-400" />
              Taxa de Trabalho & ETA
            </span>
            {lastDurationMs > 0 && (
              <span className="font-mono text-zinc-400">
                Último: {formatDurationShort(lastDurationMs)}
              </span>
            )}
          </div>

          {avgDurationMs > 0 ? (
            <>
              <div className="flex items-baseline gap-2 pt-0.5">
                <span className="text-sm font-extrabold text-white tabular-nums">
                  {batchesPerMin.toFixed(1)} lotes/min
                </span>
                <span className="text-[11px] font-semibold text-emerald-400 tabular-nums">
                  (~{skusPerMin} SKUs/min)
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Média:{' '}
                <strong className="text-zinc-200">{formatDurationShort(avgDurationMs)}</strong>/lote
                {etaMs > 0 && (
                  <>
                    {' '}
                    · Previsão restante:{' '}
                    <strong className="text-white">{formatDurationShort(etaMs)}</strong>
                  </>
                )}
              </p>
            </>
          ) : (
            <>
              <p className="pt-0.5 text-xs font-bold text-white">Medindo taxa no 1º lote...</p>
              <p className="text-[10px] text-zinc-400">
                Estimativa típica: ~2 a 5 lotes/min (~12s a 30s por lote).
              </p>
            </>
          )}
        </div>
      </div>

      {/* Lista Expansível da Ordem Exata da Fila */}
      {upcomingBatches.length > 0 && (
        <div className="border-t border-zinc-800/50 pt-2.5">
          <button
            type="button"
            onClick={() => setQueueListOpen((v) => !v)}
            className="cursor-pointer inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-700 dark:text-zinc-300 hover:text-[#9b111e] transition"
          >
            <ListOrdered className="h-3.5 w-3.5" />
            <span>
              {queueListOpen
                ? 'Ocultar ordem da fila'
                : `Ver ordem exata dos próximos ${Math.min(upcomingBatches.length, 8)} lotes na fila`}
            </span>
            {queueListOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {queueListOpen && (
            <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {upcomingBatches.slice(0, 8).map((item, idx) => (
                <div
                  key={item.batch.batchId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="inline-flex h-5 min-w-[1.6rem] shrink-0 items-center justify-center rounded-md bg-[#9b111e]/15 px-1 font-mono text-[10px] font-extrabold text-[#9b111e] dark:text-red-300">
                      #{idx + 1}
                    </span>
                    {item.brandName && (
                      <BrandAvatar
                        src={item.brandLogoUrl}
                        name={item.brandName}
                        sizeClass="h-3.5 w-3.5"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{item.batch.title}</p>
                      <p className="truncate text-[10px] text-zinc-400">
                        {item.brandName ? `${item.brandName} › ` : ''}
                        {item.subcategoryName}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                    {item.batch.targetCount}u
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
