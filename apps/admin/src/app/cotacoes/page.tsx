'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
  Plus,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { quotesRepo, usersRepo } from '@/lib/firestore/repository';
import { applyLedgerDeltaClient, subscribeGlobalLedger } from '@/lib/ledger/ledgerClient';
import type { GlobalMetricsLedger } from '@/types/ledger';
import type { AdminMockData } from '@/contexts/MockModeContext';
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
  { id: 'under_review', label: 'Em Análise', accent: 'border-t-red-600', dotColor: 'bg-[#9b111e]' },
  {
    id: 'awaiting_supplier',
    label: 'Aguard. Fornecedor',
    accent: 'border-t-red-600',
    dotColor: 'bg-[#9b111e]',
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
  const [newQuoteOpen, setNewQuoteOpen] = useState(false);
  const [quoteForm, setQuoteForm] = useState({
    companyName: '',
    companyCnpj: '',
    departmentName: 'Automação Industrial',
    projectReference: '',
    estimatedAmount: '',
    slaRemainingHours: '24',
  });

  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteForm.companyName.trim()) return;
    try {
      const num = `RFQ-${Math.floor(10000 + Math.random() * 90000)}`;
      const slaHours = Number(quoteForm.slaRemainingHours || 24);
      const estAmount = Number(quoteForm.estimatedAmount || 0);
      await quotesRepo.create({
        quoteNumber: num,
        rfqNumber: num,
        companyName: quoteForm.companyName.trim(),
        companyCnpj: quoteForm.companyCnpj.trim() || '—',
        departmentName: quoteForm.departmentName.trim() || 'Geral',
        departmentId: quoteForm.departmentName.trim() || 'geral',
        projectReference: quoteForm.projectReference.trim() || 'Cotação Direta',
        estimatedAmount: estAmount,
        estimatedTotal: estAmount,
        status: 'submitted',
        slaRemainingHours: slaHours,
        slaStatus: slaHours <= 2 ? 'critical' : 'ok',
        slaLabel: `${slaHours}h`,
        assignedToId: '',
        assignedToName: 'Não atribuído',
        items: [],
        createdAtLabel: new Date().toLocaleDateString('pt-BR'),
      });
      try {
        await applyLedgerDeltaClient({
          global: {
            'commercial.quotesTotal': 1,
            'commercial.quotesByStatus.submitted': 1,
            ...(slaHours <= 2 ? { 'commercial.quotesCriticalSla': 1 } : {}),
          },
          period: { deltas: { quotesCount: 1, quotedValue: estAmount } },
        });
      } catch {
        // não-bloqueante
      }
      setQuoteForm({
        companyName: '',
        companyCnpj: '',
        departmentName: 'Automação Industrial',
        projectReference: '',
        estimatedAmount: '',
        slaRemainingHours: '24',
      });
      setNewQuoteOpen(false);
      toast.success(`Cotação ${num} criada!`);
    } catch (err) {
      toast.error('Erro ao criar cotação', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    }
  };

  const [globalLedger, setGlobalLedger] = useState<GlobalMetricsLedger | null>(null);
  const [rawQuotes, setRawQuotes] = useState<RfqItem[]>([]);
  const [salesTeam, setSalesTeam] = useState<Array<{ id: string; name: string; role: string; department: string }>>([]);

  useEffect(() => {
    const unsubLedger = subscribeGlobalLedger(setGlobalLedger, () => setGlobalLedger(null));
    const unsubQuotes = quotesRepo.subscribe(
      (items) => {
        setRawQuotes(
          items.map((q) => ({
            ...(q as unknown as RfqItem),
            id: q.id,
            quoteNumber: String(q.quoteNumber || q.rfqNumber || q.id),
            companyName: String(q.companyName || 'Cliente B2B'),
            companyCnpj: String(q.companyCnpj || '—'),
            departmentName: String(q.departmentName || q.department || 'Geral'),
            departmentId: String(q.departmentId || q.department || 'geral'),
            estimatedAmount: Number(q.estimatedAmount ?? q.estimatedTotal ?? 0),
            status: String(q.status || 'submitted'),
            slaStatus: Number(q.slaRemainingHours ?? 24) <= 2 ? 'critical' : String(q.slaStatus || 'ok'),
            slaLabel: String(q.slaLabel || `${q.slaRemainingHours ?? 24}h`),
            assignedToId: String(q.assignedToId || ''),
            assignedToName: String(q.assignedToName || 'Não atribuído'),
            projectReference: String(q.projectReference || '—'),
            items: Array.isArray(q.items) ? q.items : [],
            createdAt: String(q.createdAtLabel || '—'),
          }))
        );
      },
      () => setRawQuotes([])
    );

    const unsubUsers = usersRepo.subscribe(
      (items) => {
        setSalesTeam(
          items
            .filter((u) => ['super_admin', 'sub_admin', 'commercial_manager', 'sales_rep'].includes(String(u.role)))
            .map((u) => ({
              id: u.id,
              name: String(u.displayName || u.name || u.email || 'Vendedor'),
              role: String(u.role || 'sales_rep'),
              department: String(u.department || 'Comercial'),
            }))
        );
      },
      () => setSalesTeam([])
    );

    return () => {
      unsubLedger();
      unsubQuotes();
      unsubUsers();
    };
  }, []);

  const departments = useMemo(() => {
    const set = new Set<string>();
    rawQuotes.forEach((q) => {
      if (q.departmentName) set.add(q.departmentName);
    });
    return Array.from(set).map((name) => ({ id: name, name, productCount: 0 }));
  }, [rawQuotes]);

  const quotes = useMemo(() => {
    return rawQuotes.map((q) => ({
      ...q,
      status: (statusOverrides[q.id] ?? q.status) as RfqStage,
      assignedToId: assigneeOverrides[q.id]?.id ?? q.assignedToId,
      assignedToName: assigneeOverrides[q.id]?.name ?? q.assignedToName,
    }));
  }, [rawQuotes, statusOverrides, assigneeOverrides]);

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
    const com = globalLedger?.commercial;
    const active = quotes.filter((q) => q.status !== 'rejected' && q.status !== 'approved');
    const totalPipeline = active.reduce((acc, q) => acc + q.estimatedAmount, 0);
    const approvedValue = quotes
      .filter((q) => q.status === 'approved')
      .reduce((acc, q) => acc + q.estimatedAmount, 0);

    if (com) {
      const byStatus = com.quotesByStatus ?? {};
      const activeCount = Math.max(
        0,
        Number(com.quotesTotal ?? 0) - Number(byStatus.approved ?? 0) - Number(byStatus.rejected ?? 0)
      );
      return {
        activeCount,
        totalPipeline,
        criticalCount: Number(com.quotesCriticalSla ?? 0),
        approvedValue,
      };
    }
    return {
      activeCount: active.length,
      totalPipeline,
      criticalCount: active.filter((q) => q.slaStatus === 'critical').length,
      approvedValue,
    };
  }, [quotes, globalLedger]);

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
          <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition cursor-pointer',
                viewMode === 'kanban'
                  ? 'bg-[#9b111e] text-white shadow-xs'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Pipeline Kanban</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition cursor-pointer',
                viewMode === 'list'
                  ? 'bg-[#9b111e] text-white shadow-xs'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              <List className="w-3.5 h-3.5" />
              <span>Métricas</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setNewQuoteOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold uppercase tracking-wide cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Cotação</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {viewMode === 'list' && (
          <>
            {/* Fragmento 1: Métricas (KPIs + Filtros) */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                    Em Negociação
                  </p>
                  <p className="text-xl font-black font-mono text-white mt-1">
                    {formatCurrency(pipelineStats.totalPipeline)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-red-600/10 border border-red-600/20 text-red-400">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                    Cotações em Aberto
                  </p>
                  <p className="text-xl font-black font-mono text-red-300 mt-1">
                    {pipelineStats.activeCount} abertas
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-red-600/10 border border-red-600/20 text-red-400">
                  <FileText className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                    Prazo Urgente (&lt; 2h)
                  </p>
                  <p className="text-xl font-black font-mono text-rose-300 mt-1">
                    {pipelineStats.criticalCount} urgentes
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
                  <AlertTriangle className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                    Aprovadas no Período
                  </p>
                  <p className="text-xl font-black font-mono text-emerald-300 mt-1">
                    {formatCurrency(pipelineStats.approvedValue)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>
            </section>

            {/* Barra de Filtros, Busca e Departamento */}
            <section className="relative z-30 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cotação, CNPJ, empresa ou código..."
                className="bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-red-600 w-full"
              />
            </div>

            {/* Filtro por Departamento */}
            <div className="w-full sm:w-auto">
              <FilterSelect
                value={selectedDepartment}
                onChange={setSelectedDepartment}
                allLabel="Todos os Departamentos"
                searchable
                searchPlaceholder="Buscar departamento..."
                icon={<Layers className="w-3.5 h-3.5" />}
                buttonClassName="w-full sm:w-auto justify-between"
                options={departments.map((dept) => ({
                  value: dept.name,
                  label: dept.name,
                  count: dept.productCount,
                }))}
              />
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
                      : 'bg-red-600/20 border-red-600/40 text-red-200'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                )}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </section>
          </>
        )}

        {/* Estado Vazio */}
        {filteredQuotes.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhuma cotação encontrada no Firestore
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Novas solicitações enviadas pelos clientes na loja aparecerão aqui em tempo real.
            </p>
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
                            className="bg-zinc-900/90 border border-zinc-800 hover:border-red-600/50 rounded-lg p-3 space-y-2.5 transition group"
                          >
                            {/* Linha 1: RFQ + SLA */}
                            <div className="flex items-center justify-between gap-2">
                              <Link
                                href={`/cotacoes/${quote.id}`}
                                className="font-mono text-xs font-bold text-red-400 hover:text-red-300"
                              >
                                {quote.quoteNumber}
                              </Link>
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border',
                                  quote.slaStatus === 'critical' &&
                                    'bg-rose-500/15 text-rose-300 border-rose-500/30',
                                  quote.slaStatus === 'warning' &&
                                    'bg-red-600/15 text-red-300 border-red-600/30',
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
                                className="inline-flex items-center gap-1 text-[10px] text-zinc-400 hover:text-red-300 bg-zinc-950 px-2 py-1 rounded border border-zinc-800 transition cursor-pointer"
                              >
                                <UserCheck className="w-3 h-3" />
                                <span className="truncate max-w-[95px]">
                                  {quote.assignedToName}
                                </span>
                              </button>
                            </div>

                            {/* Mover Etapa + Abrir Editor */}
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <FilterSelect
                                value={quote.status}
                                onChange={(val) =>
                                  handleMoveStage(quote.id, quote.quoteNumber, val as RfqStage)
                                }
                                clearable={false}
                                searchable={false}
                                className="flex-1 min-w-0"
                                buttonClassName="w-full justify-between py-1 px-2 text-[10px]"
                                options={KANBAN_COLUMNS.map((c) => ({
                                  value: c.id,
                                  label: `Mover: ${c.label}`,
                                }))}
                              />

                              <Link
                                href={`/cotacoes/${quote.id}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#9b111e] hover:bg-[#7d0d18] text-white text-[10px] font-bold transition shrink-0"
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
                          className="font-mono font-bold text-sm text-red-400 hover:text-red-300 block"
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
                            'bg-red-600/15 text-red-300 border-red-600/30',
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

                      <FilterSelect
                        value={quote.status}
                        onChange={(val) =>
                          handleMoveStage(quote.id, quote.quoteNumber, val as RfqStage)
                        }
                        clearable={false}
                        searchable={false}
                        buttonClassName="py-1 px-2.5 text-[11px]"
                        options={KANBAN_COLUMNS.map((c) => ({
                          value: c.id,
                          label: c.label,
                        }))}
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => setAssignModalQuote(quote)}
                        className="text-[10px] text-zinc-400 hover:text-red-400 block text-left"
                      >
                        Resp: {quote.assignedToName}
                      </button>
                      <div className="text-sm font-mono font-bold text-white">
                        {formatCurrency(quote.estimatedAmount)}
                      </div>
                    </div>

                    <Link
                      href={`/cotacoes/${quote.id}`}
                      className="inline-flex items-center gap-1.5 bg-[#9b111e] hover:bg-[#7d0d18] text-white font-semibold px-3 py-1.5 rounded-lg text-xs transition cursor-pointer shadow-sm"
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

      {/* SideDrawer de Atribuição Rápida de Vendedor/Cotador */}
      <SideDrawer
        open={Boolean(assignModalQuote)}
        onClose={() => setAssignModalQuote(null)}
        title="Atribuir Responsável Técnico"
        subtitle={
          assignModalQuote
            ? `${assignModalQuote.quoteNumber} • ${assignModalQuote.companyName}`
            : ''
        }
        icon={<UserCheck className="w-4 h-4" />}
        maxWidthClass="max-w-md"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setAssignModalQuote(null)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        }
      >
        {assignModalQuote && (
          <div className="space-y-2">
            {salesTeam.length === 0 ? (
              <p className="text-xs text-zinc-400 text-center py-6">
                Nenhum vendedor ou gerente comercial cadastrado em <code className="text-zinc-300">users</code>.
              </p>
            ) : (
              salesTeam.map((rep) => {
                const isSelected = assignModalQuote.assignedToId === rep.id;
                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => handleAssignSalesperson(assignModalQuote, rep)}
                    className={cn(
                      'w-full text-left p-3.5 rounded-xl border flex items-center justify-between transition cursor-pointer',
                      isSelected
                        ? 'bg-red-600/15 border-red-600/40 text-white'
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
                      <span className="text-[10px] font-bold text-red-300 bg-red-600/15 px-2 py-0.5 rounded-md">
                        Atual
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        )}
      </SideDrawer>

      <SideDrawer
        open={newQuoteOpen}
        onClose={() => setNewQuoteOpen(false)}
        title="Nova Cotação (RFQ)"
        subtitle="Registre uma solicitação de orçamento para o pipeline comercial."
        icon={<FileText className="w-4 h-4" />}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewQuoteOpen(false)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="new-quote-form"
              className="px-5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold cursor-pointer"
            >
              Criar Cotação
            </button>
          </div>
        }
      >
        <form id="new-quote-form" onSubmit={handleCreateQuote} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <input
            type="text"
            required
            value={quoteForm.companyName}
            onChange={(e) => setQuoteForm((f) => ({ ...f, companyName: e.target.value }))}
            placeholder="Empresa / Cliente *"
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            value={quoteForm.companyCnpj}
            onChange={(e) => setQuoteForm((f) => ({ ...f, companyCnpj: e.target.value }))}
            placeholder="CNPJ"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
          />
          <input
            type="text"
            value={quoteForm.departmentName}
            onChange={(e) => setQuoteForm((f) => ({ ...f, departmentName: e.target.value }))}
            placeholder="Departamento (ex: Automação)"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="number"
            step="0.01"
            value={quoteForm.estimatedAmount}
            onChange={(e) => setQuoteForm((f) => ({ ...f, estimatedAmount: e.target.value }))}
            placeholder="Valor Estimado (R$)"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
          />
          <input
            type="number"
            value={quoteForm.slaRemainingHours}
            onChange={(e) => setQuoteForm((f) => ({ ...f, slaRemainingHours: e.target.value }))}
            placeholder="Prazo SLA (horas)"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
          />
          <input
            type="text"
            value={quoteForm.projectReference}
            onChange={(e) => setQuoteForm((f) => ({ ...f, projectReference: e.target.value }))}
            placeholder="Referência / Projeto / Resumo"
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
        </form>
      </SideDrawer>
    </AdminShell>
  );
}
