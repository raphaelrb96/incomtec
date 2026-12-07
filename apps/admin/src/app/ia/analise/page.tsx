'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import Link from 'next/link';
import {
  RefreshCw,
  Download,
  Coins,
  Cpu,
  Clock,
  CheckCircle2,
  Receipt,
  ArrowRight,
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

export default function AiAnalysisPage() {
  const [logs, setLogs] = useState<AiUsageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodFilter, setPeriodFilter] = useState<DateRangeFilter>({ preset: '30d' });

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchAiUsageLogs(500);
      setLogs(data);
    } catch (err) {
      console.error('Erro ao carregar análise de IA:', err);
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
    a.download = `extrato-ia-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell
      title="Análise & Extrato de IA"
      subtitle="Custo total, custo médio, desempenho por função e extrato histórico mensal de uso"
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
      <div className="space-y-5 max-w-[1600px] mx-auto">
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-2.5 text-[11px] text-amber-200/90">
          <strong>Referência Cambial:</strong> Os valores em <strong>USD</strong> refletem o consumo exato de tokens na API. Os valores em <strong>BRL</strong> exibem margem de <strong>±30%</strong> (mín.–máx.) devido à oscilação do dólar, IOF e taxas de fatura.
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Custo Total Estimado</span>
              <Coins className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white font-mono">
              ~ R$ {totalRange.base.toFixed(2)}
            </div>
            <div className="mt-1 text-[11px] text-emerald-400/90 font-mono">
              Faixa: R$ {totalRange.min.toFixed(2)} – R$ {totalRange.max.toFixed(2)}
            </div>
            <div className="mt-0.5 text-[10px] text-zinc-500 font-mono">
              Exato API: US$ {summary.totalCostUsd.toFixed(4)} ({summary.totalCalls} chamadas)
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Custo Médio / Chamada</span>
              <Coins className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white font-mono">
              ~ R$ {avgRange.base.toFixed(4)}
            </div>
            <div className="mt-1 text-[11px] text-amber-300/90 font-mono">
              Faixa: R$ {avgRange.min.toFixed(4)} – R$ {avgRange.max.toFixed(4)}
            </div>
            <div className="mt-0.5 text-[10px] text-zinc-500 font-mono">
              Exato API: US$ {summary.avgCostUsd.toFixed(5)} por execução
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Total de Tokens</span>
              <Cpu className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white font-mono">
              {summary.totalTokens.toLocaleString('pt-BR')}
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">
              Entrada + Saída + Thinking
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Latência Média & Sucesso</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-white font-mono">
                {(summary.avgLatencyMs / 1000).toFixed(2)}s
              </span>
              <span className="text-xs font-semibold text-emerald-400">
                ({summary.successRate.toFixed(1)}% OK)
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1 text-[11px] text-zinc-500">
              <Clock className="h-3 w-3" /> {summary.errorCalls} erros registrados
            </div>
          </div>
        </div>

        {/* Gráficos */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5">
            <h2 className="mb-4 text-sm font-bold text-white">
              Evolução Diária de Gastos (R$)
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.byDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#a1a1aa' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#a1a1aa' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#09090b',
                      borderColor: '#27272a',
                      color: '#f4f4f5',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="costBrl" name="Custo (R$)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5">
            <h2 className="mb-4 text-sm font-bold text-white">
              Custo por Função / Tipo (R$)
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.byCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#a1a1aa' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#a1a1aa' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#09090b',
                      borderColor: '#27272a',
                      color: '#f4f4f5',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="costBrl" name="Custo (R$)" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Extrato Histórico de Usos — Atalho para Página Dedicada */}
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-bold text-white">
                Extrato Histórico de Usos
              </h2>
            </div>
            <p className="text-xs text-zinc-400">
              {summary.byMonth.length > 0
                ? `${summary.byMonth.length} mês(es) consolidado(s) no período · Total de R$ ${summary.totalCostBrl.toFixed(2)} (US$ ${summary.totalCostUsd.toFixed(4)}).`
                : 'Consulte o detalhamento mensal, diário e por função na página dedicada de extrato.'}
            </p>
          </div>
          <Link
            href="/ia/extrato"
            className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-amber-400 transition shrink-0"
          >
            Abrir Extrato Completo
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </AdminShell>
  );
}
