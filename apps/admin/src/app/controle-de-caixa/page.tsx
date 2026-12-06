'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  TrendingUp,
  Wallet,
  ShieldCheck,
  AlertTriangle,
  OctagonAlert,
  Target,
  Zap,
  Receipt,
  Award,
  Truck,
  ChevronRight,
  Calculator,
  Layers,
  PiggyBank,
  Plus,
  Settings,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { PeriodFilterBar } from '@/components/cash-control/PeriodFilterBar';
import { AddCashEntryDrawer } from '@/components/cash-control/AddCashEntryDrawer';
import {
  CashControlSettingsModal,
  DEFAULT_CASH_CONTROL_SETTINGS,
  type CashControlSettings,
} from '@/components/cash-control/CashControlSettingsModal';
import {
  CalculationAuditModal,
  type AuditCardKey,
} from '@/components/cash-control/CalculationAuditModal';
import { CashControlCharts } from '@/components/cash-control/CashControlCharts';
import {
  ordersRepo,
  financeRepo,
  cashEntriesRepo,
  settingsRepo,
} from '@/lib/firestore/repository';
import {
  buildCashControlChartSeries,
  computeCashControlMetrics,
  extractRealizedSalesInflows,
  formatSignedCurrency,
  normalizeCashEntry,
  type DateRangeFilter,
  type NormalizedCashEntry,
  type RawFinanceDoc,
  type RawOrderDoc,
} from '@/lib/cash-control/engine';
import type { CashEntry } from '@/types/finance';
import { formatCurrency, cn } from '@/lib/utils';

export default function CashControlPage() {
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>({ preset: 'today' });
  const [orders, setOrders] = useState<RawOrderDoc[]>([]);
  const [financeDocs, setFinanceDocs] = useState<RawFinanceDoc[]>([]);
  const [cashEntries, setCashEntries] = useState<NormalizedCashEntry[]>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cashSettings, setCashSettings] = useState<CashControlSettings>(
    DEFAULT_CASH_CONTROL_SETTINGS
  );
  const [auditCard, setAuditCard] = useState<AuditCardKey | null>(null);

  useEffect(() => {
    settingsRepo
      .getById('cashControl')
      .then((docData) => {
        if (!docData) return;
        setCashSettings({
          usdExchangeRate: Number(docData.usdExchangeRate ?? 5.85),
          eurExchangeRate: Number(docData.eurExchangeRate ?? 6.25),
          minCashReserve: Number(docData.minCashReserve ?? 50000),
          monthlyRevenueGoal: Number(docData.monthlyRevenueGoal ?? 250000),
          maxExpenseRatioPercent: Number(docData.maxExpenseRatioPercent ?? 40),
          targetNetMarginPercent: Number(docData.targetNetMarginPercent ?? 12),
          defaultTaxRatePercent: Number(docData.defaultTaxRatePercent ?? 18),
          includePendingInCommittedView: Boolean(docData.includePendingInCommittedView ?? true),
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const unsubOrders = ordersRepo.subscribe(
      (docs) => setOrders(docs as unknown as RawOrderDoc[]),
      () => setOrders([])
    );
    const unsubFinance = financeRepo.subscribe(
      (docs) => setFinanceDocs(docs as unknown as RawFinanceDoc[]),
      () => setFinanceDocs([])
    );
    const unsubCash = cashEntriesRepo.subscribe(
      (docs) =>
        setCashEntries(
          docs.map((d) => normalizeCashEntry(d as unknown as Partial<CashEntry> & { id: string }))
        ),
      () => setCashEntries([])
    );

    return () => {
      unsubOrders();
      unsubFinance();
      unsubCash();
    };
  }, []);

  const salesInflows = useMemo(
    () => extractRealizedSalesInflows(orders, financeDocs),
    [orders, financeDocs]
  );

  const metrics = useMemo(
    () =>
      computeCashControlMetrics({
        salesInflows,
        cashEntries,
        financeDocs,
        filter: dateFilter,
        settings: cashSettings,
      }),
    [salesInflows, cashEntries, financeDocs, dateFilter, cashSettings]
  );

  const chartSeries = useMemo(
    () =>
      buildCashControlChartSeries({
        salesInflows,
        cashEntries,
        metrics,
        filter: dateFilter,
      }),
    [salesInflows, cashEntries, metrics, dateFilter]
  );

  return (
    <AdminShell
      title="Controle de Caixa"
      subtitle="Regime de caixa real: entradas liquidadas (vendas, aportes, capital de giro) e saídas efetivas"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <PeriodFilterBar value={dateFilter} onChange={setDateFilter} />

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition cursor-pointer shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar Movimentação</span>
          </button>

          <Link
            href="/controle-de-caixa/movimentacoes"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 text-zinc-200 hover:text-white text-xs font-semibold transition"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>Livro-Caixa</span>
          </Link>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Configurações do Controle de Caixa"
            aria-label="Configurações do Controle de Caixa"
            className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 text-zinc-300 hover:text-white transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {/* 1º Nível — KPI Cards Clicáveis (Memória de Cálculo) */}
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Card 1 (Principal): Receita em Vendas */}
          <button
            type="button"
            onClick={() => setAuditCard('receita_vendas')}
            className="text-left bg-zinc-950 border border-emerald-500/30 hover:border-emerald-500/60 rounded-xl p-4 transition cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                  Receita em Vendas (Caixa)
                </p>
                <p className="text-2xl font-black font-mono text-emerald-400 mt-1">
                  {formatCurrency(metrics.salesCashInflows)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-zinc-800/70 flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                {metrics.salesCount} recebimentos • Ticket: {formatCurrency(metrics.avgTicketPaid)}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-400 opacity-80 group-hover:opacity-100">
                <Calculator className="w-3 h-3" />
                Auditar
              </span>
            </div>
          </button>

          {/* Card 2: Movimentação de Entrada em Caixa */}
          <button
            type="button"
            onClick={() => setAuditCard('entradas_manuais')}
            className="text-left bg-zinc-950 border border-zinc-800/90 hover:border-emerald-500/50 rounded-xl p-4 transition cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                  Movimentação de Entrada em Caixa
                </p>
                <p className="text-2xl font-black font-mono text-emerald-300 mt-1">
                  {formatCurrency(metrics.totalCashInflows)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                <ArrowDownLeft className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-zinc-800/70 flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                Vendas: {formatCurrency(metrics.salesCashInflows)} • Manuais:{' '}
                {formatCurrency(metrics.manualInflowsPaid)}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-400 opacity-80 group-hover:opacity-100">
                <Calculator className="w-3 h-3" />
                Auditar
              </span>
            </div>
          </button>

          {/* Card 3: Lucro Líquido Real */}
          <button
            type="button"
            onClick={() => setAuditCard('lucro_liquido')}
            className="text-left bg-zinc-950 border border-zinc-800/90 hover:border-amber-500/50 rounded-xl p-4 transition cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                  Lucro Líquido Real (DRE)
                </p>
                <p
                  className={cn(
                    'text-2xl font-black font-mono mt-1',
                    metrics.netProfit >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  )}
                >
                  {formatSignedCurrency(metrics.netProfit)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-zinc-800/70 flex items-center justify-between text-[11px] text-zinc-400">
              <span>Margem Líquida: {metrics.netMargin.toFixed(1)}%</span>
              <span className="inline-flex items-center gap-1 text-amber-400 opacity-80 group-hover:opacity-100">
                <Calculator className="w-3 h-3" />
                Auditar
              </span>
            </div>
          </button>

          {/* Card 4: Saldo Fluxo de Caixa Real */}
          <button
            type="button"
            onClick={() => setAuditCard('fluxo_caixa')}
            className="text-left bg-zinc-950 border border-zinc-800/90 hover:border-amber-500/50 rounded-xl p-4 transition cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                  Saldo Fluxo de Caixa Real
                </p>
                <p
                  className={cn(
                    'text-2xl font-black font-mono mt-1',
                    metrics.cashFlowBalance >= 0 ? 'text-white' : 'text-rose-400'
                  )}
                >
                  {formatSignedCurrency(metrics.cashFlowBalance)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                <Wallet className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-zinc-800/70 flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                Saídas Pagas: {formatCurrency(metrics.paidOutflows)}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-400 opacity-80 group-hover:opacity-100">
                <Calculator className="w-3 h-3" />
                Auditar
              </span>
            </div>
          </button>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">

          {/* Linha 2 — Card 4: Lucro Bruto Realizado */}
          <button
            type="button"
            onClick={() => setAuditCard('lucro_bruto')}
            className="text-left bg-zinc-950 border border-zinc-800/90 hover:border-amber-500/50 rounded-xl p-4 transition cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                  Lucro Bruto Realizado
                </p>
                <p
                  className={cn(
                    'text-xl font-black font-mono mt-1',
                    metrics.grossProfit >= 0 ? 'text-amber-300' : 'text-rose-400'
                  )}
                >
                  {formatSignedCurrency(metrics.grossProfit)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
                <PiggyBank className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-zinc-800/70 flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                Margem Bruta: {metrics.grossMargin.toFixed(1)}% • CMV:{' '}
                {formatCurrency(metrics.ordersItemsCmvSum)}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-400 opacity-80 group-hover:opacity-100">
                <Calculator className="w-3 h-3" />
                Auditar
              </span>
            </div>
          </button>

          {/* Linha 2 — Card 5: Despesa Operacional Total */}
          <button
            type="button"
            onClick={() => setAuditCard('despesa_total')}
            className="text-left bg-zinc-950 border border-zinc-800/90 hover:border-rose-500/50 rounded-xl p-4 transition cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                  Despesa Operacional (Registrada)
                </p>
                <p className="text-xl font-black font-mono text-rose-300 mt-1">
                  {formatCurrency(metrics.totalDespesas)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-400">
                <ArrowUpRight className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-zinc-800/70 flex items-center justify-between text-[11px] text-zinc-400">
              <span>Folha, Ocupação, Tributos, Fretes e Estrutura</span>
              <span className="inline-flex items-center gap-1 text-amber-400 opacity-80 group-hover:opacity-100">
                <Calculator className="w-3 h-3" />
                Auditar
              </span>
            </div>
          </button>

          {/* Linha 2 — Card 6: Investimentos */}
          <button
            type="button"
            onClick={() => setAuditCard('investimentos')}
            className="text-left bg-zinc-950 border border-zinc-800/90 hover:border-blue-500/50 rounded-xl p-4 transition cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                  Investimentos (OCs & Marketing)
                </p>
                <p className="text-xl font-black font-mono text-blue-400 mt-1">
                  {formatCurrency(metrics.totalInvestments)}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-400">
                <Layers className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-zinc-800/70 flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                Estoque/OCs: {formatCurrency(metrics.cmvFornecedoresManual)} • Ads:{' '}
                {formatCurrency(metrics.marketingManual)}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-400 opacity-80 group-hover:opacity-100">
                <Calculator className="w-3 h-3" />
                Auditar
              </span>
            </div>
          </button>
        </section>

        {/* 2º Nível — Raio-X Operacional B2B (3 Cards Informativos) */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Tributos NF-e & Guias
              </p>
              <p className="text-lg font-bold font-mono text-white mt-0.5">
                {formatCurrency(metrics.totalTaxesOutflow)}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                NF-e: {formatCurrency(metrics.ordersTaxesSum)} • Guias:{' '}
                {formatCurrency(metrics.impostosManual)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-pink-500/10 text-pink-400">
              <Receipt className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Comissões Comerciais
              </p>
              <p className="text-lg font-bold font-mono text-white mt-0.5">
                {formatCurrency(metrics.totalCommissionsOutflow)}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Financeiro: {formatCurrency(metrics.commissionsPaidInFinance)} • Caixa:{' '}
                {formatCurrency(metrics.commissionsManual)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Award className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Fretes & Logística
              </p>
              <p className="text-lg font-bold font-mono text-white mt-0.5">
                {formatCurrency(metrics.totalLogisticsOutflow)}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Pedidos: {formatCurrency(metrics.ordersShippingSum)} • Livro-Caixa:{' '}
                {formatCurrency(metrics.logisticaManual)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-cyan-500/10 text-cyan-400">
              <Truck className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* 3º Nível — Painel Estratégico (Grid 12 Colunas) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Diagnóstico do Caixa (4 col) */}
          <div className="lg:col-span-4 bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex flex-col justify-between space-y-3">
            <div className="flex items-start gap-3">
              <div
                className={cn(
                  'p-2.5 rounded-lg shrink-0',
                  metrics.diagnostic.level === 'healthy' && 'bg-emerald-500/15 text-emerald-400',
                  metrics.diagnostic.level === 'warning' && 'bg-amber-500/15 text-amber-400',
                  metrics.diagnostic.level === 'danger' && 'bg-rose-500/15 text-rose-400'
                )}
              >
                {metrics.diagnostic.level === 'healthy' ? (
                  <ShieldCheck className="w-5 h-5" />
                ) : metrics.diagnostic.level === 'warning' ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <OctagonAlert className="w-5 h-5" />
                )}
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-zinc-500">
                  Diagnóstico do Caixa
                </p>
                <h3 className="text-sm font-bold text-white mt-0.5">
                  {metrics.diagnostic.title}
                </h3>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  {metrics.diagnostic.description}
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t border-zinc-800/70 flex items-center justify-between text-xs">
              <span className="text-zinc-400">Comprometimento s/ Entradas</span>
              <span className="font-mono font-bold text-zinc-200">
                {metrics.structuralExpenseRatio.toFixed(1)}%
              </span>
            </div>
          </div>

          {/* Ponto de Equilíbrio (5 col) */}
          <div className="lg:col-span-5 bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex flex-col justify-between space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-zinc-500">
                  Ponto de Equilíbrio Operacional (Break-Even)
                </p>
                <p className="text-lg font-black font-mono text-white mt-0.5">
                  {formatCurrency(metrics.breakEvenTarget)}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                <Target className="w-5 h-5" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-mono">
                <span className="text-zinc-400">
                  Cobertura: {metrics.breakEvenProgress.toFixed(1)}%
                </span>
                <span
                  className={cn(
                    'font-bold',
                    metrics.isBreakEvenAchieved ? 'text-emerald-400' : 'text-amber-400'
                  )}
                >
                  {metrics.breakEvenDistance >= 0
                    ? `Excedente: + ${formatCurrency(metrics.breakEvenDistance)}`
                    : `Falta receber: ${formatCurrency(Math.abs(metrics.breakEvenDistance))}`}
                </span>
              </div>
              <div className="w-full h-2.5 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    metrics.isBreakEvenAchieved ? 'bg-emerald-500' : 'bg-amber-500'
                  )}
                  style={{ width: `${metrics.breakEvenProgress}%` }}
                />
              </div>
            </div>
          </div>

          {/* Multiplicadores de Retorno / ROAS (3 col) */}
          <div className="lg:col-span-3 bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-wider font-bold text-zinc-500">
                Multiplicadores / ROAS
              </p>
              <Zap className="w-4 h-4 text-amber-400" />
            </div>

            <div className="space-y-2.5">
              <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-2.5 flex items-center justify-between">
                <span className="text-xs text-zinc-400">ROAS Marketing B2B</span>
                <span className="font-mono text-sm font-black text-amber-300">
                  {metrics.marketingRoas !== null ? `${metrics.marketingRoas.toFixed(2)}x` : '—'}
                </span>
              </div>
              <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-2.5 flex items-center justify-between">
                <span className="text-xs text-zinc-400">Giro s/ Compras & OCs</span>
                <span className="font-mono text-sm font-black text-blue-400">
                  {metrics.cmvRoas !== null ? `${metrics.cmvRoas.toFixed(2)}x` : '—'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 4º Nível — Gráficos Recharts */}
        <CashControlCharts
          timelineData={chartSeries.timelineData}
          pieData={chartSeries.pieData}
          consolidatedDreData={chartSeries.consolidatedDreData}
        />

        {/* Banner Redirecionador para o Livro-Caixa Completo */}
        <section className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Livro-Caixa Completo de Entradas e Saídas
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Consulte cada aporte de sócio, capital de giro, pagamento de OC, imposto ou despesa
                estrutural com filtros avançados, baixa em 1 clique e trilha de auditoria.
              </p>
            </div>
          </div>

          <Link
            href="/controle-de-caixa/movimentacoes"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold uppercase tracking-wide shrink-0 transition"
          >
            <span>Abrir Livro-Caixa</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </section>
      </div>

      <AddCashEntryDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />

      <CashControlSettingsModal
        open={settingsOpen}
        settings={cashSettings}
        onClose={() => setSettingsOpen(false)}
        onSaved={setCashSettings}
      />

      <CalculationAuditModal
        cardKey={auditCard}
        metrics={metrics}
        onClose={() => setAuditCard(null)}
      />
    </AdminShell>
  );
}
