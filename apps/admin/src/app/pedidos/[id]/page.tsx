'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CheckCircle2,
  Truck,
  FileText,
  Package,
  Building2,
  MapPin,
  CreditCard,
  Download,
  Send,
  Clock,
  Sparkles,
  Database,
  ExternalLink,
  Loader2,
  Wallet,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { useAuth } from '@/contexts/AuthContext';
import { useMockMode, type AdminMockData } from '@/contexts/MockModeContext';
import { ordersRepo } from '@/lib/firestore/repository';
import { recordOrderPaymentInCashAction } from '@/app/actions/cash-entry-actions';
import { formatCurrency, cn } from '@/lib/utils';

type MockOrder = AdminMockData['orders'][number];
type OrderDetailState = MockOrder & { cashEntryId?: string };

const STEPPER_STEPS = [
  { id: 'payment', label: 'Pagamento' },
  { id: 'supplier', label: 'Pedido ao Fornecedor' },
  { id: 'separation', label: 'Separação' },
  { id: 'invoiced', label: 'Nota Fiscal' },
  { id: 'shipped', label: 'Enviado' },
  { id: 'delivered', label: 'Entregue' },
];

function getStepIndex(status: string) {
  switch (status) {
    case 'pending_payment':
      return 0;
    case 'awaiting_supplier_po':
    case 'in_transit_from_supplier':
      return 1;
    case 'in_separation':
      return 2;
    case 'invoiced':
      return 3;
    case 'shipped':
      return 4;
    case 'delivered':
      return 5;
    default:
      return 2;
  }
}

function OrderDetailContent() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id;
  const { firebaseUser } = useAuth();
  const { useMockData, setUseMockData, mockData } = useMockMode();

  const sourceOrder = useMemo(() => {
    if (!useMockData) return null;
    return mockData.orders.find((o) => o.id === orderId) ?? null;
  }, [useMockData, mockData.orders, orderId]);

  const [order, setOrder] = useState<OrderDetailState | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);
  const [carrierInput, setCarrierInput] = useState('Braspress Transportes');
  const [trackingInput, setTrackingInput] = useState('');

  useEffect(() => {
    if (useMockData) {
      if (!sourceOrder) {
        setOrder(null);
        return;
      }
      setOrder({
        ...sourceOrder,
        items: sourceOrder.items.map((i) => ({ ...i })),
        invoices: sourceOrder.invoices.map((inv) => ({ ...inv })),
        shipments: sourceOrder.shipments.map((sh) => ({ ...sh })),
      });
      return;
    }

    if (!orderId) {
      setOrder(null);
      return;
    }

    let cancelled = false;
    setLoadingOrder(true);
    ordersRepo
      .getById(orderId)
      .then((doc) => {
        if (cancelled) return;
        if (!doc) {
          setOrder(null);
          return;
        }
        const d = doc as unknown as Record<string, unknown>;
        const rawItems = Array.isArray(d.items) ? (d.items as OrderDetailState['items']) : [];
        const rawInvoices = Array.isArray(d.invoices)
          ? (d.invoices as OrderDetailState['invoices'])
          : [];
        const rawShipments = Array.isArray(d.shipments)
          ? (d.shipments as OrderDetailState['shipments'])
          : [];
        const addrObj = d.shippingAddress as Record<string, unknown> | undefined;
        const formattedAddr =
          typeof d.deliveryAddress === 'string' && d.deliveryAddress
            ? d.deliveryAddress
            : addrObj
            ? `${String(addrObj.street || '')}, ${String(addrObj.number || 'S/N')} — ${String(addrObj.city || '')}/${String(addrObj.state || '')} (CEP ${String(addrObj.zipCode || '')})`
            : 'Endereço não informado';
        const grandTotal = Number(d.grandTotal ?? d.total ?? 0);
        const shippingCost = Number(d.shippingCost ?? 0);
        setOrder({
          id: String(d.id || orderId),
          orderNumber: String(d.orderNumber || orderId),
          purchaseOrderNumber: String(d.purchaseOrderNumber || '—'),
          companyId: String(d.companyId || d.userId || ''),
          companyName: String(d.companyName || 'Cliente B2B'),
          companyCnpj: String(d.companyCnpj || d.customerCnpj || '—'),
          buyerName: String(d.buyerName || d.userName || 'Comprador B2B'),
          createdAt: String(d.createdAtLabel || 'Hoje'),
          status: String(d.status || 'pending_payment') as OrderDetailState['status'],
          paymentStatus: String(d.paymentStatus || 'pending'),
          paymentMethod: String(d.paymentMethod || 'pix'),
          sourceType: String(d.sourceType || 'direct_cart'),
          sourceQuoteNumber: d.sourceQuoteNumber ? String(d.sourceQuoteNumber) : null,
          shippingTerms: String(d.shippingTerms || 'CIF'),
          deliveryAddress: formattedAddr,
          subtotal: Number(d.subtotal ?? Math.max(0, grandTotal - shippingCost)),
          taxTotal: Number(d.taxTotal ?? 0),
          shippingCost,
          grandTotal,
          cashEntryId: typeof d.cashEntryId === 'string' ? d.cashEntryId : undefined,
          items: rawItems.map((i) => ({ ...i })),
          invoices: rawInvoices.map((inv) => ({ ...inv })),
          shipments: rawShipments.map((sh) => ({ ...sh })),
        });
      })
      .catch((err) => {
        console.error('[OrderDetail] Erro ao carregar pedido:', err);
        if (!cancelled) setOrder(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingOrder(false);
      });

    return () => {
      cancelled = true;
    };
  }, [useMockData, sourceOrder, orderId]);

  if (loadingOrder) {
    return (
      <AdminShell title="Detalhe do Pedido" subtitle="Gestão híbrida, NF-e e expedição">
        <div className="max-w-xl mx-auto mt-10 bg-zinc-950 border border-zinc-800 rounded-xl p-10 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-amber-400 animate-spin mx-auto" />
          <p className="text-xs text-zinc-400">Carregando dados do pedido no Firestore...</p>
        </div>
      </AdminShell>
    );
  }

  if (!order) {
    return (
      <AdminShell title="Detalhe do Pedido" subtitle="Gestão híbrida, NF-e e expedição">
        <div className="max-w-xl mx-auto mt-10 bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-10 text-center space-y-4">
          <Database className="w-10 h-10 text-zinc-600 mx-auto" />
          <h2 className="text-sm font-bold text-white">
            {!useMockData
              ? `Pedido "${orderId}" não encontrado no Firestore`
              : `Pedido "${orderId}" não encontrado`}
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/pedidos"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 hover:text-white text-xs font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar aos Pedidos</span>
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

  const currentStep = getStepIndex(order.status);

  const handleMarkOrderPaid = async () => {
    if (!order) return;
    if (useMockData) {
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              paymentStatus: 'paid',
              status: prev.status === 'pending_payment' ? 'payment_approved' : prev.status,
            }
          : prev
      );
      toast.success('Pagamento marcado como pago (Modo Demonstração — sem gravação no Caixa real).');
      return;
    }

    if (!firebaseUser) {
      toast.error('Sessão expirada. Faça login novamente.');
      return;
    }

    setMarkingPaid(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await recordOrderPaymentInCashAction({
        idToken,
        orderId: order.id,
      });
      if (!res.success || !res.data) {
        toast.error(res.error || 'Erro ao confirmar pagamento.');
        return;
      }
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              paymentStatus: 'paid',
              cashEntryId: res.data!.cashEntryId,
              status: prev.status === 'pending_payment' ? 'payment_approved' : prev.status,
            }
          : prev
      );
      if (res.data.alreadyRecorded) {
        toast.info('Este pedido já estava lançado no Controle de Caixa.');
      } else {
        toast.success(
          `Pagamento confirmado e lançado no Caixa (+${formatCurrency(res.data.amount)})`
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao lançar pagamento no caixa.');
    } finally {
      setMarkingPaid(false);
    }
  };

  const handleIssueSupplierPo = (itemId: string) => {
    const generatedPo = `OC-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    setOrder((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        status: prev.status === 'awaiting_supplier_po' ? 'in_transit_from_supplier' : prev.status,
        items: prev.items.map((it) =>
          it.id === itemId
            ? { ...it, supplierPurchaseOrderNumber: generatedPo, supplierStatus: 'po_sent' }
            : it
        ),
      };
    });
    toast.success(`Ordem de Compra ${generatedPo} emitida ao fornecedor!`, {
      description: 'Status atualizado para acompanhamento de cross-docking.',
    });
  };

  const handleEmitNfe = () => {
    const nfeNum = `000.045.${Math.floor(900 + Math.random() * 99)}`;
    const newInvoice = {
      nfeNumber: nfeNum,
      nfeSeries: '1',
      nfeAccessKey: `4226118442969500011155001${nfeNum.replace(/\./g, '')}1409821345`,
      issuedAt: 'Agora',
    };
    setOrder((prev) =>
      prev
        ? {
            ...prev,
            status: 'invoiced',
            invoices: [newInvoice, ...prev.invoices],
          }
        : prev
    );
    toast.success(`NF-e ${nfeNum} autorizada na SEFAZ!`, {
      description: 'XML e DANFE disponibilizados na área do cliente.',
    });
  };

  const handleRegisterShipment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingInput.trim()) {
      toast.error('Informe o código de rastreamento da transportadora.');
      return;
    }
    const newShipment = {
      id: `ship-${Date.now()}`,
      carrierName: carrierInput,
      trackingNumber: trackingInput.trim().toUpperCase(),
      shippedAt: 'Agora',
    };
    setOrder((prev) =>
      prev
        ? {
            ...prev,
            status: 'shipped',
            shipments: [newShipment, ...prev.shipments],
          }
        : prev
    );
    setTrackingInput('');
    toast.success('Expedição registrada e cliente notificado!');
  };

  return (
    <AdminShell
      title={`${order.orderNumber} — Gestão do Pedido`}
      subtitle={`${order.companyName} • PO Cliente: ${order.purchaseOrderNumber}`}
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/pedidos"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar</span>
          </Link>
          {order.status !== 'delivered' && (
            <button
              type="button"
              onClick={() => {
                setOrder((prev) => (prev ? { ...prev, status: 'delivered' } : prev));
                toast.success(`${order.orderNumber} marcado como Entregue!`);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Marcar Entregue</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-5 max-w-[1600px] mx-auto">
        {/* Stepper de Ciclo de Vida Híbrido */}
        <section className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            {STEPPER_STEPS.map((step, idx) => {
              const completed = idx < currentStep;
              const active = idx === currentStep;
              return (
                <div
                  key={step.id}
                  className={cn(
                    'rounded-lg border p-3 flex flex-col gap-1 transition',
                    active
                      ? 'bg-amber-500/15 border-amber-500/50 text-white'
                      : completed
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-zinc-900/50 border-zinc-800 text-zinc-500'
                  )}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono font-bold">
                    <span>0{idx + 1}</span>
                    {completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                    {active && <Clock className="w-3.5 h-3.5 text-amber-400" />}
                  </div>
                  <span className="text-xs font-bold leading-tight">{step.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Coluna Esquerda (8 cols): Itens + Sourcing Híbrido + NF-e + Expedição */}
          <div className="xl:col-span-8 space-y-5">
            {/* Itens do Pedido & Cross-Docking Fornecedor */}
            <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Package className="w-4 h-4 text-amber-400" />
                    Itens do Pedido & Origem Logística (Local vs. Fornecedor)
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Emita ordens de compra (OC) ao fornecedor diretamente para itens vendidos em
                    tempo real sem saldo local
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[10px] uppercase text-zinc-400 bg-zinc-900/50">
                      <th className="py-2.5 px-4">Part Number / Produto</th>
                      <th className="py-2.5 px-3">Atendimento / Fornecedor</th>
                      <th className="py-2.5 px-2 text-center">Qtd / Atend.</th>
                      <th className="py-2.5 px-3 text-right">Unitário</th>
                      <th className="py-2.5 px-4 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {order.items.map((item) => (
                      <tr key={item.id} className="hover:bg-zinc-900/40">
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-white">{item.partNumber}</div>
                          <div className="text-zinc-300 text-xs">{item.name}</div>
                          <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                            {item.sku} • {item.manufacturer} • NCM {item.ncm}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={cn(
                              'inline-block px-2 py-0.5 rounded text-[10px] font-bold border',
                              item.sourcingType === 'local_stock'
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : item.sourcingType === 'supplier_dropship'
                                ? 'bg-orange-500/15 text-orange-300 border-orange-500/30'
                                : 'bg-orange-500/15 text-orange-300 border-orange-500/30'
                            )}
                          >
                            {item.sourcingType === 'local_stock'
                              ? 'Estoque Local (Pronta Entrega)'
                              : item.sourcingType === 'supplier_dropship'
                              ? 'Envio Direto do Fornecedor'
                              : 'Compra via Fornecedor'}
                          </span>
                          <div className="text-[10px] text-zinc-400 mt-1">
                            {item.supplierName} • Prazo: {item.estimatedLeadTimeDays}d
                          </div>
                          {item.sourcingType !== 'local_stock' && (
                            <div className="mt-1.5">
                              {item.supplierPurchaseOrderNumber ? (
                                <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded">
                                  OC: {item.supplierPurchaseOrderNumber}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleIssueSupplierPo(item.id)}
                                  className="text-[10px] font-bold px-2 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white transition cursor-pointer"
                                >
                                  + Emitir OC ao Fornecedor
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2 text-center font-mono">
                          <span className="text-white font-bold">{item.quantity}</span>
                          <span className="block text-[10px] text-zinc-500">
                            {item.fulfilledQuantity}/{item.quantity} sep.
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-zinc-300">
                          {formatCurrency(item.unitPrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-white">
                          {formatCurrency(item.unitPrice * item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-zinc-900/70 border-t border-zinc-800 px-5 py-3.5 flex flex-wrap items-center justify-end gap-6 text-xs">
                <span className="text-zinc-400">
                  Subtotal: <strong className="font-mono text-zinc-200">{formatCurrency(order.subtotal)}</strong>
                </span>
                <span className="text-zinc-400">
                  Frete ({order.shippingTerms}):{' '}
                  <strong className="font-mono text-zinc-200">{formatCurrency(order.shippingCost)}</strong>
                </span>
                <span className="text-zinc-300 text-sm">
                  Total Geral:{' '}
                  <strong className="font-mono font-black text-white text-base">
                    {formatCurrency(order.grandTotal)}
                  </strong>
                </span>
              </div>
            </div>

            {/* Bloco Fiscal (NF-e) + Expedição Logística */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* NF-e */}
              <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-400" />
                    Faturamento Fiscal (NF-e)
                  </h3>
                  {order.invoices.length === 0 && (
                    <button
                      type="button"
                      onClick={handleEmitNfe}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Emitir NF-e
                    </button>
                  )}
                </div>

                {order.invoices.length === 0 ? (
                  <p className="text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-lg p-4 text-center">
                    Nenhuma NF-e emitida para este pedido ainda.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {order.invoices.map((inv) => (
                      <div
                        key={inv.nfeNumber}
                        className="p-3 rounded-lg bg-zinc-900 border border-zinc-800 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-emerald-400">
                            NF-e {inv.nfeNumber} (Série {inv.nfeSeries})
                          </span>
                          <span className="text-[10px] text-zinc-500">{inv.issuedAt}</span>
                        </div>
                        <p className="text-[10px] font-mono text-zinc-400 break-all">
                          Chave: {inv.nfeAccessKey}
                        </p>
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => toast.success(`Download do DANFE ${inv.nfeNumber}`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-950 border border-zinc-700 text-zinc-200 text-[11px] font-semibold cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>DANFE PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toast.success(`Download do XML ${inv.nfeNumber}`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-950 border border-zinc-700 text-zinc-200 text-[11px] font-semibold cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>XML</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Expedição */}
              <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Truck className="w-4 h-4 text-orange-400" />
                  Expedição & Rastreamento
                </h3>

                {order.shipments.length > 0 && (
                  <div className="space-y-2">
                    {order.shipments.map((sh) => (
                      <div
                        key={sh.id}
                        className="p-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-white">{sh.carrierName}</div>
                          <div className="font-mono text-orange-300 text-[11px]">
                            {sh.trackingNumber}
                          </div>
                        </div>
                        <span className="text-[10px] text-zinc-500">{sh.shippedAt}</span>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleRegisterShipment} className="space-y-2.5 text-xs">
                  <FilterSelect
                    value={carrierInput}
                    onChange={setCarrierInput}
                    clearable={false}
                    searchable={false}
                    buttonClassName="w-full justify-between"
                    options={[
                      { value: 'Braspress Transportes', label: 'Braspress Transportes' },
                      { value: 'Rodonaves', label: 'Rodonaves' },
                      { value: 'Jadlog Corporativo', label: 'Jadlog Corporativo' },
                      { value: 'DHL Express', label: 'DHL Express' },
                      { value: 'Retirada no CD', label: 'Retirada no CD' },
                    ]}
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={trackingInput}
                      onChange={(e) => setTrackingInput(e.target.value)}
                      placeholder="Código de rastreio / CTE..."
                      className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-white"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Enviar</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>

          {/* Coluna Direita (4 cols): Dados do Cliente PJ, Entrega e Pagamento */}
          <div className="xl:col-span-4 space-y-5">
            <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-orange-400" />
                  Cliente Corporativo
                </h3>
                <Link
                  href={`/clientes/${order.companyId}`}
                  className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-300 font-semibold"
                >
                  <span>Perfil 360°</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
              <div className="space-y-1 text-zinc-300">
                <p className="font-bold text-white text-sm">{order.companyName}</p>
                <p className="font-mono text-zinc-400">CNPJ: {order.companyCnpj}</p>
                <p>Comprador: {order.buyerName}</p>
                <p>
                  Ordem de Compra (PO):{' '}
                  <strong className="font-mono text-white">{order.purchaseOrderNumber}</strong>
                </p>
              </div>
            </div>

            <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-400" />
                Endereço de Entrega
              </h3>
              <p className="text-zinc-300 leading-relaxed">{order.deliveryAddress}</p>
              <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                Modalidade: Frete {order.shippingTerms}
              </span>
            </div>

            <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-400" />
                Pagamento B2B
              </h3>
              <p className="font-semibold text-white">{order.paymentMethod}</p>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border',
                    order.paymentStatus === 'paid'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  )}
                >
                  Status: {order.paymentStatus === 'paid' ? 'Pago' : order.paymentStatus}
                </span>
                {(order.paymentStatus === 'paid' || order.cashEntryId) && (
                  <Link
                    href="/controle-de-caixa/movimentacoes"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/20"
                  >
                    <Wallet className="w-3 h-3" />
                    <span>Lançado no Caixa</span>
                  </Link>
                )}
              </div>

              {order.paymentStatus !== 'paid' && (
                <button
                  type="button"
                  onClick={handleMarkOrderPaid}
                  disabled={markingPaid || order.grandTotal <= 0}
                  className="w-full mt-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
                >
                  {markingPaid ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {markingPaid
                      ? 'Lançando no Caixa...'
                      : 'Confirmar Pagamento e Lançar no Caixa'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

export default function OrderDetailPage() {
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
      <OrderDetailContent />
    </Suspense>
  );
}
