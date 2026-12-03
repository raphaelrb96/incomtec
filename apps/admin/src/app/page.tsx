'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  DollarSign,
  FileText,
  ShoppingCart,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Target,
  Percent,
  Search,
  RefreshCw,
  Database,
  Building2,
  Activity,
  PackageX,
  SearchX,
  Filter,
  ChevronRight,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { DashboardCharts } from '@/components/dashboard/DashboardCharts';
import { useMockMode, type DashboardPeriod } from '@/contexts/MockModeContext';
import { formatCurrency, cn } from '@/lib/utils';

const PERIOD_OPTIONS: { id: DashboardPeriod; label: string }[] = [
  { id: 'today', label: 'Hoje' },
  { id: '7d', label: '7 Dias' },
  { id: '30d', label: '30 Dias' },
  { id: '90d', label: '90 Dias' },
];

const EMPTY_KPI = {
  revenue: 0,
  revenueChange: 0,
  revenueTarget: 0,
  pendingQuotes: 0,
  criticalSlaQuotes: 0,
  ordersInSeparation: 0,
  ordersAwaitingPickup: 0,
  stockRuptures: 0,
  lowStockItems: 0,
  avgTicket: 0,
  avgTicketChange: 0,
  quoteConversionRate: 0,
  quoteConversionChange: 0,
};

export default function AdminDashboardPage() {
  const { useMockData, setUseMockData, mockData } = useMockMode();
  const [period, setPeriod] = useState<DashboardPeriod>('30d');
  const [quoteSearch, setQuoteSearch] = useState('');
  const [onlyCriticalSla, setOnlyCriticalSla] = useState(false);

  const kpis = useMockData ? mockData.kpisByPeriod[period] : EMPTY_KPI;
  const salesTimeline = useMockData ? mockData.salesTimeline : [];
  const quotesBySegment = useMockData ? mockData.quotesBySegment : [];
  const quoteFunnel = useMockData ? mockData.quoteFunnel : [];
  const stockAlerts = useMockData ? mockData.stockAlerts : [];
  const zeroResultSearches = useMockData ? mockData.zeroResultSearches : [];
  const activityFeed = useMockData ? mockData.activityFeed : [];
  const topCustomers = useMockData ? mockData.topCustomers : [];

  const filteredQuotes = useMemo(() => {
    if (!useMockData) return [];
    return mockData.recentQuotes.filter((q) => {
      const matchesSla = onlyCriticalSla ? q.slaStatus === 'critical' : true;
      const term = quoteSearch.trim().toLowerCase();
      if (!term) return matchesSla;
      return (
        matchesSla &&
        (q.quoteNumber.toLowerCase().includes(term) ||
          q.companyName.toLowerCase().includes(term) ||
          q.companyCnpj.includes(term) ||
          q.itemsSummary.toLowerCase().includes(term))
      );
    });
  }, [useMockData, mockData.recentQuotes, quoteSearch, onlyCriticalSla]);

  const targetProgress =
    kpis.revenueTarget > 0
      ? Math.min(100, Math.round((kpis.revenue / kpis.revenueTarget) * 100))
      : 0;

  return (
    <AdminShell
      title="Painel Principal"
      subtitle="Acompanhamento de vendas, cotações em aberto e situação do estoque"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {/* Seletor de Período */}
          <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-[11px] font-semibold">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={cn(
                  'px-2.5 py-1 rounded-md transition cursor-pointer',
                  period === opt.id
                    ? 'bg-amber-500 text-zinc-950 shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-100'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              toast.success('Painel atualizado', {
                description: useMockData
                  ? 'Exibindo os dados de demonstração atualizados.'
                  : 'Indicadores atualizados com os dados reais do sistema.',
              })
            }
            className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700 transition cursor-pointer"
            title="Atualizar indicadores"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      }
    >
      <div className="space-y-6 max-w-[1600px] mx-auto">
        {/* Grade de 6 KPIs Executivos */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {/* KPI 1: Faturamento */}
          <div className="xl:col-span-2 bg-zinc-950 p-4 rounded-xl border border-zinc-800/90 flex flex-col justify-between space-y-3 hover:border-zinc-700 transition">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Faturamento ({PERIOD_OPTIONS.find((p) => p.id === period)?.label})
              </span>
              <div className="p-1.5 rounded-md bg-emerald-500/10 text-emerald-400">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-black font-mono text-white tracking-tight">
                {formatCurrency(kpis.revenue)}
              </div>
              <div className="flex items-center justify-between text-[11px] mt-1">
                <span className="text-emerald-400 font-semibold flex items-center gap-0.5">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  +{kpis.revenueChange.toFixed(1)}% vs período ant.
                </span>
                <span className="text-zinc-500 font-mono">Meta: {targetProgress}%</span>
              </div>
            </div>
            <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 rounded-full transition-all duration-500"
                style={{ width: `${targetProgress}%` }}
              />
            </div>
          </div>

          {/* KPI 2: Cotações Pendentes */}
          <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800/90 flex flex-col justify-between space-y-2 hover:border-amber-500/40 transition">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Cotações Abertas
              </span>
              <div className="p-1.5 rounded-md bg-amber-500/10 text-amber-400">
                <FileText className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black font-mono text-amber-300">
              {kpis.pendingQuotes}
            </div>
            <div className="flex items-center gap-1 text-[11px] text-amber-400/90">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{kpis.criticalSlaQuotes} com prazo urgente</span>
            </div>
          </div>

          {/* KPI 3: Taxa de Conversão */}
          <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800/90 flex flex-col justify-between space-y-2 hover:border-zinc-700 transition">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Taxa de Fechamento
              </span>
              <div className="p-1.5 rounded-md bg-amber-500/10 text-amber-400">
                <Percent className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black font-mono text-white">
              {kpis.quoteConversionRate.toFixed(1)}%
            </div>
            <div className="flex items-center gap-1 text-[11px] text-emerald-400">
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              <span>+{kpis.quoteConversionChange.toFixed(1)}% no período</span>
            </div>
          </div>

          {/* KPI 4: Pedidos em Separação */}
          <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800/90 flex flex-col justify-between space-y-2 hover:border-zinc-700 transition">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Em Separação
              </span>
              <div className="p-1.5 rounded-md bg-orange-500/10 text-orange-400">
                <ShoppingCart className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black font-mono text-white">
              {kpis.ordersInSeparation}
            </div>
            <div className="text-[11px] text-zinc-400 truncate">
              {kpis.ordersAwaitingPickup} aguard. coleta
            </div>
          </div>

          {/* KPI 5: Itens sem Estoque */}
          <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800/90 flex flex-col justify-between space-y-2 hover:border-rose-500/40 transition">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Sem Estoque Local
              </span>
              <div className="p-1.5 rounded-md bg-rose-500/10 text-rose-400">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black font-mono text-rose-300">
              {kpis.stockRuptures}
            </div>
            <div className="text-[11px] text-rose-400/90 truncate">
              +{kpis.lowStockItems} em nível baixo
            </div>
          </div>
        </section>

        {/* Gráficos Interativos (Recharts) */}
        <DashboardCharts salesTimeline={salesTimeline} quotesBySegment={quotesBySegment} />

        {/* Funil de Cotações (RFQ Pipeline) + Ticket Médio */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Funil de Cotações */}
          <div className="lg:col-span-2 bg-zinc-950 rounded-xl border border-zinc-800/90 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Target className="w-4 h-4 text-emerald-400" />
                  Funil Comercial de Cotações
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Acompanhamento de solicitações até virarem pedidos faturados
                </p>
              </div>
              <span className="text-xs font-mono text-zinc-400">
                Ticket Médio:{' '}
                <strong className="text-white">{formatCurrency(kpis.avgTicket)}</strong>
              </span>
            </div>

            {quoteFunnel.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-lg">
                Nenhuma etapa de funil disponível sem registros.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {quoteFunnel.map((stage, idx) => (
                  <div
                    key={stage.stage}
                    className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-3.5 space-y-2 relative"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-zinc-300 uppercase tracking-wide">
                        {idx + 1}. {stage.stage}
                      </span>
                      <span className="text-[11px] font-mono font-bold text-amber-400">
                        {stage.percent}%
                      </span>
                    </div>
                    <div className="text-xl font-black font-mono text-white">
                      {stage.count}{' '}
                      <span className="text-[11px] font-sans font-normal text-zinc-400">
                        cotações
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-zinc-400">
                      {formatCurrency(stage.value)}
                    </div>
                    <div className="w-full h-1.5 bg-zinc-950 rounded-full overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          idx === 0 && 'bg-amber-500',
                          idx === 1 && 'bg-orange-400',
                          idx === 2 && 'bg-amber-400',
                          idx === 3 && 'bg-emerald-400'
                        )}
                        style={{ width: `${stage.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Ranking Top Clientes PJ */}
          <div className="bg-zinc-950 rounded-xl border border-zinc-800/90 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-orange-400" />
                Principais Empresas Clientes
              </h3>
              <Link
                href="/clientes"
                className="text-[11px] font-semibold text-amber-400 hover:text-amber-300"
              >
                Ver carteira →
              </Link>
            </div>

            {topCustomers.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-lg">
                Nenhuma conta corporativa com compras no período.
              </div>
            ) : (
              <div className="space-y-3">
                {topCustomers.map((customer) => (
                  <div key={customer.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-200 truncate pr-2">
                        {customer.name}
                      </span>
                      <span className="font-mono font-bold text-white shrink-0">
                        {formatCurrency(customer.spent)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-zinc-500">
                      <span>{customer.orders} pedidos faturados</span>
                      <span>{customer.share}% da receita</span>
                    </div>
                    <div className="w-full h-1 bg-zinc-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-orange-500 rounded-full"
                        style={{ width: `${Math.min(100, customer.share * 4)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Tabela Operacional de Cotações (RFQ) com Busca e Filtro SLA */}
        <section className="bg-zinc-950 rounded-xl border border-zinc-800/90 p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-400" />
                Fila Prioritária de Cotações
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Solicitações ordenadas por urgência de resposta aguardando proposta comercial
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={quoteSearch}
                  onChange={(e) => setQuoteSearch(e.target.value)}
                  placeholder="Filtrar número, CNPJ ou item..."
                  className="bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500 w-full"
                />
              </div>

              <button
                type="button"
                onClick={() => setOnlyCriticalSla((prev) => !prev)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer',
                  onlyCriticalSla
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                )}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Prazo Urgente</span>
              </button>

              <Link
                href="/cotacoes"
                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 px-2 py-1.5"
              >
                <span>Ver Quadro</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {filteredQuotes.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-zinc-800 rounded-lg bg-zinc-900/20">
              <CheckCircle2 className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
              <p className="text-xs font-semibold text-zinc-300">
                {useMockData
                  ? 'Nenhuma cotação corresponde aos filtros aplicados.'
                  : 'Nenhuma cotação pendente no momento.'}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                {useMockData
                  ? 'Limpe o campo de busca ou desative o filtro de Prazo Urgente.'
                  : 'Novas solicitações enviadas pela loja aparecerão aqui automaticamente.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredQuotes.map((quote) => (
                <div
                  key={quote.id}
                  className="bg-zinc-900/70 hover:bg-zinc-900 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col justify-between space-y-3.5"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-amber-400">
                          {quote.quoteNumber}
                        </span>
                        <span className="text-[10px] text-zinc-400 uppercase tracking-wider">
                          {quote.status}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border',
                          quote.slaStatus === 'critical' &&
                            'bg-rose-500/15 text-rose-300 border-rose-500/30',
                          quote.slaStatus === 'warning' &&
                            'bg-amber-500/15 text-amber-300 border-amber-500/30',
                          quote.slaStatus === 'ok' &&
                            'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        )}
                      >
                        <Clock className="w-3 h-3" />
                        {quote.slaLabel}
                      </span>
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-white truncate">
                        {quote.companyName}
                      </h4>
                      <p className="text-[11px] font-mono text-zinc-400">
                        {quote.companyCnpj} • {quote.segment}
                      </p>
                    </div>

                    <p className="text-xs text-zinc-300 line-clamp-2 bg-zinc-950/60 p-2 rounded-lg border border-zinc-800/60">
                      {quote.itemsSummary}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Estimativa</span>
                      <span className="text-xs font-mono font-bold text-white">
                        {formatCurrency(quote.estimatedAmount)}
                      </span>
                    </div>

                    <Link
                      href={`/cotacoes/${quote.id}`}
                      className="bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold px-3 py-1.5 rounded-lg text-xs transition cursor-pointer shadow-sm"
                    >
                      Precificar
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Linha Inferior: Alertas de Estoque + Buscas sem Resultado + Feed de Auditoria */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Alertas de Estoque Crítico */}
          <div className="bg-zinc-950 rounded-xl border border-zinc-800/90 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <PackageX className="w-4 h-4 text-rose-400" />
                Alertas de Estoque Crítico
              </h3>
              <Link
                href="/estoque"
                className="text-[11px] font-semibold text-amber-400 hover:text-amber-300"
              >
                Gerenciar →
              </Link>
            </div>

            {stockAlerts.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-lg">
                Nenhuma ruptura ou alerta de ressuprimento ativo.
              </div>
            ) : (
              <div className="space-y-2.5">
                {stockAlerts.map((item) => (
                  <div
                    key={item.sku}
                    className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-white">
                          {item.partNumber}
                        </span>
                        <span
                          className={cn(
                            'text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border',
                            item.severity === 'rupture'
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          )}
                        >
                          {item.severity === 'rupture' ? 'Zerado' : 'Baixo'}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 truncate mt-0.5">{item.name}</p>
                      <p className="text-[10px] text-zinc-500 font-mono mt-0.5">
                        {item.warehouse} • Saldo: {item.available} / Mín: {item.minStock}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        toast.success(`Ordem de reposição iniciada`, {
                          description: `${item.manufacturer} ${item.partNumber} enviado para compras.`,
                        })
                      }
                      className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded bg-zinc-800 hover:bg-amber-500 text-zinc-200 hover:text-zinc-950 transition cursor-pointer"
                    >
                      Repor
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Buscas Sem Resultado no Site (Oportunidade de Catálogo) */}
          <div className="bg-zinc-950 rounded-xl border border-zinc-800/90 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <SearchX className="w-4 h-4 text-amber-400" />
                Buscas sem Resultado (Loja)
              </h3>
              <span className="text-[10px] font-semibold text-zinc-500 uppercase">
                Oportunidades
              </span>
            </div>

            {zeroResultSearches.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-lg">
                Nenhum termo sem resultado registrado.
              </div>
            ) : (
              <div className="space-y-2.5">
                {zeroResultSearches.map((item) => (
                  <div
                    key={item.term}
                    className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-zinc-200 truncate">
                        &ldquo;{item.term}&rdquo;
                      </p>
                      <p className="text-[10px] text-zinc-500 mt-0.5">
                        {item.count} buscas na semana ({item.trend})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        toast.info('Sugestão enviada ao time de Catálogo', {
                          description: `Termo "${item.term}" marcado para prospecção de fornecedor.`,
                        })
                      }
                      className="shrink-0 text-[10px] font-bold px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 transition cursor-pointer"
                    >
                      Catalogar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Feed de Auditoria & Atividades em Tempo Real */}
          <div className="bg-zinc-950 rounded-xl border border-zinc-800/90 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-amber-400" />
                Atividades & Auditoria Recente
              </h3>
              <Link
                href="/auditoria"
                className="text-[11px] font-semibold text-amber-400 hover:text-amber-300"
              >
                Logs →
              </Link>
            </div>

            {activityFeed.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-lg">
                Nenhuma atividade recente na trilha de auditoria.
              </div>
            ) : (
              <div className="space-y-3">
                {activityFeed.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start gap-3 pb-3 border-b border-zinc-800/70 last:border-none last:pb-0"
                  >
                    <span
                      className={cn(
                        'w-2 h-2 rounded-full mt-1.5 shrink-0',
                        ev.type === 'order' && 'bg-emerald-400',
                        ev.type === 'quote' && 'bg-amber-400',
                        ev.type === 'credit' && 'bg-amber-400',
                        ev.type === 'stock' && 'bg-rose-400'
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-zinc-200 truncate">{ev.title}</p>
                        <span className="text-[10px] text-zinc-500 shrink-0">{ev.timeAgo}</span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                        {ev.description}
                      </p>
                      <p className="text-[10px] text-zinc-500 mt-1">Por: {ev.actor}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
