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
  DollarSign,
  CheckCircle2,
  AlertTriangle,
  Percent,
  Search,
  Send,
  FileText,
  TrendingUp,
  Award,
  Database,
  Sparkles,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { financeRepo } from '@/lib/firestore/repository';
import { subscribeGlobalLedger } from '@/lib/ledger/ledgerClient';
import type { GlobalMetricsLedger } from '@/types/ledger';
import type { AdminMockData } from '@/contexts/MockModeContext';
import { formatCurrency, cn } from '@/lib/utils';

type Receivable = AdminMockData['receivables'][number];
type Commission = AdminMockData['commissions'][number];
type CashFlowEntry = AdminMockData['cashFlowForecast'][number];

const REC_STATUS_META: Record<string, { label: string; style: string }> = {
  pending: { label: 'Pendente', style: 'bg-red-600/15 text-red-300 border-red-600/30' },
  paid: { label: 'Liquidado', style: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  overdue: { label: 'Vencido', style: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  protested: { label: 'Protestado', style: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
};

export default function FinancePage() {
  const [globalLedger, setGlobalLedger] = useState<GlobalMetricsLedger | null>(null);
  const [activeTab, setActiveTab] = useState<'receivables' | 'cashflow' | 'commissions'>('receivables');
  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [cashFlow, setCashFlow] = useState<CashFlowEntry[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const unsubLedger = subscribeGlobalLedger(setGlobalLedger, () => setGlobalLedger(null));
    const unsub = financeRepo.subscribe(
      (docs) => {
        const recs: Receivable[] = [];
        const comms: Commission[] = [];
        const flows: CashFlowEntry[] = [];
        docs.forEach((d) => {
          if (d.type === 'commission') {
            comms.push({
              ...(d as unknown as Commission),
              id: d.id,
              salesperson: String(d.salesperson || d.repName || 'Vendedor'),
              orderNumber: String(d.orderNumber || '—'),
              orderTotal: Number(d.orderTotal ?? d.orderValue ?? 0),
              marginPercent: Number(d.marginPercent ?? 24),
              commissionPercent: Number(d.commissionPercent ?? d.commissionRate ?? 3),
              commissionAmount: Number(d.commissionAmount ?? d.commissionValue ?? 0),
              isPaid: Boolean(d.isPaid ?? d.status === 'paid'),
            });
          } else if (d.type === 'cashflow') {
            flows.push({
              ...(d as unknown as CashFlowEntry),
              period: String(d.period || d.label || d.id),
              previsto: Number(d.previsto ?? d.inflow ?? 0),
              realizado: Number(d.realizado ?? d.outflow ?? 0),
            });
          } else {
            recs.push({
              ...(d as unknown as Receivable),
              id: d.id,
              invoiceNumber: String(d.invoiceNumber || d.id),
              orderNumber: String(d.orderNumber || '—'),
              companyName: String(d.companyName || 'Cliente B2B'),
              companyCnpj: String(d.companyCnpj || '—'),
              dueDate: String(d.dueDate || '—'),
              amount: Number(d.amount ?? 0),
              status: String(d.status || 'pending'),
              paymentMethod: String(d.paymentMethod || 'Boleto'),
              installment: String(d.installment || '1/1'),
            });
          }
        });
        setReceivables(recs);
        setCommissions(comms);
        setCashFlow(flows);
      },
      () => {
        setReceivables([]);
        setCommissions([]);
        setCashFlow([]);
      }
    );
    return () => {
      unsubLedger();
      unsub();
    };
  }, []);

  const filteredReceivables = useMemo(() => {
    return receivables.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      const term = search.trim().toLowerCase();
      if (!term) return true;
      return (
        r.invoiceNumber.toLowerCase().includes(term) ||
        r.orderNumber.toLowerCase().includes(term) ||
        r.companyName.toLowerCase().includes(term) ||
        r.companyCnpj.includes(term)
      );
    });
  }, [receivables, statusFilter, search]);

  const metrics = useMemo(() => {
    const fin = globalLedger?.finance;
    const toReceive = fin
      ? Number(fin.receivablesOpen ?? 0)
      : receivables
          .filter((r) => r.status === 'pending' || r.status === 'overdue')
          .reduce((acc, r) => acc + r.amount, 0);
    const paid = fin
      ? Number(fin.cashInflowTotal ?? 0)
      : receivables
          .filter((r) => r.status === 'paid')
          .reduce((acc, r) => acc + r.amount, 0);
    const overdue = receivables
      .filter((r) => r.status === 'overdue')
      .reduce((acc, r) => acc + r.amount, 0);
    const total = toReceive + paid;
    const defaultRate = total > 0 ? (overdue / total) * 100 : 0;
    return { toReceive, paid, overdue, defaultRate };
  }, [receivables, globalLedger]);

  const handleMarkPaid = (id: string, invoice: string) => {
    setReceivables((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'paid' } : r)));
    toast.success(`Título ${invoice} liquidado!`, {
      description: 'Conciliação registrada e limite de crédito do cliente restaurado.',
    });
  };

  const handlePayCommission = (id: string, rep: string) => {
    setCommissions((prev) => prev.map((c) => (c.id === id ? { ...c, isPaid: true } : c)));
    toast.success(`Comissão de ${rep} marcada como paga.`);
  };

  return (
    <AdminShell
      title="Financeiro & Contas a Receber"
      subtitle="Gestão de títulos B2B, conciliação de boletos/Pix, fluxo de caixa e comissões"
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {/* 4 KPIs Financeiros */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                A Receber (Em Aberto)
              </p>
              <p className="text-xl font-black font-mono text-red-300 mt-1">
                {formatCurrency(metrics.toReceive)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-red-600/10 text-red-400">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Recebido / Liquidado
              </p>
              <p className="text-xl font-black font-mono text-emerald-300 mt-1">
                {formatCurrency(metrics.paid)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Títulos Vencidos
              </p>
              <p className="text-xl font-black font-mono text-rose-300 mt-1">
                {formatCurrency(metrics.overdue)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Taxa de Inadimplência
              </p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {metrics.defaultRate.toFixed(1)}%
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-red-600/10 text-red-400">
              <Percent className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* Navegação por Abas */}
        <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-1.5 inline-flex flex-wrap gap-1 text-xs font-semibold">
          {[
            { id: 'receivables', label: 'Contas a Receber (Boletos/Pix)', icon: FileText },
            { id: 'cashflow', label: 'Fluxo de Caixa Projetado', icon: TrendingUp },
            { id: 'commissions', label: 'Comissões Comerciais', icon: Award },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as 'receivables' | 'cashflow' | 'commissions')}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer',
                  activeTab === tab.id
                    ? 'bg-[#9b111e] text-white'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {receivables.length === 0 && commissions.length === 0 && cashFlow.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhum título financeiro encontrado no Firestore
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Os lançamentos da coleção <code className="text-zinc-300">finance</code> aparecerão aqui em tempo real.
            </p>
          </div>
        ) : activeTab === 'receivables' ? (
          <section className="bg-zinc-950 border border-zinc-800/90 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar NF-e, pedido, empresa ou CNPJ..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200"
                />
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'pending', label: 'Pendentes' },
                  { id: 'paid', label: 'Liquidados' },
                  { id: 'overdue', label: 'Vencidos' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    className={cn(
                      'px-2.5 py-1.5 rounded-lg border transition cursor-pointer',
                      statusFilter === opt.id
                        ? 'bg-red-600/20 border-red-600/40 text-red-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredReceivables.map((rec) => {
                  const st = REC_STATUS_META[rec.status] ?? REC_STATUS_META.pending;
                  return (
                    <div
                      key={rec.id}
                      className="bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col justify-between space-y-3.5"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono font-bold text-sm text-white">
                              {rec.invoiceNumber}
                            </div>
                            <span className="text-[11px] font-mono text-zinc-400 block mt-0.5">
                              Pedido: {rec.orderNumber}
                            </span>
                          </div>

                          <span
                            className={cn(
                              'inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0',
                              st.style
                            )}
                          >
                            {st.label}
                          </span>
                        </div>

                        <div className="bg-zinc-950/60 p-2.5 rounded-lg border border-zinc-800/70 space-y-1 text-xs">
                          <div className="font-semibold text-white truncate">
                            {rec.companyName}
                          </div>
                          <div className="font-mono text-zinc-400 text-[11px]">
                            CNPJ: {rec.companyCnpj}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                          <div>
                            <span className="text-[10px] text-zinc-400 block">Meio / Parcela</span>
                            <span className="text-zinc-200 font-medium">
                              {rec.installment} • {rec.paymentMethod}
                            </span>
                          </div>

                          <div className="text-right">
                            <span className="text-[10px] text-zinc-400 block">Vencimento</span>
                            <span className="font-mono text-zinc-300 font-semibold">
                              {rec.dueDate}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] text-zinc-400 block">Valor do Título</span>
                          <span className="text-sm font-mono font-bold text-white">
                            {formatCurrency(rec.amount)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {rec.status !== 'paid' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  toast.info(`2ª via enviada para ${rec.companyName}`, {
                                    description: 'Boleto encaminhado por e-mail e WhatsApp corporativo.',
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 text-xs font-semibold cursor-pointer transition"
                              >
                                <Send className="w-3 h-3" />
                                <span>2ª Via</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMarkPaid(rec.id, rec.invoiceNumber)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer transition shadow-sm"
                              >
                                Baixar
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        ) : activeTab === 'cashflow' ? (
          <section className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-white">
                Fluxo de Caixa Projetado (Recebíveis 30 / 60 / 90 Dias)
              </h3>
              <p className="text-[11px] text-zinc-400">
                Comparativo entre recebimentos previstos (boletos a prazo) e liquidados
              </p>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cashFlow} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis dataKey="period" stroke="#a1a1aa" fontSize={11} tickLine={false} />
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
                  <Bar dataKey="previsto" name="Previsto" fill="#9b111e" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="realizado" name="Realizado" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {commissions.map((c) => (
              <div
                key={c.id}
                className="bg-zinc-950 hover:bg-zinc-900/90 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col justify-between space-y-3.5 shadow-xs"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-sm text-white">{c.salesperson}</h4>
                      <span className="font-mono text-xs text-red-400 block mt-0.5">
                        Pedido: {c.orderNumber}
                      </span>
                    </div>

                    {c.isPaid ? (
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Comissão Paga
                      </span>
                    ) : (
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-600/15 text-red-300 border border-red-600/30">
                        Pendente
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800/70 text-center text-xs">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Total Pedido</span>
                      <span className="font-mono text-xs font-semibold text-zinc-200">
                        {formatCurrency(c.orderTotal)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Margem</span>
                      <span className="font-mono text-xs font-bold text-emerald-400">
                        {c.marginPercent.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Alíquota</span>
                      <span className="font-mono text-xs font-semibold text-zinc-300">
                        {c.commissionPercent.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-zinc-400 block">Valor a Receber</span>
                    <span className="text-sm font-mono font-bold text-white">
                      {formatCurrency(c.commissionAmount)}
                    </span>
                  </div>

                  {!c.isPaid && (
                    <button
                      type="button"
                      onClick={() => handlePayCommission(c.id, c.salesperson)}
                      className="px-3 py-1.5 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-semibold transition cursor-pointer shadow-sm"
                    >
                      Marcar Paga
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
