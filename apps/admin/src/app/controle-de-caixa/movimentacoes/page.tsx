'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Layers,
  Pencil,
  Search,
  Trash2,
  Wallet,
  Database,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import { orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { toast } from 'sonner';
import { AdminShell } from '@/components/AdminShell';
import { PeriodFilterBar } from '@/components/cash-control/PeriodFilterBar';
import { AddCashEntryDrawer } from '@/components/cash-control/AddCashEntryDrawer';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { useAuth } from '@/contexts/AuthContext';
import { cashEntriesRepo, auditRepo } from '@/lib/firestore/repository';
import {
  ALL_CATEGORY_META,
  COST_CENTER_LABELS,
  INFLOW_CATEGORY_META,
  OUTFLOW_CATEGORY_META,
  PAYMENT_METHOD_LABELS,
  isDateInRange,
  isInvestmentCategory,
  isNonOperatingInflowCategory,
  normalizeCashEntry,
  type DateRangeFilter,
  type NormalizedCashEntry,
} from '@/lib/cash-control/engine';
import type { CashDirection, CashEntry } from '@/types/finance';
import { formatCurrency, cn } from '@/lib/utils';

type NatureFilter =
  | 'all'
  | 'investimento'
  | 'despesa'
  | 'operacional_entrada'
  | 'nao_operacional_entrada';

export default function CashLedgerPage() {
  return (
    <Suspense fallback={null}>
      <CashLedgerContent />
    </Suspense>
  );
}

function CashLedgerContent() {
  const { firebaseUser, profile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const editIdParam = searchParams.get('edit');

  const [entries, setEntries] = useState<NormalizedCashEntry[]>([]);
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>({ preset: 'this_month' });
  const [directionFilter, setDirectionFilter] = useState<'all' | CashDirection>('all');
  const [natureFilter, setNatureFilter] = useState<NatureFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [costCenterFilter, setCostCenterFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [search, setSearch] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NormalizedCashEntry | null>(null);

  useEffect(() => {
    const unsub = cashEntriesRepo.subscribe(
      (docs) =>
        setEntries(
          docs.map((d) => normalizeCashEntry(d as unknown as Partial<CashEntry> & { id: string }))
        ),
      () => setEntries([]),
      orderBy('entryDate', 'desc'),
      limit(1000)
    );
  return () => unsub();
  }, []);

  const filteredEntries = useMemo(() => {
    const term = search.trim().toLowerCase();

    return entries.filter((entry) => {
      if (!isDateInRange(entry.entryDate, dateFilter)) return false;
      if (directionFilter !== 'all' && entry.direction !== directionFilter) return false;

      if (natureFilter !== 'all') {
        if (natureFilter === 'investimento') {
          if (entry.direction !== 'outflow' || !isInvestmentCategory(entry.category)) return false;
        } else if (natureFilter === 'despesa') {
          if (entry.direction !== 'outflow' || isInvestmentCategory(entry.category)) return false;
        } else if (natureFilter === 'nao_operacional_entrada') {
          if (entry.direction !== 'inflow' || !isNonOperatingInflowCategory(entry.category)) {
            return false;
          }
        } else if (natureFilter === 'operacional_entrada') {
          if (entry.direction !== 'inflow' || isNonOperatingInflowCategory(entry.category)) {
            return false;
          }
        }
      }

      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (costCenterFilter !== 'all' && entry.costCenter !== costCenterFilter) return false;
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;

      if (!term) return true;
  return (
        entry.description.toLowerCase().includes(term) ||
        entry.counterparty.toLowerCase().includes(term) ||
        entry.relatedOrderNumber.toLowerCase().includes(term) ||
        entry.invoiceOrDocNumber.toLowerCase().includes(term) ||
        entry.notes.toLowerCase().includes(term)
      );
    });
  }, [
    entries,
    dateFilter,
    directionFilter,
    natureFilter,
    categoryFilter,
    costCenterFilter,
    statusFilter,
    search,
  ]);

  const summary = useMemo(() => {
    let inflowsTotal = 0;
    let investmentsTotal = 0;
    let expensesTotal = 0;
    let paidOutTotal = 0;
    let pendingOutTotal = 0;

    for (const e of filteredEntries) {
      if (e.direction === 'inflow') {
        if (e.status === 'paid') inflowsTotal += e.amount;
      } else {
        if (isInvestmentCategory(e.category)) {
          investmentsTotal += e.amount;
        } else {
          expensesTotal += e.amount;
        }
        if (e.status === 'paid') {
          paidOutTotal += e.amount;
        } else {
          pendingOutTotal += e.amount;
        }
      }
    }

    return {
      inflowsTotal,
      investmentsTotal,
      expensesTotal,
      paidOutTotal,
      pendingOutTotal,
      count: filteredEntries.length,
    };
  }, [filteredEntries]);

  const categoryFilterOptions = useMemo(() => {
    const source =
      directionFilter === 'inflow'
        ? Object.values(INFLOW_CATEGORY_META)
        : directionFilter === 'outflow'
          ? Object.values(OUTFLOW_CATEGORY_META)
          : Object.values(ALL_CATEGORY_META);

    return source.map((cat) => ({
      value: cat.key,
      label: cat.shortLabel,
      description: cat.direction === 'inflow' ? 'Entrada' : 'Saída',
      dotColor: cat.color,
    }));
  }, [directionFilter]);

  const costCenterOptions = useMemo(
    () =>
      Object.entries(COST_CENTER_LABELS).map(([value, label]) => ({
        value,
        label,
      })),
    []
  );

  const handleToggleStatus = async (entry: NormalizedCashEntry) => {
    if (!firebaseUser) return;
    const nextStatus = entry.status === 'paid' ? 'pending' : 'paid';
    setBusyId(entry.id);
    try {
      await cashEntriesRepo.update(entry.id, {
        status: nextStatus,
        paidAt: nextStatus === 'paid' ? serverTimestamp() : null,
      });
      await auditRepo.create({
        actor: profile?.displayName || firebaseUser.email || 'Operador',
        actorUid: firebaseUser.uid,
        role: profile?.role || 'admin',
        action: 'status_change',
        entity: 'cashEntries',
        entityId: entry.id,
        summary: `Status do lançamento "${entry.description}" alterado para ${nextStatus === 'paid' ? 'Liquidado' : 'Pendente'}`,
        severity: 'info',
        unread: false,
        href: '/controle-de-caixa/movimentacoes',
        createdAtLabel: new Date().toLocaleString('pt-BR'),
      });
      toast.success(
        nextStatus === 'paid'
          ? 'Lançamento marcado como Liquidado no caixa!'
          : 'Lançamento retornado para Pendente.'
      );
    } catch (err) {
      toast.error('Erro ao alterar status', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!firebaseUser || !deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await cashEntriesRepo.remove(deleteTarget.id);
      await auditRepo.create({
        actor: profile?.displayName || firebaseUser.email || 'Operador',
        actorUid: firebaseUser.uid,
        role: profile?.role || 'admin',
        action: 'cash_entry_delete',
        entity: 'cashEntries',
        entityId: deleteTarget.id,
        summary: `Lançamento removido do Controle de Caixa: "${deleteTarget.description}" (R$ ${deleteTarget.amount.toFixed(2)})`,
        severity: 'warning',
        unread: true,
        href: '/controle-de-caixa/movimentacoes',
        createdAtLabel: new Date().toLocaleString('pt-BR'),
      });
      toast.success('Lançamento excluído e registrado em auditoria.');
      setDeleteTarget(null);
    } catch (err) {
      toast.error('Erro ao excluir lançamento', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const editingEntry = useMemo(
    () => (editIdParam ? entries.find((e) => e.id === editIdParam) ?? null : null),
    [editIdParam, entries]
  );

  const handleOpenEdit = (entry: NormalizedCashEntry) => {
    setDrawerOpen(false);
    router.replace(`/controle-de-caixa/movimentacoes?edit=${encodeURIComponent(entry.id)}`, {
      scroll: false,
    });
  };

  const handleCloseDrawer = () => {
    setDrawerOpen(false);
    if (editIdParam) {
      router.replace('/controle-de-caixa/movimentacoes', { scroll: false });
    }
  };

  return (
    <AdminShell
      title="Livro-Caixa: Entradas e Saídas"
      subtitle="Registro detalhado de aportes, capital de giro, OCs a fornecedores, impostos e despesas operacionais"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/controle-de-caixa"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-200 hover:text-white text-xs font-semibold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao Painel</span>
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar Movimentação</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {/* 4 Mini-Cards de Resumo */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Entradas Manuais (Caixa)
              </p>
              <p className="text-xl font-black font-mono text-emerald-400 mt-1">
                {formatCurrency(summary.inflowsTotal)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Investimentos (OCs & Ads)
              </p>
              <p className="text-xl font-black font-mono text-blue-400 mt-1">
                {formatCurrency(summary.investmentsTotal)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-400">
              <Layers className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Despesas Estruturais
              </p>
              <p className="text-xl font-black font-mono text-rose-300 mt-1">
                {formatCurrency(summary.expensesTotal)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-400">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Saídas Pagas vs. A Pagar
              </p>
              <p className="text-sm font-black font-mono text-white mt-1">
                {formatCurrency(summary.paidOutTotal)}{' '}
                <span className="text-amber-400 text-xs font-semibold">
                  / {formatCurrency(summary.pendingOutTotal)} pend.
                </span>
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* Barra de Filtros Combinados */}
        <section className="relative z-30 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PeriodFilterBar value={dateFilter} onChange={setDateFilter} align="left" />

            <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-[11px] font-semibold">
              {[
                { id: 'all', label: 'Todas' },
                { id: 'inflow', label: 'Entradas' },
                { id: 'outflow', label: 'Saídas' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setDirectionFilter(opt.id as 'all' | CashDirection);
                    setCategoryFilter('all');
                  }}
                  className={cn(
                    'px-2.5 py-1 rounded-md transition cursor-pointer',
                    directionFilter === opt.id
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar descrição, sócio, fornecedor, OC..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500/60"
              />
            </div>

            <FilterSelect
              value={natureFilter}
              onChange={(val) => setNatureFilter(val as NatureFilter)}
              allLabel="Natureza: Todas"
              searchable={false}
              options={[
                { value: 'investimento', label: 'Saída: Investimento (OCs / Ads)' },
                { value: 'despesa', label: 'Saída: Despesa Estrutural' },
                { value: 'nao_operacional_entrada', label: 'Entrada: Aporte / Capital de Giro' },
                { value: 'operacional_entrada', label: 'Entrada: Reembolso / Avulsa' },
              ]}
            />

            <FilterSelect
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={categoryFilterOptions}
              allLabel="Todas as Categorias"
              placeholder="Categoria..."
              searchPlaceholder="Buscar categoria..."
            />

            <FilterSelect
              value={costCenterFilter}
              onChange={setCostCenterFilter}
              options={costCenterOptions}
              allLabel="Todos Centros de Custo"
              placeholder="Centro de Custo..."
            />

            <FilterSelect
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as 'all' | 'paid' | 'pending')}
              allLabel="Status: Todos"
              searchable={false}
              options={[
                { value: 'paid', label: 'Liquidado no Caixa' },
                { value: 'pending', label: 'Pendente (A Pagar / Confirmar)' },
              ]}
            />
          </div>
        </section>

        {/* Grid Responsivo de Cards (Auditável) */}
        <section>
          {filteredEntries.length === 0 ? (
            <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
              <Database className="w-10 h-10 text-zinc-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">
                Nenhuma movimentação encontrada para os filtros atuais
              </h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Registre uma nova entrada (aporte, capital de giro, reembolso) ou saída manual para
                acompanhar seu livro-caixa em tempo real.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredEntries.map((entry) => {
                const catMeta = ALL_CATEGORY_META[entry.category];
                const isInflow = entry.direction === 'inflow';
                const isPaid = entry.status === 'paid';
                const dateLabel = entry.entryDate.toLocaleDateString('pt-BR');
                const timeLabel = entry.entryDate.toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
  return (
                  <div
                    key={entry.id}
                    className="bg-zinc-950 hover:bg-zinc-900/70 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col justify-between space-y-3.5"
                  >
                    <div className="space-y-3">
                      {/* Topo: Data/Hora + Tipo + Status 1-Clique */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          {isInflow ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                              <ArrowDownLeft className="w-3 h-3" />
                              Entrada
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                              <ArrowUpRight className="w-3 h-3" />
                              Saída
                            </span>
                          )}
                          <span className="font-mono text-[11px] text-zinc-400">
                            {dateLabel} • {timeLabel}
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={busyId === entry.id}
                          onClick={() => handleToggleStatus(entry)}
                          title="Clique para alternar entre Liquidado e Pendente"
                          className={cn(
                            'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer disabled:opacity-50',
                            isPaid
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                          )}
                        >
                          {isPaid ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Liquidado</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3" />
                              <span>Pendente</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Descrição e Contraparte */}
                      <div>
                        <h4 className="font-bold text-sm text-white leading-snug">
                          {entry.description}
                        </h4>
                        {(entry.counterparty ||
                          entry.relatedOrderNumber ||
                          entry.invoiceOrDocNumber) && (
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-zinc-400">
                            {entry.counterparty && <span>{entry.counterparty}</span>}
                            {entry.relatedOrderNumber && (
                              <span className="font-mono text-amber-400">
                                {entry.relatedOrderNumber}
                              </span>
                            )}
                            {entry.invoiceOrDocNumber && (
                              <span className="font-mono text-zinc-500">
                                Doc: {entry.invoiceOrDocNumber}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Metadados Contábeis */}
                      <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-lg p-2.5 grid grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <span className="text-[10px] text-zinc-500 block">Categoria</span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: catMeta?.color || '#64748b' }}
                            />
                            <span className="text-zinc-200 font-medium truncate">
                              {catMeta?.shortLabel || entry.category}
                            </span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-[10px] text-zinc-500 block">Centro / Meio</span>
                          <span className="text-zinc-300 font-medium block truncate mt-0.5">
                            {COST_CENTER_LABELS[entry.costCenter] || entry.costCenter} •{' '}
                            {PAYMENT_METHOD_LABELS[entry.paymentMethod] || entry.paymentMethod}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Rodapé: Valor + Ação Excluir */}
                    <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                      <div>
                        {entry.dueDate && (
                          <span className="text-[10px] font-mono text-zinc-500 block">
                            Venc.: {entry.dueDate.toLocaleDateString('pt-BR')}
                          </span>
                        )}
                        <span
                          className={cn(
                            'text-base font-mono font-black',
                            isInflow ? 'text-emerald-400' : 'text-rose-300'
                          )}
                        >
                          {isInflow ? '+ ' : '- '}
                          {formatCurrency(entry.amount)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === entry.id}
                          onClick={() => handleOpenEdit(entry)}
                          title="Editar movimentação"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-amber-400 hover:border-amber-500/40 text-xs font-semibold transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          disabled={busyId === entry.id}
                          onClick={() => setDeleteTarget(entry)}
                          title="Excluir lançamento"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-rose-400 hover:border-rose-500/40 text-xs font-semibold transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <AddCashEntryDrawer
        open={drawerOpen || Boolean(editingEntry)}
        editingEntry={editingEntry}
        onClose={handleCloseDrawer}
      />

      {/* Modal de Confirmação de Exclusão */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px]">
          <div className="fixed inset-0" onClick={() => setDeleteTarget(null)} aria-hidden="true" />
          <div className="relative z-10 w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Excluir lançamento do Livro-Caixa?</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  O registro <strong className="text-zinc-200">{deleteTarget.description}</strong>{' '}
                  ({formatCurrency(deleteTarget.amount)}) será removido permanentemente e a ação será
                  gravada no Histórico de Auditoria.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={busyId === deleteTarget.id}
                className="px-3.5 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={busyId === deleteTarget.id}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {busyId === deleteTarget.id ? 'Excluindo...' : 'Confirmar Exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
