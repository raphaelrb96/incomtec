'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Receipt,
  RefreshCw,
  Download,
  Calendar,
  Coins,
  Cpu,
  Layers,
  Database,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { PeriodFilterBar } from '@/components/cash-control/PeriodFilterBar';
import type { DateRangeFilter } from '@/lib/cash-control/engine';
import { computeAiAnalytics, fetchAiUsageLogs } from '@/lib/ai-telemetry/queries';
import { getBrlCostRange } from '@/lib/ai-telemetry/pricing';
import type { AiUsageLog } from '@/types/ai';
import { cn } from '@/lib/utils';

function getRangeBounds(filter: DateRangeFilter): { startIso: string; endIso: string } {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  switch (filter.preset) {
    case 'today':
      break;
    case 'yesterday':
      start.setDate(start.getDate() - 1);
      end.setDate(end.getDate() - 1);
      break;
    case '7d':
      start.setDate(start.getDate() - 6);
      break;
    case 'this_month':
      start.setDate(1);
      break;
    case '30d':
      start.setDate(start.getDate() - 29);
      break;
    case '90d':
      start.setDate(start.getDate() - 89);
      break;
    case '1y':
      start.setFullYear(start.getFullYear() - 1);
      break;
    case 'custom':
      if (filter.customStart) {
        return {
          startIso: `${filter.customStart}T00:00:00.000Z`,
          endIso: `${filter.customEnd || filter.customStart}T23:59:59.999Z`,
        };
      }
      break;
  }
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

export default function AiFullStatementPage() {
  const [logs, setLogs] = useState<AiUsageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodFilter, setPeriodFilter] = useState<DateRangeFilter>({ preset: '90d' });

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchAiUsageLogs(500);
      setLogs(data);
    } catch (err) {
      console.error('Erro ao carregar extrato completo de IA:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filteredLogs = useMemo(() => {
    const { startIso, endIso } = getRangeBounds(periodFilter);
    return logs.filter((l) => l.timestampIso >= startIso && l.timestampIso <= endIso);
  }, [logs, periodFilter]);

  const summary = useMemo(() => computeAiAnalytics(filteredLogs), [filteredLogs]);
  const totalRange = useMemo(() => getBrlCostRange(summary.totalCostBrl), [summary.totalCostBrl]);
  const avgRange = useMemo(() => getBrlCostRange(summary.avgCostBrl), [summary.avgCostBrl]);

  const exportCsv = () => {
    const headers = [
      'DataHora',
      'Plataforma',
      'Modelo',
      'Tipo',
      'Funcao',
      'Status',
      'TokensTotal',
      'LatenciaMs',
      'CustoUSD',
      'CustoBRL',
    ];
    const rows = filteredLogs.map((l) => [
      l.timestampIso,
      l.provider,
      l.model,
      l.category,
      l.feature,
      l.status,
      l.tokens?.total ?? 0,
      l.latencyMs,
      l.costUsd.toFixed(6),
      l.costBrl.toFixed(6),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `extrato-completo-ia-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell
      title="Extrato Completo de IA"
      subtitle="Visão detalhada de faturamento, médias e consumo consolidado por mês, dia e função"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <PeriodFilterBar value={periodFilter} onChange={setPeriodFilter} />
          <button
            onClick={exportCsv}
            disabled={filteredLogs.length === 0}
            className="cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 transition disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
          <button
            onClick={() => void loadData()}
            disabled={loading}
            className="cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400 transition disabled:opacity-50"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Atualizar
          </button>
        </div>
      }
    >
      <div className="space-y-6 max-w-[1600px] mx-auto">
        {loading ? (
          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-12 text-center text-xs text-zinc-400">
            Carregando extrato completo...
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950 p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">Sem movimentações no período</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Ajuste o filtro de período ou realize chamadas de IA na plataforma para gerar o extrato.
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-2.5 text-[11px] text-amber-200/90">
              <strong>Referência Cambial:</strong> Os valores em <strong>USD</strong> representam a medição exata da API. Os valores em <strong>BRL</strong> exibem faixa aproximada de <strong>±30%</strong> (mín.–máx.) para cobrir oscilação do dólar, IOF e encargos.
            </div>

            {/* Resumo Consolidado */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Total Estimado no Período</span>
                  <Coins className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-white">
                  ~ R$ {totalRange.base.toFixed(2)}
                </div>
                <div className="mt-1 font-mono text-[11px] text-emerald-400/90">
                  Faixa: R$ {totalRange.min.toFixed(2)} – R$ {totalRange.max.toFixed(2)}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                  Exato API: US$ {summary.totalCostUsd.toFixed(4)} · {summary.totalCalls} chamadas
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Média por Chamada</span>
                  <Receipt className="h-4 w-4 text-amber-400" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-white">
                  ~ R$ {avgRange.base.toFixed(4)}
                </div>
                <div className="mt-1 font-mono text-[11px] text-amber-300/90">
                  Faixa: R$ {avgRange.min.toFixed(4)} – R$ {avgRange.max.toFixed(4)}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                  Exato API: US$ {summary.avgCostUsd.toFixed(5)} por execução
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Volume de Tokens</span>
                  <Cpu className="h-4 w-4 text-amber-400" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-white">
                  {summary.totalTokens.toLocaleString('pt-BR')}
                </div>
                <div className="mt-1 text-[11px] text-zinc-500">
                  Latência média: {(summary.avgLatencyMs / 1000).toFixed(2)}s
                </div>
              </div>
            </div>

            {/* Extrato Mensal em Cards */}
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Calendar className="h-4 w-4 text-amber-400" />
                Consolidado Mensal
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {summary.byMonth.map((m) => (
                  <div
                    key={m.month}
                    className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5">
                      <span className="font-mono text-sm font-bold text-white">{m.month}</span>
                      <span className="font-mono text-sm font-bold text-emerald-400">
                        R$ {m.costBrl.toFixed(2)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-[11px] text-zinc-500">Chamadas</span>
                        <div className="font-mono font-semibold text-zinc-200">{m.calls}</div>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500">Tokens</span>
                        <div className="font-mono font-semibold text-zinc-200">
                          {m.tokens.toLocaleString('pt-BR')}
                        </div>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500">Custo Médio</span>
                        <div className="font-mono text-zinc-300">R$ {m.avgCostBrl.toFixed(4)}</div>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500">Total USD</span>
                        <div className="font-mono text-zinc-400">US$ {m.costUsd.toFixed(4)}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Extrato por Função/Tipo em Cards */}
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Layers className="h-4 w-4 text-emerald-400" />
                Detalhamento por Função / Tipo
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {summary.byCategory.map((c) => (
                  <div
                    key={c.category}
                    className="rounded-xl border border-zinc-800/90 bg-zinc-950 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-[10px] font-bold uppercase text-zinc-300">
                        {c.category}
                      </span>
                      <span className="font-mono text-xs font-bold text-emerald-400">
                        R$ {c.costBrl.toFixed(2)}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 font-mono">
                      {c.calls} chamadas · {c.tokens.toLocaleString('pt-BR')} tokens
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Extrato Diário em Lista de Cards */}
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-white">Extrato Diário</h2>
              <div className="space-y-2.5">
                {[...summary.byDay].reverse().map((d) => (
                  <div
                    key={d.date}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800/90 bg-zinc-950 px-4 py-3 text-xs hover:border-zinc-700/80 transition"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-white">{d.date}</span>
                      <span className="text-zinc-400 font-mono">
                        {d.calls} chamadas · {d.tokens.toLocaleString('pt-BR')} tokens
                      </span>
                    </div>
                    <div className="flex items-center gap-4 font-mono">
                      <span className="text-zinc-400">US$ {d.costUsd.toFixed(4)}</span>
                      <span className="font-bold text-emerald-400">
                        R$ {d.costBrl.toFixed(4)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}
