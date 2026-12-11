'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AdminShell } from '@/components/AdminShell';
import { FilterSelect } from '@/components/ui/FilterSelect';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Loader2,
  PauseCircle,
  Play,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { normalizePlanDoc } from '@/lib/catalog/categoryPlansService';
import type {
  AiCategoryPlan,
  PlanQueueLogEntry,
  PlanQueueLogEventType,
} from '@/types/ai/categoryPlan';
import { cn } from '@/lib/utils';

type LogFilterGroup = 'all' | 'success' | 'errors' | 'control';

const EVENT_CONFIG: Record<
  PlanQueueLogEventType,
  { label: string; badgeClass: string; group: LogFilterGroup }
> = {
  started: {
    label: 'Fila Iniciada',
    badgeClass: 'border border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    group: 'control',
  },
  paused: {
    label: 'Fila Pausada',
    badgeClass: 'border border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
    group: 'control',
  },
  step_success: {
    label: 'Lote Concluído',
    badgeClass:
      'border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    group: 'success',
  },
  step_partial: {
    label: 'Salvo c/ Alerta',
    badgeClass: 'border border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
    group: 'errors',
  },
  step_error: {
    label: 'Erro no Lote',
    badgeClass: 'bg-red-600 text-white',
    group: 'errors',
  },
  critical_pause: {
    label: 'Pausa Crítica',
    badgeClass: 'bg-red-700 text-white',
    group: 'errors',
  },
  completed: {
    label: 'Fila Finalizada',
    badgeClass: 'bg-emerald-600 text-white',
    group: 'control',
  },
};

function formatDateTime(ms: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDuration(ms?: number): string {
  if (!ms || ms <= 0) return '—';
  const sec = Math.max(1, Math.round(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  return `${min}m ${(sec % 60).toString().padStart(2, '0')}s`;
}

function BatchQueueLogsContent() {
  const params = useParams<{ id: string }>();
  const planId = useMemo(
    () => decodeURIComponent(String(params?.id || '')).trim(),
    [params]
  );

  const [plan, setPlan] = useState<AiCategoryPlan | null>(null);
  const [logs, setLogs] = useState<PlanQueueLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<LogFilterGroup>('all');
  const [runFilter, setRunFilter] = useState('all');

  useEffect(() => {
    if (!planId) {
      setLoading(false);
      return;
    }

    const colName = COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans';
    const unsubPlan = onSnapshot(doc(db, colName, planId), (snap) => {
      if (snap.exists()) {
        setPlan(normalizePlanDoc(snap.id, snap.data() as Record<string, unknown>));
      } else {
        setPlan(null);
      }
    });

    const logsQ = query(
      collection(db, colName, planId, 'queue_logs'),
      orderBy('createdAtMs', 'desc'),
      limit(300)
    );
    const unsubLogs = onSnapshot(
      logsQ,
      (snap) => {
        const items: PlanQueueLogEntry[] = snap.docs.map((d) => {
          const r = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            planId: String(r.planId || planId),
            runId: String(r.runId || ''),
            eventType: (r.eventType as PlanQueueLogEventType) || 'step_success',
            stepIndex: typeof r.stepIndex === 'number' ? r.stepIndex : undefined,
            batchId: typeof r.batchId === 'string' ? r.batchId : undefined,
            batchTitle: typeof r.batchTitle === 'string' ? r.batchTitle : undefined,
            brandName: typeof r.brandName === 'string' ? r.brandName : undefined,
            subcategoryName:
              typeof r.subcategoryName === 'string' ? r.subcategoryName : undefined,
            subcollectionName:
              typeof r.subcollectionName === 'string' ? r.subcollectionName : undefined,
            model: typeof r.model === 'string' ? r.model : undefined,
            targetCount: typeof r.targetCount === 'number' ? r.targetCount : undefined,
            createdCount: typeof r.createdCount === 'number' ? r.createdCount : undefined,
            durationMs: typeof r.durationMs === 'number' ? r.durationMs : undefined,
            message: String(r.message || ''),
            errorDetails: typeof r.errorDetails === 'string' ? r.errorDetails : undefined,
            createdAtMs: Number(r.createdAtMs) || 0,
          };
        });
        setLogs(items);
        setLoading(false);
      },
      () => setLoading(false)
    );

    return () => {
      unsubPlan();
      unsubLogs();
    };
  }, [planId]);

  const runOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: Array<{ value: string; label: string }> = [];
    for (const l of logs) {
      if (!l.runId || seen.has(l.runId)) continue;
      seen.add(l.runId);
      opts.push({
        value: l.runId,
        label: `Execução ${l.runId.slice(0, 8)} (${formatDateTime(l.createdAtMs)})`,
      });
    }
    return opts;
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((l) => {
      if (runFilter !== 'all' && l.runId !== runFilter) return false;
      const cfg = EVENT_CONFIG[l.eventType] || EVENT_CONFIG.step_success;
      if (groupFilter !== 'all' && cfg.group !== groupFilter) return false;
      if (!q) return true;
      return (
        (l.batchTitle || '').toLowerCase().includes(q) ||
        (l.brandName || '').toLowerCase().includes(q) ||
        (l.subcategoryName || '').toLowerCase().includes(q) ||
        l.message.toLowerCase().includes(q) ||
        (l.errorDetails || '').toLowerCase().includes(q)
      );
    });
  }, [logs, runFilter, groupFilter, searchQuery]);

  const metrics = useMemo(() => {
    let successCount = 0;
    let errorCount = 0;
    let totalSkus = 0;
    let durationSum = 0;
    let durationCount = 0;

    for (const l of logs) {
      if (l.eventType === 'step_success') successCount += 1;
      if (
        l.eventType === 'step_error' ||
        l.eventType === 'step_partial' ||
        l.eventType === 'critical_pause'
      ) {
        errorCount += 1;
      }
      totalSkus += l.createdCount || 0;
      if (l.durationMs && l.durationMs > 0) {
        durationSum += l.durationMs;
        durationCount += 1;
      }
    }

    return {
      totalEvents: logs.length,
      successCount,
      errorCount,
      totalSkus,
      avgDurationMs: durationCount > 0 ? Math.round(durationSum / durationCount) : 0,
    };
  }, [logs]);

  const handleExportCsv = () => {
    if (filteredLogs.length === 0) return;
    const headers = [
      'DataHora',
      'Evento',
      'ExecucaoID',
      'Marca',
      'Subcategoria',
      'Lote',
      'SKUsCriados',
      'DuracaoMs',
      'Modelo',
      'Mensagem',
      'Erro',
    ];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredLogs.map((l) =>
      [
        formatDateTime(l.createdAtMs),
        EVENT_CONFIG[l.eventType]?.label || l.eventType,
        l.runId,
        l.brandName || '',
        l.subcategoryName || '',
        l.batchTitle || '',
        l.createdCount ?? 0,
        l.durationMs ?? 0,
        l.model || '',
        l.message,
        l.errorDetails || '',
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `logs-fila-${plan?.categoryName || planId}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell title={`Logs da Fila${plan ? `: ${plan.categoryName}` : ''}`}>
      <div className="mx-auto max-w-[1440px] space-y-5 p-4 md:p-6">
        {/* Trilha de Rota Limpa */}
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
          <Link
            href={`/catalogo/importacao/lotes/${encodeURIComponent(planId)}`}
            className="font-medium transition hover:text-white"
          >
            {plan?.categoryName || 'Trabalho'}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
          <span className="font-bold text-white">Registros da Fila</span>
        </nav>

        {/* Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-600/30 bg-[#9b111e]/10 text-[#9b111e]">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold text-white md:text-xl">
                  Registros de Execução em Fila
                </h1>
                {plan?.queueState === 'running' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9b111e] px-2.5 py-0.5 text-[10px] font-bold text-white">
                    <span className="h-1.5 w-1.5 animate-ping rounded-full bg-white" />
                    AO VIVO NO SERVIDOR
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400">
                Auditoria detalhada de cada passo da fila, duração, SKUs gravados e pausas
                críticas para <strong>{plan?.categoryName || planId}</strong>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/catalogo/importacao/lotes/${encodeURIComponent(planId)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Voltar ao Trabalho</span>
            </Link>
            <button
              type="button"
              disabled={filteredLogs.length === 0}
              onClick={handleExportCsv}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#9b111e] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#7d0d18] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Eventos Registrados
            </p>
            <p className="mt-1 text-2xl font-extrabold text-white tabular-nums">
              {metrics.totalEvents}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Lotes Concluídos
            </p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {metrics.successCount}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Erros & Pausas Críticas
            </p>
            <p className="mt-1 text-2xl font-extrabold text-red-600 dark:text-red-400 tabular-nums">
              {metrics.errorCount}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              SKUs Gravados / Média
            </p>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-white tabular-nums">
                {metrics.totalSkus}
              </span>
              <span className="text-[11px] text-zinc-400">
                Média {formatDuration(metrics.avgDurationMs)}
              </span>
            </div>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por lote, marca, mensagem ou erro..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              value={runFilter}
              onChange={setRunFilter}
              allLabel="Todas as Execuções"
              searchable
              options={runOptions}
            />

            <div className="inline-flex items-center rounded-xl border border-zinc-800 bg-zinc-900 p-1 text-xs font-semibold">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'success', label: 'Sucessos' },
                  { id: 'errors', label: 'Erros & Pausas' },
                  { id: 'control', label: 'Controle' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGroupFilter(tab.id)}
                  className={cn(
                    'cursor-pointer rounded-lg px-3 py-1.5 transition',
                    groupFilter === tab.id
                      ? 'bg-[#9b111e] text-white'
                      : 'text-zinc-400 hover:text-white'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Lista de Registros */}
        {loading ? (
          <div className="flex min-h-[220px] items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#9b111e]" />
            <span>Carregando logs da fila...</span>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950 p-10 text-center text-xs text-zinc-400">
            <Clock className="mx-auto mb-2 h-8 w-8 text-zinc-600" />
            <p className="text-sm font-bold text-white">Nenhum registro encontrado ainda</p>
            <p className="mt-1">
              Os eventos detalhados aparecerão automaticamente aqui quando a fila no servidor for
              executada.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredLogs.map((log) => {
              const cfg = EVENT_CONFIG[log.eventType] || EVENT_CONFIG.step_success;
              return (
                <div
                  key={log.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold',
                          cfg.badgeClass
                        )}
                      >
                        {log.eventType === 'step_success' && <CheckCircle2 className="h-3 w-3" />}
                        {log.eventType === 'started' && <Play className="h-3 w-3" />}
                        {log.eventType === 'paused' && <PauseCircle className="h-3 w-3" />}
                        {log.eventType === 'critical_pause' && <ShieldAlert className="h-3 w-3" />}
                        {log.eventType === 'step_error' && <AlertTriangle className="h-3 w-3" />}
                        <span>{cfg.label}</span>
                      </span>

                      {log.brandName && (
                        <span className="rounded-md border border-red-600/30 bg-[#9b111e]/10 px-2 py-0.5 text-[10px] font-bold text-zinc-900 dark:text-red-200">
                          {log.brandName}
                        </span>
                      )}

                      {log.batchTitle && (
                        <span className="text-xs font-bold text-white">{log.batchTitle}</span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-zinc-400">
                      {typeof log.createdCount === 'number' && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          +{log.createdCount} SKUs
                        </span>
                      )}
                      {log.durationMs && <span>{formatDuration(log.durationMs)}</span>}
                      {log.model && <span>{log.model}</span>}
                      <span>{formatDateTime(log.createdAtMs)}</span>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-300">{log.message}</p>

                  {(log.subcategoryName || log.runId) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-500">
                      <span>
                        {log.subcategoryName ? `${log.subcategoryName}` : ''}
                        {log.subcollectionName ? ` › ${log.subcollectionName}` : ''}
                      </span>
                      <span className="font-mono">Run: {log.runId.slice(0, 12)}</span>
                    </div>
                  )}

                  {log.errorDetails && (
                    <div className="rounded-xl border border-red-600/35 bg-red-600/10 p-2.5 font-mono text-[11px] text-zinc-900 dark:text-red-200 break-words">
                      {log.errorDetails}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}

export default function CatalogoImportacaoLoteLogsPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="Logs da Fila">
          <div className="flex min-h-[50vh] items-center justify-center gap-2 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#9b111e]" />
            <span>Carregando registros...</span>
          </div>
        </AdminShell>
      }
    >
      <BatchQueueLogsContent />
    </Suspense>
  );
}
