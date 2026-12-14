'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
  MapPin,
  Plus,
} from 'lucide-react';
import { toast } from 'sonner';
import { AdminShell } from '@/components/AdminShell';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { customersRepo } from '@/lib/firestore/repository';
import { applyLedgerDeltaClient, subscribeGlobalLedger } from '@/lib/ledger/ledgerClient';
import type { GlobalMetricsLedger } from '@/types/ledger';
import type { AdminMockData } from '@/contexts/MockModeContext';
import { formatCurrency, cn } from '@/lib/utils';

type CustomerItem = AdminMockData['customers'][number];

const CUSTOMER_STATUS_META: Record<string, { label: string; style: string }> = {
  active: { label: 'Ativo / Aprovado', style: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  pending_verification: {
    label: 'Aguard. Aprovação',
    style: 'bg-red-600/15 text-red-300 border-red-600/30',
  },
  blocked_credit: {
    label: 'Crédito Bloqueado',
    style: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

export default function CustomersListPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [globalLedger, setGlobalLedger] = useState<GlobalMetricsLedger | null>(null);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [customerForm, setCustomerForm] = useState({
    corporateName: '',
    tradeName: '',
    cnpj: '',
    email: '',
    phone: '',
    city: '',
    state: '',
    segment: 'Industrial',
    creditLimit: '50000',
    priceTier: 'Padrão',
  });

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerForm.corporateName.trim() || !customerForm.cnpj.trim()) return;
    try {
      await customersRepo.create({
        corporateName: customerForm.corporateName.trim(),
        tradeName: customerForm.tradeName.trim() || customerForm.corporateName.trim(),
        cnpj: customerForm.cnpj.trim(),
        email: customerForm.email.trim(),
        phone: customerForm.phone.trim(),
        city: customerForm.city.trim() || '—',
        state: customerForm.state.trim() || '',
        segment: customerForm.segment.trim() || 'Industrial',
        status: 'active',
        creditLimit: Number(customerForm.creditLimit || 0),
        usedLimit: 0,
        priceTier: customerForm.priceTier || 'Padrão',
        assignedSalesperson: 'Equipe Comercial',
        totalSpent: 0,
        totalOrders: 0,
      });
      try {
        await applyLedgerDeltaClient({
          global: {
            'commercial.customersTotal': 1,
            'commercial.customersActive': 1,
          },
          period: { deltas: { customersCreated: 1 } },
        });
      } catch {
        // não-bloqueante
      }
      setCustomerForm({
        corporateName: '',
        tradeName: '',
        cnpj: '',
        email: '',
        phone: '',
        city: '',
        state: '',
        segment: 'Industrial',
        creditLimit: '50000',
        priceTier: 'Padrão',
      });
      setNewCustomerOpen(false);
      toast.success('Cliente B2B cadastrado com sucesso!');
    } catch (err) {
      toast.error('Erro ao cadastrar cliente', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    }
  };

  useEffect(() => {
    const unsubLedger = subscribeGlobalLedger(setGlobalLedger, () => setGlobalLedger(null));
    const unsub = customersRepo.subscribe(
      (items) => {
        setCustomers(
          items.map((c) => ({
            ...(c as unknown as CustomerItem),
            id: c.id,
            corporateName: String(c.corporateName || c.companyName || 'Empresa sem nome'),
            tradeName: String(c.tradeName || c.corporateName || ''),
            cnpj: String(c.cnpj || '—'),
            city: String(c.city || '—'),
            state: String(c.state || ''),
            segment: String(c.segment || 'Industrial'),
            status: String(c.status || 'active'),
            creditLimit: Number(c.creditLimit ?? 0),
            usedLimit: Number(c.usedLimit ?? 0),
            priceTier: String(c.priceTier || 'Padrão'),
            assignedSalesperson: String(c.assignedSalesperson || 'Equipe Comercial'),
            totalSpent: Number(c.totalSpent ?? 0),
            totalOrders: Number(c.totalOrders ?? 0),
          }))
        );
      },
      () => setCustomers([])
    );
    return () => {
      unsubLedger();
      unsub();
    };
  }, []);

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
    const com = globalLedger?.commercial;
    const activeCount = com ? Number(com.customersActive ?? 0) : customers.filter((c) => c.status === 'active').length;
    const pendingCount = com
      ? Math.max(0, Number(com.customersTotal ?? 0) - Number(com.customersActive ?? 0))
      : customers.filter((c) => c.status === 'pending_verification').length;
    const totalCreditGranted = customers.reduce((acc, c) => acc + c.creditLimit, 0);
    const totalCreditUsed = customers.reduce((acc, c) => acc + c.usedLimit, 0);
    return { activeCount, pendingCount, totalCreditGranted, totalCreditUsed };
  }, [customers, globalLedger]);

  return (
    <AdminShell
      title="Clientes B2B (Contas PJ)"
      subtitle="Carteira industrial, tabelas de preço especiais, aprovação cadastral e gestão de limite de crédito"
      actions={
        <button
          type="button"
          onClick={() => setNewCustomerOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold uppercase tracking-wide cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Cliente</span>
        </button>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {/* KPIs de Clientes B2B */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Contas PJ Ativas
              </p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {stats.activeCount} empresas
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Building2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Pendentes de Aprovação
              </p>
              <p className="text-xl font-black font-mono text-red-300 mt-1">
                {stats.pendingCount} cadastros
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-red-600/10 border border-red-600/20 text-red-400">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Crédito B2B Concedido
              </p>
              <p className="text-xl font-black font-mono text-red-300 mt-1">
                {formatCurrency(stats.totalCreditGranted)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-red-600/10 border border-red-600/20 text-red-400">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Limite em Utilização
              </p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {formatCurrency(stats.totalCreditUsed)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-red-600/10 border border-red-600/20 text-red-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* Filtros e Busca */}
        <section className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[260px] max-w-md">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar Razão Social, CNPJ, cidade ou segmento..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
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
                  'px-3 py-1.5 rounded-xl border transition cursor-pointer',
                  statusFilter === opt.id
                    ? 'bg-[#9b111e] border-red-600 text-white font-bold'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Grid de Cards de Clientes PJ */}
        {filteredCustomers.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-2xl p-12 text-center space-y-3">
            <Database className="w-9 h-9 text-red-400/70 mx-auto" />
            <h3 className="text-sm font-bold text-white">Nenhuma empresa encontrada no Firestore</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Empresas cadastradas na coleção <code className="text-zinc-300">customers</code> aparecerão aqui para análise e gestão de crédito.
            </p>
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
                          className="font-bold text-sm text-white hover:text-red-400 transition truncate block"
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
                                pctUsed > 85 ? 'bg-rose-500' : 'bg-[#9b111e]'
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
                      className="inline-flex items-center gap-1.5 bg-[#9b111e] hover:bg-[#7d0d18] text-white font-semibold px-3 py-1.5 rounded-lg text-xs transition cursor-pointer shadow-sm"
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

      <SideDrawer
        open={newCustomerOpen}
        onClose={() => setNewCustomerOpen(false)}
        title="Cadastrar Cliente B2B (PJ)"
        subtitle="Adicione uma empresa à carteira com limite de crédito e tabela de preço."
        icon={<Building2 className="w-4 h-4" />}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewCustomerOpen(false)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="new-customer-form"
              className="px-5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold cursor-pointer"
            >
              Salvar Cliente
            </button>
          </div>
        }
      >
        <form id="new-customer-form" onSubmit={handleCreateCustomer} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <input
            type="text"
            required
            value={customerForm.corporateName}
            onChange={(e) => setCustomerForm((f) => ({ ...f, corporateName: e.target.value }))}
            placeholder="Razão Social *"
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            value={customerForm.tradeName}
            onChange={(e) => setCustomerForm((f) => ({ ...f, tradeName: e.target.value }))}
            placeholder="Nome Fantasia"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            required
            value={customerForm.cnpj}
            onChange={(e) => setCustomerForm((f) => ({ ...f, cnpj: e.target.value }))}
            placeholder="CNPJ *"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
          />
          <input
            type="email"
            value={customerForm.email}
            onChange={(e) => setCustomerForm((f) => ({ ...f, email: e.target.value }))}
            placeholder="E-mail de Compras"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            value={customerForm.phone}
            onChange={(e) => setCustomerForm((f) => ({ ...f, phone: e.target.value }))}
            placeholder="Telefone / WhatsApp"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            value={customerForm.city}
            onChange={(e) => setCustomerForm((f) => ({ ...f, city: e.target.value }))}
            placeholder="Cidade"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            value={customerForm.state}
            onChange={(e) => setCustomerForm((f) => ({ ...f, state: e.target.value }))}
            placeholder="UF (ex: SP, SC)"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            value={customerForm.segment}
            onChange={(e) => setCustomerForm((f) => ({ ...f, segment: e.target.value }))}
            placeholder="Segmento Industrial"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="number"
            value={customerForm.creditLimit}
            onChange={(e) => setCustomerForm((f) => ({ ...f, creditLimit: e.target.value }))}
            placeholder="Limite de Crédito (R$)"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
          />
        </form>
      </SideDrawer>
    </AdminShell>
  );
}
