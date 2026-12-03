'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Building2,
  Search,
  CreditCard,
  ShieldCheck,
  Clock,
  ArrowRight,
  Database,
  Sparkles,
  MapPin,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { useMockMode } from '@/contexts/MockModeContext';
import { formatCurrency, cn } from '@/lib/utils';

const CUSTOMER_STATUS_META: Record<string, { label: string; style: string }> = {
  active: { label: 'Ativo / Aprovado', style: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  pending_verification: {
    label: 'Aguard. Aprovação',
    style: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  blocked_credit: {
    label: 'Crédito Bloqueado',
    style: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

export default function CustomersListPage() {
  const { useMockData, setUseMockData, mockData } = useMockMode();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const customers = useMockData ? mockData.customers : [];

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      const term = search.trim().toLowerCase();
      if (!term) return true;
      return (
        c.corporateName.toLowerCase().includes(term) ||
        c.tradeName.toLowerCase().includes(term) ||
        c.cnpj.includes(term) ||
        c.city.toLowerCase().includes(term) ||
        c.segment.toLowerCase().includes(term)
      );
    });
  }, [customers, statusFilter, search]);

  const stats = useMemo(() => {
    const activeCount = customers.filter((c) => c.status === 'active').length;
    const pendingCount = customers.filter((c) => c.status === 'pending_verification').length;
    const totalCreditGranted = customers.reduce((acc, c) => acc + c.creditLimit, 0);
    const totalCreditUsed = customers.reduce((acc, c) => acc + c.usedLimit, 0);
    return { activeCount, pendingCount, totalCreditGranted, totalCreditUsed };
  }, [customers]);

  return (
    <AdminShell
      title="Clientes B2B (Contas PJ)"
      subtitle="Carteira industrial, tabelas de preço especiais, aprovação cadastral e gestão de limite de crédito"
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {/* KPIs de Clientes B2B */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Contas PJ Ativas
              </p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {stats.activeCount} empresas
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Building2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Pendentes de Aprovação
              </p>
              <p className="text-xl font-black font-mono text-amber-300 mt-1">
                {stats.pendingCount} cadastros
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Crédito B2B Concedido
              </p>
              <p className="text-xl font-black font-mono text-amber-300 mt-1">
                {formatCurrency(stats.totalCreditGranted)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Limite em Utilização
              </p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {formatCurrency(stats.totalCreditUsed)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-orange-500/10 text-orange-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* Filtros e Busca */}
        <section className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[260px] max-w-md">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar Razão Social, CNPJ, cidade ou segmento..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            {[
              { id: 'all', label: 'Todos' },
              { id: 'active', label: 'Ativos' },
              { id: 'pending_verification', label: 'Aguard. Aprovação' },
              { id: 'blocked_credit', label: 'Bloqueados' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg border transition cursor-pointer',
                  statusFilter === opt.id
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Grid de Cards de Clientes PJ */}
        {!useMockData ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">Nenhuma empresa cadastrada ainda</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Empresas cadastradas pela loja aparecerão aqui para análise e liberação de crédito.
              Ative o Modo Demonstração para visualizar exemplos.
            </p>
            <button
              type="button"
              onClick={() => setUseMockData(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-xs font-semibold transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Ativar Demonstração</span>
            </button>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-12 text-center text-xs text-zinc-500">
            Nenhuma empresa encontrada para os filtros aplicados.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredCustomers.map((c) => {
              const st = CUSTOMER_STATUS_META[c.status] ?? CUSTOMER_STATUS_META.active;
              const pctUsed =
                c.creditLimit > 0 ? Math.min(100, Math.round((c.usedLimit / c.creditLimit) * 100)) : 0;

              return (
                <div
                  key={c.id}
                  className="bg-zinc-950 hover:bg-zinc-900/90 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col justify-between space-y-4 shadow-xs"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/clientes/${c.id}`}
                          className="font-bold text-sm text-white hover:text-amber-400 transition truncate block"
                        >
                          {c.tradeName}
                        </Link>
                        <p className="text-[11px] text-zinc-400 truncate">
                          {c.corporateName}
                        </p>
                      </div>

                      <span
                        className={cn(
                          'inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0',
                          st.style
                        )}
                      >
                        {st.label}
                      </span>
                    </div>

                    <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800/70 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-zinc-400">CNPJ: {c.cnpj}</span>
                        <div className="text-zinc-300 flex items-center gap-1 text-[11px]">
                          <MapPin className="w-3 h-3 text-zinc-500" />
                          <span>{c.city} / {c.state}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-0.5 border-t border-zinc-800/60">
                        <span>{c.segment}</span>
                        <span>Vendedor: <strong className="text-zinc-200">{c.assignedSalesperson}</strong></span>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400">Crédito B2B</span>
                        <span className="font-mono font-bold text-white">
                          {c.creditLimit > 0 ? formatCurrency(c.creditLimit) : 'À vista (sem limite)'}
                        </span>
                      </div>

                      {c.creditLimit > 0 && (
                        <div>
                          <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all duration-300',
                                pctUsed > 85 ? 'bg-rose-500' : 'bg-amber-500'
                              )}
                              style={{ width: `${pctUsed}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[10px] text-zinc-500 mt-1">
                            <span>Utilizado: {formatCurrency(c.usedLimit)}</span>
                            <span>{pctUsed}% em uso</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Total Comprado ({c.totalOrders} pedidos)</span>
                      <span className="text-sm font-mono font-bold text-white">
                        {formatCurrency(c.totalSpent)}
                      </span>
                    </div>

                    <Link
                      href={`/clientes/${c.id}`}
                      className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold px-3 py-1.5 rounded-lg text-xs transition cursor-pointer shadow-sm"
                    >
                      <span>Visão 360°</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
