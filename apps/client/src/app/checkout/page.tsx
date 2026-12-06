'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  QrCode,
  FileSpreadsheet,
  CreditCard,
  Wallet,
  CheckCircle2,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getUserCart,
  getUserFinance,
  getCustomerData,
  createOrder,
  saveUserCart,
  type CartItemRecord,
  type CustomerAddress,
} from '@/lib/firestore/consumerService';
import { Button } from '@/components/ui/Button';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';
import { FilterSelect } from '@/components/ui/FilterSelect';

type PaymentMethod = 'pix' | 'boleto_hibrido' | 'boleto_faturado' | 'cartao';

export default function CheckoutPage() {
  const { firebaseUser } = useAuth();
  const [cartItems, setCartItems] = useState<CartItemRecord[]>([]);
  const [walletAvailable, setWalletAvailable] = useState(0);
  const [defaultAddress, setDefaultAddress] = useState<CustomerAddress | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [useWalletBalance, setUseWalletBalance] = useState(false);
  const [installments, setInstallments] = useState('3x sem juros');
  const [billingTerm, setBillingTerm] = useState('30 dias');
  const [submitting, setSubmitting] = useState(false);
  const [createdOrderCode, setCreatedOrderCode] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUser) return;
    getUserCart(firebaseUser.uid).then(setCartItems);
    getUserFinance(firebaseUser.uid).then((f) => setWalletAvailable(f.walletBalance));
    getCustomerData(firebaseUser.uid).then((c) => {
      const addr = c?.addresses?.find((a) => a.isDefault) ?? c?.addresses?.[0] ?? null;
      setDefaultAddress(addr);
    });
  }, [firebaseUser]);

  const subtotal = cartItems.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
  const freight = cartItems.length > 0 ? 65.0 : 0;
  const pixDiscount = paymentMethod === 'pix' ? subtotal * 0.03 : 0;
  const walletDeduction = useWalletBalance ? Math.min(walletAvailable, subtotal + freight - pixDiscount) : 0;
  const finalTotal = Math.max(0, subtotal + freight - pixDiscount - walletDeduction);

  const handleConfirmOrder = async () => {
    if (!firebaseUser || cartItems.length === 0) return;
    setSubmitting(true);
    try {
      const code = `PED-${Math.floor(1000 + Math.random() * 9000)}`;
      const paymentLabel =
        paymentMethod === 'pix'
          ? 'Pix Instantâneo'
          : paymentMethod === 'boleto_hibrido'
            ? 'Boleto Híbrido'
            : paymentMethod === 'boleto_faturado'
              ? `Boleto Faturado ${billingTerm}`
              : `Cartão (${installments})`;

      await createOrder({
        userId: firebaseUser.uid,
        code,
        date: new Date().toLocaleDateString('pt-BR'),
        total: finalTotal,
        payment: paymentLabel,
        status: 'Em Separação',
        hasNfe: false,
        items: cartItems,
      });
      await saveUserCart(firebaseUser.uid, []);
      setCreatedOrderCode(code);
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrderCode) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
          <h2 className="text-2xl font-bold text-slate-900">Pedido #{createdOrderCode} Confirmado!</h2>
          <p className="text-sm text-slate-600 mt-2">
            Recebemos seu pedido. Você pode acompanhar a separação, emissão da NF-e e rastreamento na área de pedidos.
          </p>
          <Link
            href="/pedidos"
            className="mt-6 inline-block w-full py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            Acompanhar meu pedido
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />
        <div className="max-w-5xl w-full mx-auto py-8 px-4 sm:px-6 flex-1 space-y-6">
        <div>
          <Link
            href="/carrinho"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para o carrinho
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">Finalizar Compra (Checkout)</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Endereço */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
                <MapPin className="w-4 h-4 text-blue-600" />
                Entrega & Faturamento (NF-e)
              </h2>
              <div className="p-4 rounded-xl border border-blue-600 bg-blue-50/30 text-sm">
                <p className="font-bold text-slate-900">Sede / Faturamento (Padrão)</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Av. Paulista, 1000 — São Paulo/SP · CEP 01310-100
                </p>
              </div>
            </div>

            {/* Pagamento */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-slate-900">Forma de Pagamento</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pix')}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    paymentMethod === 'pix'
                      ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <QrCode className="w-5 h-5 text-emerald-600" />
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                      3% OFF
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-2">Pix Instantâneo</p>
                  <p className="text-xs text-slate-500">Aprovação imediata via QR Code</p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('boleto_hibrido')}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    paymentMethod === 'boleto_hibrido'
                      ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                  <p className="text-sm font-bold text-slate-900 mt-2">Boleto Híbrido</p>
                  <p className="text-xs text-slate-500">Código de barras + QR Code Pix</p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('boleto_faturado')}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    paymentMethod === 'boleto_faturado'
                      ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <ShieldCheck className="w-5 h-5 text-slate-700" />
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      Pagamento Seguro
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-2">Boleto Bancário</p>
                  <p className="text-xs text-slate-500">Para pessoas físicas e empresas</p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('cartao')}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    paymentMethod === 'cartao'
                      ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="w-5 h-5 text-indigo-600" />
                  <p className="text-sm font-bold text-slate-900 mt-2">Cartão de Crédito</p>
                  <p className="text-xs text-slate-500">Parcelamento em até 12x</p>
                </button>
              </div>

              {paymentMethod === 'boleto_faturado' && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  Boleto bancário gerado com pagamento seguro e emissão de NF-e após compensação.
                </div>
              )}

              {paymentMethod === 'cartao' && (
                <div className="pt-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Parcelamento
                  </label>
                  <FilterSelect
                    value={installments}
                    onChange={setInstallments}
                    clearable={false}
                    searchable={false}
                    options={[
                      { value: '1x sem juros', label: '1x sem juros' },
                      { value: '3x sem juros', label: '3x sem juros' },
                      { value: '6x sem juros', label: '6x sem juros' },
                      { value: '12x', label: '12x' },
                    ]}
                  />
                </div>
              )}

              {/* Uso combinado da Carteira */}
              <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer mt-2">
                <div className="flex items-center gap-2.5">
                  <Wallet className="w-4 h-4 text-blue-600" />
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Usar saldo da Carteira Digital
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Disponível: R$ {walletAvailable.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={useWalletBalance}
                  onChange={(e) => setUseWalletBalance(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
              </label>
            </div>
          </div>

          {/* Resumo Final */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 h-fit">
            <h2 className="text-base font-bold text-slate-900">Resumo</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Produtos</span>
                <span>R$ {subtotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Frete</span>
                <span>R$ {freight.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              {pixDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>Desconto Pix (3%)</span>
                  <span>- R$ {pixDiscount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              {walletDeduction > 0 && (
                <div className="flex justify-between text-blue-600 font-medium">
                  <span>Saldo Carteira</span>
                  <span>- R$ {walletDeduction.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold text-slate-900 pt-3 border-t border-slate-100">
                <span>Total a pagar</span>
                <span>R$ {finalTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            <Button
              onClick={handleConfirmOrder}
              disabled={submitting || cartItems.length === 0}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold"
            >
              {submitting ? 'Processando...' : 'Confirmar Pedido'}
            </Button>
          </div>
        </div>
      </div>
      <DynamicFooter />
    </div>
    </ThemeTokenInjector>
  );
}
