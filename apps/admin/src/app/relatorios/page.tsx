'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { toast } from 'sonner';
import {
  BarChart3,
  Download,
  Printer,
  Factory,
  Layers,
  Database,
  Sparkles,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { ordersRepo, quotesRepo } from '@/lib/firestore/repository';
import { formatCurrency } from '@/lib/utils';

export default function ReportsBiPage() {
  const [period, setPeriod] = useState<'30d' | '90d' | 'ytd'>('30d');
  const [orders, setOrders] = useState<Array<{ total: number; manufacturer?: string; department?: string }>>([]);
  const [quotes, setQuotes] = useState<Array<{ estimatedTotal: number; status: string; department?: string }>>([]);

  useEffect(() => {
    const unsubOrders = ordersRepo.subscribe(
      (docs) =>
        setOrders(
          docs.map((o) => ({
            total: Number(o.total ?? 0),
            manufacturer: String(o.manufacturer || 'Diversos'),
            department: String(o.department || 'Geral'),
          }))
        ),
      () => setOrders([])
    );
    const unsubQuotes = quotesRepo.subscribe(
      (docs) =>
        setQuotes(
          docs.map((q) => ({
            estimatedTotal: Number(q.estimatedTotal ?? 0),
            status: String(q.status || 'submitted'),
            department: String(q.department || 'Geral'),
          }))
        ),
      () => setQuotes([])
    );
    return () => {
      unsubOrders();
      unsubQuotes();
    };
  }, []);

  const byManufacturer = useMemo(() => {
    const map = new Map<string, { name: string; revenue: number; margin: number; quotes: number }>();
    orders.forEach((o) => {
      const key = o.manufacturer || 'Diversos';
      const curr = map.get(key) || { name: key, revenue: 0, margin: 24, quotes: 0 };
      curr.revenue += o.total;
      curr.quotes += 1;
      map.set(key, curr);
    });
    return Array.from(map.values());
  }, [orders]);

  const byDepartment = useMemo(() => {
    const map = new Map<string, { name: string; quoted: number; converted: number }>();
    quotes.forEach((q) => {
      const key = q.department || 'Geral';
      const curr = map.get(key) || { name: key, quoted: 0, converted: 0 };
      curr.quoted += q.estimatedTotal;
      if (q.status === 'approved') curr.converted += q.estimatedTotal;
      map.set(key, curr);
    });
    return Array.from(map.values());
  }, [quotes]);

  const handleExportCsv = () => {
    if (byManufacturer.length === 0) {
      toast.info('Nenhum dado para exportar.');
      return;
    }
    const header = 'Fabricante,ReceitaBRL,MargemMediaPct,TotalRFQs\n';
    const body = byManufacturer
      .map((m) => `"${m.name}",${m.revenue},${m.margin},${m.quotes}`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `incomtec-bi-fabricantes-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Relatório BI exportado em CSV');
  };

  return (
    <AdminShell
      title="Relatórios Gerenciais"
      subtitle="Acompanhe vendas por fabricante, fechamento de cotações por departamento e margens"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            value={period}
            onChange={(val) => setPeriod(val as '30d' | '90d' | 'ytd')}
            clearable={false}
            searchable={false}
            options={[
              { value: '30d', label: 'Últimos 30 dias' },
              { value: '90d', label: 'Últimos 90 dias' },
              { value: 'ytd', label: 'Acumulado no Ano' },
            ]}
          />
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Planilha</span>
          </button>
          <button
            type="button"
            onClick={() => {
              toast.info('Preparando PDF consolidado...');
              window.print();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {byManufacturer.length === 0 && byDepartment.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Sem dados de relatório disponíveis no Firestore
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Os gráficos de vendas e conversão serão preenchidos automaticamente conforme pedidos e cotações forem registrados.
            </p>
          </div>
        ) : (
          <>
            {/* Gráficos BI */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {/* Cotado vs Convertido por Departamento */}
              <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-amber-400" />
                    Cotado × Convertido por Departamento
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Comparativo financeiro entre volume de RFQs recebidas e pedidos fechados
                  </p>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byDepartment} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                      <XAxis dataKey="department" stroke="#a1a1aa" fontSize={11} tickLine={false} />
                      <YAxis
                        stroke="#a1a1aa"
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(v) => `R$ ${(Number(v) / 1000).toFixed(0)}k`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#18181b',
                          borderColor: '#27272a',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                        formatter={(val: unknown) => formatCurrency(Number(val ?? 0))}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="cotado" name="Volume Cotado" fill="#f59e0b" radius={[5, 5, 0, 0]} />
                      <Bar dataKey="convertido" name="Convertido em Pedido" fill="#10b981" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Receita por Fabricante */}
              <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Factory className="w-4 h-4 text-amber-400" />
                    Faturamento por Fabricante Homologado
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Receita consolidada das principais marcas industriais do catálogo
                  </p>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={byManufacturer}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" horizontal={false} />
                      <XAxis
                        type="number"
                        stroke="#a1a1aa"
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(v) => `R$ ${(Number(v) / 1000).toFixed(0)}k`}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        stroke="#d4d4d8"
                        fontSize={11}
                        tickLine={false}
                        width={85}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#18181b',
                          borderColor: '#27272a',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                        formatter={(val: unknown) => [formatCurrency(Number(val ?? 0)), 'Receita']}
                      />
                      <Bar dataKey="revenue" fill="#f59e0b" radius={[0, 6, 6, 0]} barSize={22} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Grid de Cards de Rentabilidade por Fabricante */}
            <section className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-400" />
                  Matriz de Rentabilidade por Fabricante
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {byManufacturer.map((m) => (
                  <div
                    key={m.name}
                    className="bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800/80 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <h4 className="text-sm font-bold text-white tracking-tight">{m.name}</h4>
                      <span className="text-[11px] text-zinc-400 block mt-0.5">
                        {m.quotes} cotações processadas
                      </span>
                    </div>

                    <div className="pt-2 border-t border-zinc-800/70 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400">Receita:</span>
                        <span className="font-mono font-bold text-white">
                          {formatCurrency(m.revenue)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400">Margem Média:</span>
                        <span className="font-mono font-bold text-emerald-400">
                          {m.margin.toFixed(1)}%
                        </span>
                      </div>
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
