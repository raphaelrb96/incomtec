'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ShoppingCart,
  Search,
  Truck,
  FileText,
  Package,
  Clock,
  ArrowRight,
  Building2,
  Database,
  Sparkles,
  CheckCircle2,
  Globe,
  Plus,
  Wallet,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { AdminShell } from '@/components/AdminShell';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { useAuth } from '@/contexts/AuthContext';
import { ordersRepo } from '@/lib/firestore/repository';
import { applyLedgerDeltaClient, subscribeGlobalLedger } from '@/lib/ledger/ledgerClient';
import type { GlobalMetricsLedger } from '@/types/ledger';
import { recordOrderPaymentInCashAction } from '@/app/actions/cash-entry-actions';
import type { AdminMockData } from '@/contexts/MockModeContext';
import { formatCurrency, cn } from '@/lib/utils';

type OrderEntry = AdminMockData['orders'][number] & {
  paymentStatus?: string;
  cashEntryId?: string;
};

const ORDER_STATUS_META: Record<string, { label: string; style: string }> = {
  pending_payment: {
    label: 'Aguard. Pagamento',
    style: 'bg-zinc-700/40 text-zinc-300 border-zinc-600/50',
  },
  awaiting_supplier_po: {
    label: 'Aguard. OC Fornecedor',
    style: 'bg-red-600/15 text-red-300 border-red-600/30',
  },
  in_transit_from_supplier: {
    label: 'Trânsito Fornecedor',
    style: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  in_separation: {
    label: 'Em Separação',
    style: 'bg-red-600/15 text-red-300 border-red-600/30',
  },
  invoiced: {
    label: 'Faturado (NF-e)',
    style: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  shipped: {
    label: 'Enviado',
    style: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  delivered: {
    label: 'Entregue',
    style: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
};

const STATUS_TABS = [
  { id: 'all', label: 'Todos' },
  { id: 'awaiting_supplier_po', label: 'Aguard. OC Fornecedor' },
  { id: 'in_transit_from_supplier', label: 'Trânsito Fornecedor' },
  { id: 'in_separation', label: 'Em Separação' },
  { id: 'shipped', label: 'Enviados' },
  { id: 'delivered', label: 'Entregues' },
];

export default function OrdersListPage() {
  const { firebaseUser } = useAuth();
  const [statusTab, setStatusTab] = useState<string>('all');
  const [sourcingFilter, setSourcingFilter] = useState<'all' | 'supplier' | 'local'>('all');
  const [search, setSearch] = useState('');
  const [globalLedger, setGlobalLedger] = useState<GlobalMetricsLedger | null>(null);
  const [orders, setOrders] = useState<OrderEntry[]>([]);
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [orderForm, setOrderForm] = useState({
    companyName: '',
    companyCnpj: '',
    purchaseOrderNumber: '',
    grandTotal: '',
    paymentMethod: 'Boleto 28/56 dias',
    shippingTerms: 'CIF',
    status: 'in_separation',
  });

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderForm.companyName.trim()) return;
    try {
      const num = `PED-${Math.floor(10000 + Math.random() * 90000)}`;
      const totalVal = Number(orderForm.grandTotal || 0);
      await ordersRepo.create({
        orderNumber: num,
        purchaseOrderNumber: orderForm.purchaseOrderNumber.trim() || `OC-${Date.now().toString().slice(-4)}`,
        companyName: orderForm.companyName.trim(),
        companyCnpj: orderForm.companyCnpj.trim() || '—',
        grandTotal: totalVal,
        total: totalVal,
        paymentMethod: orderForm.paymentMethod,
        shippingTerms: orderForm.shippingTerms,
        status: orderForm.status,
        sourceType: 'manual_admin',
        createdAtLabel: new Date().toLocaleDateString('pt-BR'),
        items: [],
      });
      try {
        await applyLedgerDeltaClient({
          global: {
            'commercial.ordersTotal': 1,
            [`commercial.ordersByStatus.${orderForm.status}`]: 1,
            'finance.revenueTotal': totalVal,
            'finance.ordersCountForAvgTicket': 1,
          },
          period: { deltas: { ordersCount: 1, revenue: totalVal } },
        });
      } catch {
        // não-bloqueante
      }
      setOrderForm({
        companyName: '',
        companyCnpj: '',
        purchaseOrderNumber: '',
        grandTotal: '',
        paymentMethod: 'Boleto 28/56 dias',
        shippingTerms: 'CIF',
        status: 'in_separation',
      });
      setNewOrderOpen(false);
      toast.success(`Pedido ${num} registrado!`);
    } catch (err) {
      toast.error('Erro ao registrar pedido', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    }
  };

  useEffect(() => {
    const unsubLedger = subscribeGlobalLedger(setGlobalLedger, () => setGlobalLedger(null));
    const unsub = ordersRepo.subscribe(
      (items) => {
        setOrders(
          items.map((o) => ({
            ...(o as unknown as OrderEntry),
            id: o.id,
            orderNumber: String(o.orderNumber || o.id),
            purchaseOrderNumber: String(o.purchaseOrderNumber || '—'),
            companyName: String(o.companyName || 'Cliente B2B'),
            companyCnpj: String(o.companyCnpj || '—'),
            status: String(o.status || 'pending_payment'),
            paymentStatus: o.paymentStatus ? String(o.paymentStatus) : 'pending',
            cashEntryId: typeof o.cashEntryId === 'string' ? o.cashEntryId : undefined,
            grandTotal: Number(o.grandTotal ?? o.total ?? 0),
            sourceType: String(o.sourceType || 'direct_cart'),
            sourceQuoteNumber: o.sourceQuoteNumber ? String(o.sourceQuoteNumber) : null,
            shippingTerms: String(o.shippingTerms || 'CIF'),
            paymentMethod: String(o.paymentMethod || 'Boleto B2B'),
            createdAt: String(o.createdAtLabel || '—'),
            items: Array.isArray(o.items) ? o.items : [],
          }))
        );
      },
      () => setOrders([])
    );
    return () => {
      unsubLedger();
      unsub();
    };
  }, []);

  const handleQuickMarkPaid = async (ord: OrderEntry) => {
    if (!firebaseUser) {
      toast.error('Sessão expirada. Faça login novamente.');
      return;
    }
    setPayingOrderId(ord.id);
    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await recordOrderPaymentInCashAction({
        idToken,
        orderId: ord.id,
      });
      if (!res.success || !res.data) {
        toast.error(res.error || 'Falha ao confirmar pagamento.');
        return;
      }
      if (res.data.alreadyRecorded) {
        toast.info(`Pedido ${ord.orderNumber} já estava lançado no Caixa.`);
      } else {
        toast.success(
          `Pedido ${ord.orderNumber} marcado como pago e lançado no Caixa (+${formatCurrency(res.data.amount)})`
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao registrar pagamento no caixa.');
    } finally {
      setPayingOrderId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      if (statusTab !== 'all' && ord.status !== statusTab) return false;
      const hasSupplierItem = ord.items.some((i) => i.sourcingType !== 'local_stock');
      if (sourcingFilter === 'supplier' && !hasSupplierItem) return false;
      if (sourcingFilter === 'local' && hasSupplierItem) return false;

      const term = search.trim().toLowerCase();
      if (!term) return true;
      return (
        ord.orderNumber.toLowerCase().includes(term) ||
        ord.purchaseOrderNumber.toLowerCase().includes(term) ||
        ord.companyName.toLowerCase().includes(term) ||
        ord.companyCnpj.includes(term) ||
        ord.items.some((i) => i.partNumber.toLowerCase().includes(term))
      );
    });
  }, [orders, statusTab, sourcingFilter, search]);

  const stats = useMemo(() => {
    const com = globalLedger?.commercial;
    const fin = globalLedger?.finance;
    if (com && fin) {
      const byStatus = com.ordersByStatus ?? {};
      const awaitingSupplier =
        Number(byStatus.awaiting_supplier_po ?? 0) +
        Number(byStatus.in_transit_from_supplier ?? 0);
      const inSeparation = Number(byStatus.in_separation ?? 0);
      return {
        totalOrders: Number(com.ordersTotal ?? 0),
        awaitingSupplier,
        inSeparation,
        totalVolume: Number(fin.revenueTotal ?? 0),
      };
    }
    return {
      totalOrders: 0,
      awaitingSupplier: 0,
      inSeparation: 0,
      totalVolume: 0,
    };
  }, [globalLedger]);

  return (
    <AdminShell
      title="Pedidos de Venda"
      subtitle="Acompanhe compras da loja, pedidos aos fornecedores, notas fiscais e entregas"
      actions={
        <button
          type="button"
          onClick={() => setNewOrderOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold uppercase tracking-wide cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Pedido</span>
        </button>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {/* KPIs de Pedidos */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Volume de Pedidos
              </p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {formatCurrency(stats.totalVolume)}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <ShoppingCart className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Aguard. Fornecedor
              </p>
              <p className="text-xl font-black font-mono text-red-300 mt-1">
                {stats.awaitingSupplier} pedidos
              </p>
              <p className="text-[10px] text-zinc-500 mt-0.5">Pedido ao fornecedor ou em trânsito</p>
            </div>
            <div className="p-2.5 rounded-xl bg-red-600/10 border border-red-600/20 text-red-400">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Em Separação (CD Local)
              </p>
              <p className="text-xl font-black font-mono text-red-300 mt-1">
                {stats.inSeparation} pedidos
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-red-600/10 border border-red-600/20 text-red-400">
              <Package className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Total de Pedidos Ativos
              </p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {stats.totalOrders} pedidos
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-red-600/10 border border-red-600/20 text-red-400">
              <Truck className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* Abas de Status + Busca e Filtro de Sourcing */}
        <section className="relative z-30 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-3.5 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-zinc-800 pb-3">
            {STATUS_TABS.map((tab) => {
              const count =
                tab.id === 'all'
                  ? orders.length
                  : orders.filter((o) => o.status === tab.id).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusTab(tab.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer',
                    statusTab === tab.id
                      ? 'bg-[#9b111e] text-white'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                  )}
                >
                  <span>{tab.label}</span>
                  <span className="text-[10px] font-mono opacity-80">({count})</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0 sm:min-w-[240px] max-w-md w-full">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar pedido, ordem de compra, CNPJ ou empresa..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
              />
            </div>

            <FilterSelect
              value={sourcingFilter}
              onChange={(val) => setSourcingFilter(val as 'all' | 'supplier' | 'local')}
              allLabel="Origem da Entrega: Todas"
              searchable={false}
              options={[
                { value: 'supplier', label: 'Com Itens via Fornecedor' },
                { value: 'local', label: '100% Pronta Entrega (Estoque Local)' },
              ]}
            />
          </div>
        </section>

        {/* Lista de Cards de Pedidos */}
        {filteredOrders.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">Nenhum pedido encontrado no Firestore</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Compras feitas na loja ou cotações aprovadas aparecerão aqui em tempo real.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredOrders.map((ord) => {
              const st = ORDER_STATUS_META[ord.status] ?? ORDER_STATUS_META.in_separation;
              const supplierItems = ord.items.filter((i) => i.sourcingType !== 'local_stock');
              const localItems = ord.items.filter((i) => i.sourcingType === 'local_stock');

              return (
                <div
                  key={ord.id}
                  className="bg-zinc-950 hover:bg-zinc-900/90 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col justify-between space-y-4 shadow-xs"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <Link
                          href={`/pedidos/${ord.id}`}
                          className="font-mono font-bold text-sm text-red-400 hover:text-red-300 block"
                        >
                          {ord.orderNumber}
                        </Link>
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 mt-0.5">
                          {ord.sourceType === 'ecommerce_realtime' ? (
                            <>
                              <Globe className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Compra Online</span>
                            </>
                          ) : (
                            <>
                              <FileText className="w-3.5 h-3.5 text-red-400" />
                              <span>{ord.sourceQuoteNumber}</span>
                            </>
                          )}
                          <span>• {ord.createdAt}</span>
                        </div>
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

                    <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800/70 space-y-1">
                      <div className="font-semibold text-xs text-white flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span className="truncate">{ord.companyName}</span>
                      </div>
                      <div className="text-[11px] font-mono text-zinc-400">
                        CNPJ: {ord.companyCnpj} • PO: <strong className="text-zinc-300">{ord.purchaseOrderNumber}</strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {localItems.length > 0 && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-semibold">
                          {localItems.length} itens CD Local
                        </span>
                      )}
                      {supplierItems.length > 0 && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/30 text-orange-300 font-semibold">
                          {supplierItems.length} itens Fornecedor
                        </span>
                      )}
                      {(ord.paymentStatus === 'paid' || ord.cashEntryId) && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold">
                          <Wallet className="w-3 h-3" />
                          <span>Pago • Caixa OK</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] text-zinc-400 truncate">
                        {ord.paymentMethod} • Frete {ord.shippingTerms}
                      </div>
                      <div className="text-sm font-mono font-bold text-white">
                        {formatCurrency(ord.grandTotal)}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {ord.paymentStatus !== 'paid' && ord.grandTotal > 0 && (
                        <button
                          type="button"
                          onClick={() => handleQuickMarkPaid(ord)}
                          disabled={payingOrderId === ord.id}
                          title="Confirmar pagamento e lançar entrada no Caixa"
                          className="inline-flex items-center gap-1 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-semibold px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer disabled:opacity-50"
                        >
                          {payingOrderId === ord.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                          <span>Marcar Pago</span>
                        </button>
                      )}
                      <Link
                        href={`/pedidos/${ord.id}`}
                        className="inline-flex items-center gap-1.5 bg-[#9b111e] hover:bg-[#7d0d18] text-white font-semibold px-3 py-1.5 rounded-lg text-xs transition cursor-pointer shadow-sm"
                      >
                        <span>Gerenciar</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <SideDrawer
        open={newOrderOpen}
        onClose={() => setNewOrderOpen(false)}
        title="Registrar Novo Pedido"
        subtitle="Crie um pedido manual vinculado ao cliente B2B."
        icon={<ShoppingCart className="w-4 h-4" />}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewOrderOpen(false)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="new-order-form"
              className="px-5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold cursor-pointer"
            >
              Salvar Pedido
            </button>
          </div>
        }
      >
        <form id="new-order-form" onSubmit={handleCreateOrder} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <input
            type="text"
            required
            value={orderForm.companyName}
            onChange={(e) => setOrderForm((f) => ({ ...f, companyName: e.target.value }))}
            placeholder="Cliente / Razão Social *"
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            value={orderForm.companyCnpj}
            onChange={(e) => setOrderForm((f) => ({ ...f, companyCnpj: e.target.value }))}
            placeholder="CNPJ"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
          />
          <input
            type="text"
            value={orderForm.purchaseOrderNumber}
            onChange={(e) => setOrderForm((f) => ({ ...f, purchaseOrderNumber: e.target.value }))}
            placeholder="Nº Ordem de Compra (OC)"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
          />
          <input
            type="number"
            step="0.01"
            required
            value={orderForm.grandTotal}
            onChange={(e) => setOrderForm((f) => ({ ...f, grandTotal: e.target.value }))}
            placeholder="Valor Total (R$) *"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
          />
          <FilterSelect
            value={orderForm.shippingTerms}
            onChange={(val) => setOrderForm((f) => ({ ...f, shippingTerms: val }))}
            clearable={false}
            searchable={false}
            buttonClassName="w-full justify-between"
            options={[
              { value: 'CIF', label: 'Frete CIF' },
              { value: 'FOB', label: 'Frete FOB' },
            ]}
          />
          <input
            type="text"
            value={orderForm.paymentMethod}
            onChange={(e) => setOrderForm((f) => ({ ...f, paymentMethod: e.target.value }))}
            placeholder="Forma de Pagamento"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <FilterSelect
            value={orderForm.status}
            onChange={(val) => setOrderForm((f) => ({ ...f, status: val }))}
            clearable={false}
            searchable={false}
            buttonClassName="w-full justify-between"
            options={[
              { value: 'pending_payment', label: 'Aguard. Pagamento' },
              { value: 'in_separation', label: 'Em Separação' },
              { value: 'awaiting_supplier_po', label: 'Aguard. OC Fornecedor' },
              { value: 'invoiced', label: 'Faturado (NF-e)' },
            ]}
          />
        </form>
      </SideDrawer>
    </AdminShell>
  );
}
