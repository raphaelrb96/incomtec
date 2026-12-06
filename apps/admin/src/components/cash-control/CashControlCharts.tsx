'use client';

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { Activity, Layers, PieChart as PieIcon, BarChart3 } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { formatCurrency } from '@/lib/utils';

interface TimelinePoint {
  key: string;
  label: string;
  entradas: number;
  saidasPagas: number;
  saldoLiquido: number;
  investimentos: number;
  despesas: number;
}

interface PiePoint {
  key: string;
  name: string;
  fullName: string;
  value: number;
  percent: number;
  color: string;
}

interface DrePoint {
  name: string;
  value: number;
  fill: string;
}

interface CashControlChartsProps {
  timelineData: TimelinePoint[];
  pieData: PiePoint[];
  consolidatedDreData: DrePoint[];
}

function formatCompactBrl(v: number) {
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}R$ ${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}R$ ${(abs / 1_000).toFixed(0)}k`;
  return `${sign}R$ ${abs}`;
}

export function CashControlCharts({
  timelineData,
  pieData,
  consolidatedDreData,
}: CashControlChartsProps) {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const gridStroke = isLight ? '#e4e4e7' : '#27272a';
  const axisStroke = '#71717a';
  const tooltipStyle = {
    backgroundColor: isLight ? '#ffffff' : '#18181b',
    borderColor: isLight ? '#d4d4d8' : '#27272a',
    color: isLight ? '#18181b' : '#f4f4f5',
    borderRadius: '10px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-5">
      {/* Gráfico 1: Tração Real de Caixa (AreaChart Full-Width) */}
      <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-amber-400" />
            Tração Real de Caixa: Entradas × Saídas Pagas × Saldo
          </h3>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Evolução temporal do dinheiro que efetivamente entrou e saiu do caixa no período
          </p>
        </div>

        {timelineData.length === 0 ? (
          <div className="h-64 flex items-center justify-center border border-dashed border-zinc-800 rounded-lg text-xs text-zinc-500">
            Sem movimentações registradas no período selecionado.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timelineData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradEntradas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradSaidas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradSaldo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" stroke={axisStroke} fontSize={11} tickLine={false} />
                <YAxis
                  stroke={axisStroke}
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={formatCompactBrl}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown) => formatCurrency(Number(value ?? 0))}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <ReferenceLine y={0} stroke="#52525b" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="entradas"
                  name="Entradas em Caixa"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#gradEntradas)"
                />
                <Area
                  type="monotone"
                  dataKey="saidasPagas"
                  name="Saídas Pagas"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  fill="url(#gradSaidas)"
                />
                <Area
                  type="monotone"
                  dataKey="saldoLiquido"
                  name="Saldo do Período"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  fill="url(#gradSaldo)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Gráfico 2: Balanço de Saídas (Investimentos vs Despesas Estruturais) */}
      <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-400" />
            Balanço de Saídas: Investimentos (OCs/Marketing) × Despesas Estruturais
          </h3>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Distribuição temporal entre compras/crescimento e gastos operacionais fixos ou variáveis
          </p>
        </div>

        {timelineData.length === 0 ? (
          <div className="h-60 flex items-center justify-center border border-dashed border-zinc-800 rounded-lg text-xs text-zinc-500">
            Sem saídas manuais registradas no período.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timelineData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" stroke={axisStroke} fontSize={11} tickLine={false} />
                <YAxis
                  stroke={axisStroke}
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={formatCompactBrl}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown) => formatCurrency(Number(value ?? 0))}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="investimentos"
                  name="Investimentos (OCs + Ads)"
                  fill="#3b82f6"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="despesas"
                  name="Despesas Estruturais"
                  fill="#f43f5e"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Linha Inferior: 2 Gráficos lado a lado */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Gráfico 3: Composição de Saídas por Categoria */}
        <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-amber-400" />
              Composição de Saídas por Categoria
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Participação percentual das 11 categorias de saída no período
            </p>
          </div>

          {pieData.length === 0 ? (
            <div className="h-64 flex items-center justify-center border border-dashed border-zinc-800 rounded-lg text-xs text-zinc-500">
              Nenhuma saída registrada para compor o gráfico.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={84}
                      paddingAngle={2}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: unknown, _name, item) => [
                        `${formatCurrency(Number(val ?? 0))} (${item?.payload?.percent ?? 0}%)`,
                        item?.payload?.fullName || '',
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {pieData.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 text-xs py-1 border-b border-zinc-800/60"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate text-zinc-300">{item.name}</span>
                    </div>
                    <div className="font-mono text-[11px] text-zinc-200 shrink-0">
                      {item.percent}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Gráfico 4: Consolidado Caixa + DRE */}
        <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              Consolidado do Período (Caixa & Resultado)
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Visão lado a lado dos 5 grandes blocos financeiros do período
            </p>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={consolidatedDreData}
                margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="name" stroke={axisStroke} fontSize={11} tickLine={false} />
                <YAxis
                  stroke={axisStroke}
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={formatCompactBrl}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown) => formatCurrency(Number(value ?? 0))}
                />
                <ReferenceLine y={0} stroke="#52525b" />
                <Bar dataKey="value" name="Valor (R$)" radius={[6, 6, 0, 0]}>
                  {consolidatedDreData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
