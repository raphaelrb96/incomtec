'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Building2,
  ShieldCheck,
  CreditCard,
  Users,
  ShoppingCart,
  FileText,
  StickyNote,
  SearchCheck,
  CheckCircle2,
  Ban,
  Plus,
  Mail,
  Phone,
  Database,
  Sparkles,
  Save,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { useMockMode, type AdminMockData } from '@/contexts/MockModeContext';
import { formatCurrency, cn } from '@/lib/utils';

type MockCustomer = AdminMockData['customers'][number];

function Customer360Content() {
  const params = useParams<{ id: string }>();
  const customerId = params?.id;
  const { useMockData, setUseMockData, mockData } = useMockMode();

  const sourceCustomer = useMemo(() => {
    if (!useMockData) return null;
    return mockData.customers.find((c) => c.id === customerId) ?? null;
  }, [useMockData, mockData.customers, customerId]);

  const [customer, setCustomer] = useState<MockCustomer | null>(null);
  const [activeTab, setActiveTab] = useState<'historico' | 'contatos' | 'crm'>('historico');

  // Edição de crédito B2B
  const [creditInput, setCreditInput] = useState<number>(0);
  const [priceTableInput, setPriceTableInput] = useState<string>('Tabela Padrão');

  // Nova nota CRM
  const [noteInput, setNoteInput] = useState('');

  // Novo contato autorizado
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactRole, setContactRole] = useState('Comprador Técnico');

  useEffect(() => {
    if (!sourceCustomer) {
      setCustomer(null);
      return;
    }
    setCustomer({
      ...sourceCustomer,
      contacts: sourceCustomer.contacts.map((ct) => ({ ...ct })),
      notes: sourceCustomer.notes.map((n) => ({ ...n })),
      paymentTermsAllowed: [...sourceCustomer.paymentTermsAllowed],
    });
    setCreditInput(sourceCustomer.creditLimit);
    setPriceTableInput(sourceCustomer.priceTable);
  }, [sourceCustomer]);

  const companyOrders = useMemo(() => {
    if (!useMockData || !customer) return [];
    return mockData.orders.filter((o) => o.companyId === customer.id);
  }, [useMockData, customer, mockData.orders]);

  const companyQuotes = useMemo(() => {
    if (!useMockData || !customer) return [];
    return mockData.rfqList.filter((q) => q.companyCnpj === customer.cnpj);
  }, [useMockData, customer, mockData.rfqList]);

  if (!useMockData || !customer) {
    return (
      <AdminShell title="Perfil 360° — Cliente PJ" subtitle="Crédito B2B, histórico e contatos">
        <div className="max-w-xl mx-auto mt-10 bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-10 text-center space-y-4">
          <Database className="w-10 h-10 text-zinc-600 mx-auto" />
          <h2 className="text-sm font-bold text-white">
            {!useMockData
              ? 'Modo Demonstração desativado — Empresa não encontrada'
              : `Cliente "${customerId}" não encontrado`}
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/clientes"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 hover:text-white text-xs font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar aos Clientes</span>
            </Link>
            {!useMockData && (
              <button
                type="button"
                onClick={() => setUseMockData(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-200 text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ativar Demonstração</span>
              </button>
            )}
          </div>
        </div>
      </AdminShell>
    );
  }

  const availableLimit = Math.max(0, customer.creditLimit - customer.usedLimit);
  const usedPct =
    customer.creditLimit > 0
      ? Math.min(100, Math.round((customer.usedLimit / customer.creditLimit) * 100))
      : 0;

  const handleSaveCredit = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomer((prev) =>
      prev
        ? {
            ...prev,
            creditLimit: creditInput,
            priceTable: priceTableInput,
            status: creditInput > 0 ? 'active' : prev.status,
          }
        : prev
    );
    toast.success('Política de crédito e tabela atualizadas!', {
      description: `Limite de ${formatCurrency(creditInput)} e ${priceTableInput} aplicados.`,
    });
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setCustomer((prev) =>
      prev
        ? {
            ...prev,
            notes: [
              {
                id: `cn-${Date.now()}`,
                author: 'Operador Central',
                text: noteInput.trim(),
                createdAt: 'Agora',
              },
              ...prev.notes,
            ],
          }
        : prev
    );
    setNoteInput('');
    toast.success('Anotação CRM registrada');
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim()) return;
    setCustomer((prev) =>
      prev
        ? {
            ...prev,
            contacts: [
              ...prev.contacts,
              {
                id: `ct-${Date.now()}`,
                name: contactName.trim(),
                email: contactEmail.trim(),
                phone: '(11) 0000-0000',
                role: contactRole,
                isPrimary: false,
              },
            ],
          }
        : prev
    );
    setContactName('');
    setContactEmail('');
    toast.success('Usuário autorizado adicionado à conta PJ');
  };

  return (
    <AdminShell
      title={`${customer.corporateName} — Visão 360°`}
      subtitle={`CNPJ: ${customer.cnpj} • IE: ${customer.stateRegistration} • ${customer.city}/${customer.state}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/clientes"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar</span>
          </Link>

          <button
            type="button"
            onClick={() =>
              toast.success('Consulta Receita Federal / Sintegra OK', {
                description: `CNPJ ${customer.cnpj} ATIVO e habilitado para emissão de NF-e.`,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 text-xs font-semibold cursor-pointer"
          >
            <SearchCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Consultar Receita / Sintegra</span>
          </button>

          {customer.status !== 'blocked_credit' ? (
            <button
              type="button"
              onClick={() => {
                setCustomer((prev) => (prev ? { ...prev, status: 'blocked_credit' } : prev));
                toast.warning('Faturamento a prazo bloqueado para esta conta PJ');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs font-semibold cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>Bloquear Crédito</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCustomer((prev) => (prev ? { ...prev, status: 'active' } : prev));
                toast.success('Conta PJ reativada com crédito liberado');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Reativar Conta</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-5 max-w-[1600px] mx-auto">
        {/* Painel de Crédito B2B & Dados Comerciais */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-400" />
                Painel de Crédito Corporativo (Faturamento B2B)
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                {customer.priceTable}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-4 text-xs">
              <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-3">
                <span className="text-[10px] uppercase text-zinc-400 block">Limite Total</span>
                <span className="text-base font-black font-mono text-white">
                  {formatCurrency(customer.creditLimit)}
                </span>
              </div>
              <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-3">
                <span className="text-[10px] uppercase text-zinc-400 block">Em Utilização</span>
                <span className="text-base font-black font-mono text-amber-300">
                  {formatCurrency(customer.usedLimit)}
                </span>
              </div>
              <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-3">
                <span className="text-[10px] uppercase text-zinc-400 block">Disponível</span>
                <span className="text-base font-black font-mono text-emerald-400">
                  {formatCurrency(availableLimit)}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-zinc-400">
                <span>Consumo do limite concedido</span>
                <span className="font-mono font-bold text-white">{usedPct}%</span>
              </div>
              <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    usedPct > 85 ? 'bg-rose-500' : 'bg-gradient-to-r from-amber-500 to-emerald-400'
                  )}
                  style={{ width: `${usedPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-zinc-400 mr-1">Prazos liberados:</span>
              {customer.paymentTermsAllowed.map((term) => (
                <span
                  key={term}
                  className="text-[10px] font-semibold px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-200"
                >
                  {term}
                </span>
              ))}
            </div>
          </div>

          {/* Formulário Rápido de Ajuste de Limite & Tabela */}
          <form
            onSubmit={handleSaveCredit}
            className="lg:col-span-5 bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4 text-xs"
          >
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Revisar Limite & Tabela de Preço
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="font-semibold text-zinc-300 block">Novo Limite (R$)</label>
                <input
                  type="number"
                  min={0}
                  step="1000"
                  value={creditInput}
                  onChange={(e) => setCreditInput(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 font-mono font-bold text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-semibold text-zinc-300 block">Tabela de Preços</label>
                <FilterSelect
                  value={priceTableInput}
                  onChange={setPriceTableInput}
                  clearable={false}
                  searchable={false}
                  buttonClassName="w-full justify-between"
                  options={[
                    { value: 'Tabela Padrão', label: 'Tabela Padrão' },
                    { value: 'Tabela Integrador', label: 'Tabela Integrador' },
                    { value: 'Tabela Revenda', label: 'Tabela Revenda' },
                    { value: 'Tabela OEM', label: 'Tabela OEM' },
                    { value: 'Tabela Contrato', label: 'Tabela Contrato' },
                  ]}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-zinc-400">
                Vendedor: <strong className="text-zinc-200">{customer.assignedSalesperson}</strong>
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Salvar Política</span>
              </button>
            </div>
          </form>
        </section>

        {/* Abas 360°: Pedidos & Cotações | Contatos | Anotações CRM */}
        <section className="bg-zinc-950 border border-zinc-800/90 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800 flex flex-wrap gap-2">
            {[
              {
                id: 'historico',
                label: `Pedidos (${companyOrders.length}) & Cotações (${companyQuotes.length})`,
                icon: ShoppingCart,
              },
              {
                id: 'contatos',
                label: `Usuários Autorizados (${customer.contacts.length})`,
                icon: Users,
              },
              {
                id: 'crm',
                label: `Anotações CRM (${customer.notes.length})`,
                icon: StickyNote,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as 'historico' | 'contatos' | 'crm')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer',
                    activeTab === tab.id
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-5">
            {activeTab === 'historico' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
                {/* Pedidos da Empresa */}
                <div className="space-y-3">
                  <h4 className="font-bold text-white flex items-center gap-1.5">
                    <ShoppingCart className="w-4 h-4 text-emerald-400" />
                    Pedidos Recentes
                  </h4>
                  {companyOrders.length === 0 ? (
                    <p className="text-zinc-500 border border-dashed border-zinc-800 rounded-lg p-6 text-center">
                      Nenhum pedido registrado para esta empresa.
                    </p>
                  ) : (
                    companyOrders.map((o) => (
                      <Link
                        key={o.id}
                        href={`/pedidos/${o.id}`}
                        className="block p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 hover:border-amber-500/50 transition"
                      >
                        <div className="flex justify-between font-mono font-bold">
                          <span className="text-amber-400">{o.orderNumber}</span>
                          <span className="text-white">{formatCurrency(o.grandTotal)}</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-zinc-400 mt-1">
                          <span>PO: {o.purchaseOrderNumber}</span>
                          <span>{o.createdAt}</span>
                        </div>
                      </Link>
                    ))
                  )}
                </div>

                {/* Cotações da Empresa */}
                <div className="space-y-3">
                  <h4 className="font-bold text-white flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-amber-400" />
                    Cotações (RFQ)
                  </h4>
                  {companyQuotes.length === 0 ? (
                    <p className="text-zinc-500 border border-dashed border-zinc-800 rounded-lg p-6 text-center">
                      Nenhuma cotação aberta para esta empresa.
                    </p>
                  ) : (
                    companyQuotes.map((q) => (
                      <Link
                        key={q.id}
                        href={`/cotacoes/${q.id}`}
                        className="block p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 hover:border-amber-500/50 transition"
                      >
                        <div className="flex justify-between font-mono font-bold">
                          <span className="text-amber-300">{q.quoteNumber}</span>
                          <span className="text-white">{formatCurrency(q.estimatedAmount)}</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-zinc-400 mt-1">
                          <span className="truncate pr-2">{q.projectReference}</span>
                          <span className="shrink-0">{q.slaLabel}</span>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'contatos' && (
              <div className="space-y-4 text-xs">
                <form onSubmit={handleAddContact} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Nome do comprador / engenheiro..."
                    className="flex-1 min-w-[180px] bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-white"
                  />
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="E-mail corporativo..."
                    className="flex-1 min-w-[180px] bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-white"
                  />
                  <FilterSelect
                    value={contactRole}
                    onChange={setContactRole}
                    clearable={false}
                    searchable={false}
                    options={[
                      { value: 'Comprador Técnico', label: 'Comprador Técnico' },
                      { value: 'Aprovador Financeiro', label: 'Aprovador Financeiro' },
                      { value: 'Engenheiro de Automação', label: 'Engenheiro de Automação' },
                    ]}
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Vincular</span>
                  </button>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {customer.contacts.map((ct) => (
                    <div
                      key={ct.id}
                      className="p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">{ct.name}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-amber-300">
                          {ct.role}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 flex items-center gap-1.5">
                        <Mail className="w-3 h-3" /> {ct.email}
                      </p>
                      <p className="text-[11px] text-zinc-400 flex items-center gap-1.5">
                        <Phone className="w-3 h-3" /> {ct.phone}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'crm' && (
              <div className="space-y-4 text-xs">
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Registrar observação interna, negociação ou follow-up..."
                    className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold cursor-pointer"
                  >
                    Salvar Nota
                  </button>
                </form>

                {customer.notes.length === 0 ? (
                  <p className="text-zinc-500 text-center py-6">
                    Nenhuma anotação CRM registrada ainda.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {customer.notes.map((n) => (
                      <div
                        key={n.id}
                        className="p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 space-y-1"
                      >
                        <div className="flex justify-between text-[11px] text-zinc-400">
                          <strong className="text-zinc-200">{n.author}</strong>
                          <span>{n.createdAt}</span>
                        </div>
                        <p className="text-zinc-300 leading-relaxed">{n.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

export default function CustomerDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 p-6 flex items-center justify-center">
          <div className="w-full max-w-4xl space-y-4 animate-pulse">
            <div className="h-14 bg-zinc-900 border border-zinc-800 rounded-xl" />
            <div className="h-96 bg-zinc-900 border border-zinc-800 rounded-xl" />
          </div>
        </div>
      }
    >
      <Customer360Content />
    </Suspense>
  );
}
