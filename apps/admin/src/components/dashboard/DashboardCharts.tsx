'use client';

import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { TrendingUp, Factory, BarChart3 } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { formatCurrency, cn } from '@/lib/utils';

export interface SalesPoint {
  date: string;
  faturado: number;
  cotado: number;
  pedidos: number;
}

export interface SegmentPoint {
  segment: string;
  cotacoes: number;
  valor: number;
}

interface DashboardChartsProps {
  salesTimeline: SalesPoint[];
  quotesBySegment: SegmentPoint[];
}

const SEGMENT_COLORS = ['#f59e0b', '#ea580c', '#fbbf24', '#10b981', '#a1a1aa'];

function formatCompactCurrency(value: number) {
  if (value >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `R$ ${(value / 1_000).toFixed(0)}k`;
  return `R$ ${value}`;
}

export function DashboardCharts({ salesTimeline, quotesBySegment }: DashboardChartsProps) {
  const [seriesFilter, setSeriesFilter] = useState<'both' | 'faturado' | 'cotado'>('both');
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const gridStroke = isLight ? '#e4e4e7' : '#27272a';
  const axisStroke = isLight ? '#71717a' : '#71717a';
  const categoryStroke = isLight ? '#3f3f46' : '#d4d4d8';
  const tooltipBg = isLight ? '#ffffff' : '#18181b';
  const tooltipBorder = isLight ? '#d4d4d8' : '#27272a';
  const tooltipColor = isLight ? '#18181b' : '#f4f4f5';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
      {/* AreaChart: Faturamento vs Valor Cotado (Últimos 30 dias) */}
      <div className="xl:col-span-2 bg-zinc-950 rounded-xl border border-zinc-800/90 p-5 flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-400" />
              Evolução Comercial: Faturado vs. Cotado
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Comparativo diário entre volume de propostas emitidas e receita efetivamente faturada
            </p>
          </div>

          <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-[11px] font-semibold">
            {(
              [
                { id: 'both', label: 'Ambos' },
                { id: 'faturado', label: 'Faturado' },
                { id: 'cotado', label: 'Cotado' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSeriesFilter(opt.id)}
                className={cn(
                  'px-2.5 py-1 rounded-md transition cursor-pointer',
                  seriesFilter === opt.id
                    ? 'bg-zinc-800 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-200'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {salesTimeline.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-zinc-800 rounded-lg bg-zinc-900/30 p-6">
            <BarChart3 className="w-8 h-8 text-zinc-600 mb-2" />
            <p className="text-xs font-semibold text-zinc-300">Sem série histórica registrada</p>
            <p className="text-[11px] text-zinc-500 mt-1 max-w-xs">
              Os dados de faturamento e cotações aparecerão aqui assim que o sistema registrar
              movimentações ou o Modo Demonstração for ativado.
            </p>
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={salesTimeline}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="gradFaturado" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradCotado" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke={axisStroke}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke={axisStroke}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={formatCompactCurrency}
                  width={68}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: tooltipColor,
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25)',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    formatCurrency(Number(value ?? 0)),
                    name === 'faturado' ? 'Faturado' : 'Volume Cotado',
                  ]}
                  labelStyle={{ color: isLight ? '#52525b' : '#a1a1aa', fontWeight: 700, marginBottom: 4 }}
                />
                {(seriesFilter === 'both' || seriesFilter === 'cotado') && (
                  <Area
                    type="monotone"
                    dataKey="cotado"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gradCotado)"
                  />
                )}
                {(seriesFilter === 'both' || seriesFilter === 'faturado') && (
                  <Area
                    type="monotone"
                    dataKey="faturado"
                    stroke="#10b981"
                    strokeWidth={2.2}
                    fillOpacity={1}
                    fill="url(#gradFaturado)"
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* BarChart: Cotações por Segmento Industrial */}
      <div className="bg-zinc-950 rounded-xl border border-zinc-800/90 p-5 flex flex-col justify-between">
        <div className="mb-5">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Factory className="w-4 h-4 text-amber-400" />
            Demanda por Setor Industrial
          </h3>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Quantidade de cotações distribuída por segmento de atuação
          </p>
        </div>

        {quotesBySegment.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-zinc-800 rounded-lg bg-zinc-900/30 p-6">
            <Factory className="w-8 h-8 text-zinc-600 mb-2" />
            <p className="text-xs font-semibold text-zinc-300">Sem segmentos contabilizados</p>
            <p className="text-[11px] text-zinc-500 mt-1">
              Aguardando cotações de empresas cadastradas.
            </p>
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={quotesBySegment}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis
                  type="number"
                  stroke={axisStroke}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="segment"
                  stroke={categoryStroke}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  width={88}
                />
                <Tooltip
                  cursor={{ fill: isLight ? '#f1f5f9' : '#18181b' }}
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: tooltipColor,
                  }}
                  formatter={(value: unknown) => [`${value} cotações`, 'Total de Cotações']}
                />
                <Bar dataKey="cotacoes" radius={[0, 6, 6, 0]} barSize={20}>
                  {quotesBySegment.map((_, idx) => (
                    <Cell
                      key={`cell-${idx}`}
                      fill={SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
