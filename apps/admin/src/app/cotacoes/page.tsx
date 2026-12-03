'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Kanban,
  List,
  Search,
  Clock,
  FileText,
  UserCheck,
  Building2,
  ArrowRight,
  AlertTriangle,
  DollarSign,
  Layers,
  X,
  Sparkles,
  CheckCircle2,
  Database,
  Filter,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { useMockMode, type AdminMockData } from '@/contexts/MockModeContext';
import { formatCurrency, cn } from '@/lib/utils';

type RfqItem = AdminMockData['rfqList'][number];
type RfqStage =
  | 'submitted'
  | 'under_review'
  | 'awaiting_supplier'
  | 'responded'
  | 'negotiating'
  | 'approved'
  | 'rejected';

const KANBAN_COLUMNS: {
  id: RfqStage;
  label: string;
  accent: string;
  dotColor: string;
}[] = [
  { id: 'submitted', label: 'Nova', accent: 'border-t-orange-500', dotColor: 'bg-orange-400' },
  { id: 'under_review', label: 'Em Análise', accent: 'border-t-amber-500', dotColor: 'bg-amber-400' },
  {
    id: 'awaiting_supplier',
    label: 'Aguard. Fornecedor',
    accent: 'border-t-amber-500',
    dotColor: 'bg-amber-400',
  },
  { id: 'responded', label: 'Enviada', accent: 'border-t-orange-500', dotColor: 'bg-orange-400' },
  {
    id: 'negotiating',
    label: 'Em Negociação',
    accent: 'border-t-orange-500',
    dotColor: 'bg-orange-400',
  },
  { id: 'approved', label: 'Aprovada', accent: 'border-t-emerald-500', dotColor: 'bg-emerald-400' },
  { id: 'rejected', label: 'Perdida', accent: 'border-t-rose-500', dotColor: 'bg-rose-400' },
];

const CURRENT_USER_ID = 'rep-1'; // Carlos Mendes (operador simulado)

export default function QuotesPage() {
  const { useMockData, setUseMockData, mockData } = useMockMode();

  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<'all' | 'mine' | 'critical' | 'high_value'>('all');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');

  // Overrides locais de status e atribuição durante a sessão
  const [statusOverrides, setStatusOverrides] = useState<Record<string, RfqStage>>({});
  const [assigneeOverrides, setAssigneeOverrides] = useState<
    Record<string, { id: string; name: string }>
  >({});

  // Modal de atribuição rápida
  const [assignModalQuote, setAssignModalQuote] = useState<RfqItem | null>(null);

  const departments = useMockData ? mockData.departments : [];
  const salesTeam = useMockData ? mockData.salesTeam : [];

  const quotes = useMemo(() => {
    if (!useMockData) return [];
    return mockData.rfqList.map((q) => ({
      ...q,
      status: (statusOverrides[q.id] ?? q.status) as RfqStage,
      assignedToId: assigneeOverrides[q.id]?.id ?? q.assignedToId,
      assignedToName: assigneeOverrides[q.id]?.name ?? q.assignedToName,
    }));
  }, [useMockData, mockData.rfqList, statusOverrides, assigneeOverrides]);

  const filteredQuotes = useMemo(() => {
    return quotes.filter((q) => {
      if (selectedDepartment !== 'all' && q.departmentName !== selectedDepartment) {
        return false;
      }
      if (quickFilter === 'mine' && q.assignedToId !== CURRENT_USER_ID) return false;
      if (quickFilter === 'critical' && q.slaStatus !== 'critical') return false;
      if (quickFilter === 'high_value' && q.estimatedAmount < 50000) return false;

      const term = search.trim().toLowerCase();
      if (!term) return true;

      return (
        q.quoteNumber.toLowerCase().includes(term) ||
        q.companyName.toLowerCase().includes(term) ||
        q.companyCnpj.includes(term) ||
        q.projectReference.toLowerCase().includes(term) ||
        q.items.some(
          (i) =>
            i.partNumber.toLowerCase().includes(term) || i.productName.toLowerCase().includes(term)
        )
      );
    });
  }, [quotes, selectedDepartment, quickFilter, search]);

  const pipelineStats = useMemo(() => {
    const active = quotes.filter((q) => q.status !== 'rejected' && q.status !== 'approved');
    const totalPipeline = active.reduce((acc, q) => acc + q.estimatedAmount, 0);
    const criticalCount = active.filter((q) => q.slaStatus === 'critical').length;
    const approvedValue = quotes
      .filter((q) => q.status === 'approved')
      .reduce((acc, q) => acc + q.estimatedAmount, 0);
    return {
      activeCount: active.length,
      totalPipeline,
      criticalCount,
      approvedValue,
    };
  }, [quotes]);

  const handleMoveStage = (quoteId: string, quoteNumber: string, nextStage: RfqStage) => {
    setStatusOverrides((prev) => ({ ...prev, [quoteId]: nextStage }));
    const colLabel = KANBAN_COLUMNS.find((c) => c.id === nextStage)?.label ?? nextStage;
    toast.success(`${quoteNumber} movida para "${colLabel}"`);
  };

  const handleAssignSalesperson = (quote: RfqItem, rep: { id: string; name: string }) => {
    setAssigneeOverrides((prev) => ({ ...prev, [quote.id]: rep }));
    setAssignModalQuote(null);
    toast.success(`Responsável atualizado`, {
      description: `${quote.quoteNumber} atribuída para ${rep.name}.`,
    });
  };

  return (
    <AdminShell
      title="Cotações"
      subtitle="Acompanhe os orçamentos solicitados em quadro visual ou tabela, com controle de prazo e departamentos"
      actions={
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition cursor-pointer',
                viewMode === 'kanban'
                  ? 'bg-amber-500 text-zinc-950 shadow-xs'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Quadro</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition cursor-pointer',
                viewMode === 'list'
                  ? 'bg-amber-500 text-zinc-950 shadow-xs'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              <List className="w-3.5 h-3.5" />
              <span>Tabela</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {/* Resumo das Cotações */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Em Negociação
              </p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {formatCurrency(pipelineStats.totalPipeline)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Cotações em Aberto
              </p>
              <p className="text-xl font-black font-mono text-amber-300 mt-1">
                {pipelineStats.activeCount} abertas
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
              <FileText className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Prazo Urgente (&lt; 2h)
              </p>
              <p className="text-xl font-black font-mono text-rose-300 mt-1">
                {pipelineStats.criticalCount} urgentes
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Aprovadas no Período
              </p>
              <p className="text-xl font-black font-mono text-emerald-300 mt-1">
                {formatCurrency(pipelineStats.approvedValue)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* Barra de Filtros, Busca e Departamento */}
        <section className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cotação, CNPJ, empresa ou código..."
                className="bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500 w-full"
              />
            </div>

            {/* Filtro por Departamento */}
            <div className="relative flex items-center w-full sm:w-auto">
              <Layers className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" />
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="w-full sm:w-auto bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-7 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="all">Todos os Departamentos</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.name}>
                    {dept.name} ({dept.productCount.toLocaleString('pt-BR')} itens)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Chips de Filtro Rápido */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Filter className="w-3.5 h-3.5 text-zinc-500 mr-1 hidden sm:block" />
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'mine', label: 'Minhas Cotações' },
                { id: 'critical', label: 'Prazo Urgente (< 2h)' },
                { id: 'high_value', label: 'Acima de R$ 50k' },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setQuickFilter(chip.id)}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer',
                  quickFilter === chip.id
                    ? chip.id === 'critical'
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      : 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                )}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </section>

        {/* Estado Vazio quando Modo Demonstração está DESATIVADO */}
        {!useMockData ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhuma cotação recebida no momento
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Novas solicitações enviadas pelos clientes na loja aparecerão aqui automaticamente.
              Você também pode ativar o Modo Demonstração para visualizar exemplos.
            </p>
            <button
              type="button"
              onClick={() => setUseMockData(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-xs font-semibold transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Ativar Modo Demonstração</span>
            </button>
          </div>
        ) : viewMode === 'kanban' ? (
          /* MODO KANBAN (7 Colunas) */
          <section className="overflow-x-auto pb-4">
            <div className="flex gap-3.5 min-w-max">
              {KANBAN_COLUMNS.map((col) => {
                const colQuotes = filteredQuotes.filter((q) => q.status === col.id);
                const colTotal = colQuotes.reduce((acc, q) => acc + q.estimatedAmount, 0);

                return (
                  <div
                    key={col.id}
                    className={cn(
                      'w-72 sm:w-80 bg-zinc-950/90 border border-zinc-800/90 border-t-2 rounded-xl flex flex-col max-h-[68vh] lg:max-h-[calc(100vh-330px)]',
                      col.accent
                    )}
                  >
                    {/* Cabeçalho da Coluna */}
                    <div className="p-3 border-b border-zinc-800/80 flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={cn('w-2 h-2 rounded-full shrink-0', col.dotColor)} />
                        <h3 className="text-xs font-bold text-white truncate">{col.label}</h3>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                          {colQuotes.length}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-400">
                        {formatCurrency(colTotal)}
                      </span>
                    </div>

                    {/* Cards da Coluna */}
                    <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                      {colQuotes.length === 0 ? (
                        <div className="py-8 text-center text-[11px] text-zinc-600 border border-dashed border-zinc-800/80 rounded-lg">
                          Sem cotações nesta etapa
                        </div>
                      ) : (
                        colQuotes.map((quote) => (
                          <div
                            key={quote.id}
                            className="bg-zinc-900/90 border border-zinc-800 hover:border-amber-500/50 rounded-lg p-3 space-y-2.5 transition group"
                          >
                            {/* Linha 1: RFQ + SLA */}
                            <div className="flex items-center justify-between gap-2">
                              <Link
                                href={`/cotacoes/${quote.id}`}
                                className="font-mono text-xs font-bold text-amber-400 hover:text-amber-300"
                              >
                                {quote.quoteNumber}
                              </Link>
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border',
                                  quote.slaStatus === 'critical' &&
                                    'bg-rose-500/15 text-rose-300 border-rose-500/30',
                                  quote.slaStatus === 'warning' &&
                                    'bg-amber-500/15 text-amber-300 border-amber-500/30',
                                  quote.slaStatus === 'ok' &&
                                    'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                )}
                              >
                                <Clock className="w-2.5 h-2.5" />
                                {quote.slaLabel}
                              </span>
                            </div>

                            {/* Empresa + CNPJ */}
                            <div>
                              <div className="text-xs font-bold text-white leading-snug line-clamp-1">
                                {quote.companyName}
                              </div>
                              <div className="text-[10px] font-mono text-zinc-400 mt-0.5">
                                {quote.companyCnpj}
                              </div>
                            </div>

                            {/* Departamento & Projeto */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-300 font-medium">
                                {quote.departmentName}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-400 font-mono">
                                {quote.items.length} {quote.items.length === 1 ? 'item' : 'itens'}
                              </span>
                            </div>

                            {/* Valor + Responsável */}
                            <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80">
                              <span className="text-xs font-mono font-black text-white">
                                {formatCurrency(quote.estimatedAmount)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setAssignModalQuote(quote)}
                                title="Alterar responsável"
                                className="inline-flex items-center gap-1 text-[10px] text-zinc-400 hover:text-amber-300 bg-zinc-950 px-2 py-1 rounded border border-zinc-800 transition cursor-pointer"
                              >
                                <UserCheck className="w-3 h-3" />
                                <span className="truncate max-w-[95px]">
                                  {quote.assignedToName}
                                </span>
                              </button>
                            </div>

                            {/* Mover Etapa + Abrir Editor */}
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <select
                                value={quote.status}
                                onChange={(e) =>
                                  handleMoveStage(
                                    quote.id,
                                    quote.quoteNumber,
                                    e.target.value as RfqStage
                                  )
                                }
                                aria-label="Mover etapa da cotação"
                                className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-[10px] text-zinc-300 focus:outline-none focus:border-amber-500 cursor-pointer"
                              >
                                {KANBAN_COLUMNS.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    Mover: {c.label}
                                  </option>
                                ))}
                              </select>

                              <Link
                                href={`/cotacoes/${quote.id}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[10px] font-bold transition shrink-0"
                              >
                                <span>Abrir</span>
                                <ArrowRight className="w-3 h-3" />
                              </Link>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          /* MODO LISTA DE CARDS */
          filteredQuotes.length === 0 ? (
            <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-12 text-center text-xs text-zinc-500">
              Nenhuma cotação encontrada para os filtros selecionados.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredQuotes.map((quote) => (
                <div
                  key={quote.id}
                  className="bg-zinc-950 hover:bg-zinc-900/90 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col justify-between space-y-4 shadow-xs"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <Link
                          href={`/cotacoes/${quote.id}`}
                          className="font-mono font-bold text-sm text-amber-400 hover:text-amber-300 block"
                        >
                          {quote.quoteNumber}
                        </Link>
                        {quote.projectReference && (
                          <div className="text-[11px] text-zinc-400 truncate max-w-[220px]">
                            {quote.projectReference}
                          </div>
                        )}
                      </div>

                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border shrink-0',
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

                    <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800/70 space-y-1">
                      <div className="font-semibold text-xs text-white flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span className="truncate">{quote.companyName}</span>
                      </div>
                      <div className="text-[11px] font-mono text-zinc-400">
                        {quote.companyCnpj} • {quote.deliveryCity}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-zinc-400">
                        {quote.departmentName} • {quote.items.length} itens
                      </span>

                      <select
                        value={quote.status}
                        onChange={(e) =>
                          handleMoveStage(
                            quote.id,
                            quote.quoteNumber,
                            e.target.value as RfqStage
                          )
                        }
                        className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1 text-[11px] text-zinc-200 focus:outline-none focus:border-amber-500 cursor-pointer"
                      >
                        {KANBAN_COLUMNS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => setAssignModalQuote(quote)}
                        className="text-[10px] text-zinc-400 hover:text-amber-400 block text-left"
                      >
                        Resp: {quote.assignedToName}
                      </button>
                      <div className="text-sm font-mono font-bold text-white">
                        {formatCurrency(quote.estimatedAmount)}
                      </div>
                    </div>

                    <Link
                      href={`/cotacoes/${quote.id}`}
                      className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold px-3 py-1.5 rounded-lg text-xs transition cursor-pointer shadow-sm"
                    >
                      <span>Precificar</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {/* Modal de Atribuição Rápida de Vendedor/Cotador */}
      {assignModalQuote && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Atribuir Responsável Técnico</h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {assignModalQuote.quoteNumber} • {assignModalQuote.companyName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalQuote(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-2">
              {salesTeam.map((rep) => {
                const isSelected = assignModalQuote.assignedToId === rep.id;
                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => handleAssignSalesperson(assignModalQuote, rep)}
                    className={cn(
                      'w-full text-left p-3 rounded-lg border flex items-center justify-between transition cursor-pointer',
                      isSelected
                        ? 'bg-amber-500/15 border-amber-500/40 text-white'
                        : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    )}
                  >
                    <div>
                      <div className="text-xs font-bold">{rep.name}</div>
                      <div className="text-[10px] text-zinc-400">
                        {rep.role} • {rep.department}
                      </div>
                    </div>
                    {isSelected && (
                      <span className="text-[10px] font-bold text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded">
                        Atual
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
