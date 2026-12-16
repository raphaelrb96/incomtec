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
import { useCommerce } from '@/contexts/CommerceContext';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import {
  getUserCart,
  getUserFinance,
  getCustomerData,
  createOrder,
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
  const { firebaseUser, openAuthModal } = useAuth();
  const { clearCart } = useCommerce();
  const { config } = useSiteConfig();
  const pixPercent = config.featuredProducts.pixDiscountPercent || 5;
  const [cartItems, setCartItems] = useState<CartItemRecord[]>([]);
  const [walletAvailable, setWalletAvailable] = useState(0);
  const [defaultAddress, setDefaultAddress] = useState<CustomerAddress | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [useWalletBalance, setUseWalletBalance] = useState(false);
  const [installments, setInstallments] = useState('3x sem juros');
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
  const pixDiscount = paymentMethod === 'pix' ? subtotal * (pixPercent / 100) : 0;
  const walletDeduction = useWalletBalance ? Math.min(walletAvailable, subtotal + freight - pixDiscount) : 0;
  const finalTotal = Math.max(0, subtotal + freight - pixDiscount - walletDeduction);

  const handleConfirmOrder = async () => {
    if (!firebaseUser) {
      openAuthModal();
      return;
    }
    if (cartItems.length === 0) return;
    setSubmitting(true);
    try {
      const code = `PED-${Math.floor(1000 + Math.random() * 9000)}`;
      const paymentLabel =
        paymentMethod === 'pix'
          ? 'Pix Instantâneo'
          : paymentMethod === 'boleto_hibrido'
            ? 'Boleto Híbrido'
            : paymentMethod === 'boleto_faturado'
              ? 'Boleto Bancário'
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
      await clearCart();
      setCreatedOrderCode(code);
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrderCode) {
    return (
      <div className="min-h-screen bg-[#fafaf9] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-zinc-200 p-8 text-center shadow-sm">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
          <h2 className="text-2xl font-bold text-zinc-900">Pedido #{createdOrderCode} Confirmado!</h2>
          <p className="text-sm text-zinc-600 mt-2">
            Recebemos seu pedido. Você pode acompanhar a separação, emissão da NF-e e rastreamento na área de pedidos.
          </p>
          <Link
            href="/pedidos"
            className="mt-6 inline-block w-full py-2.5 px-4 rounded-xl bg-[#9b111e] text-white text-sm font-extrabold hover:bg-[#7d0d18] transition"
          >
            Acompanhar meu pedido
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-[#fafaf9] flex flex-col text-zinc-900">
        <DynamicHeader />
        <div className="max-w-5xl w-full mx-auto py-8 px-4 sm:px-6 flex-1 space-y-6">
        <div>
          <Link
            href="/carrinho"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para o carrinho
          </Link>
          <h1 className="text-2xl font-bold text-zinc-900">Finalizar Compra (Checkout)</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Endereço */}
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#9b111e]" />
                  Entrega &amp; NF-e
                </h2>
                <Link
                  href="/perfil"
                  className="text-xs font-bold text-[#9b111e] hover:underline"
                >
                  {defaultAddress ? 'Alterar endereço' : 'Cadastrar endereço'}
                </Link>
              </div>
              {!firebaseUser ? (
                <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/50 text-xs text-zinc-700 flex items-center justify-between gap-3">
                  <span>Faça login para carregar seu endereço e finalizar o pedido.</span>
                  <button
                    type="button"
                    onClick={() => openAuthModal()}
                    className="px-3.5 py-2 rounded-lg bg-[#9b111e] text-white font-bold shrink-0 cursor-pointer"
                  >
                    Entrar
                  </button>
                </div>
              ) : defaultAddress ? (
                <div className="p-4 rounded-xl border border-[#9b111e]/40 bg-rose-50/30 text-sm">
                  <p className="font-bold text-zinc-900">{defaultAddress.label || 'Endereço Principal'}</p>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    {defaultAddress.street}, {defaultAddress.number} — {defaultAddress.city}/{defaultAddress.state} · CEP {defaultAddress.cep}
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-zinc-300 bg-[#fafaf9] text-xs text-zinc-600">
                  Nenhum endereço cadastrado ainda.{' '}
                  <Link href="/perfil" className="font-bold text-[#9b111e] underline">
                    Adicione seu endereço em Meu Perfil
                  </Link>{' '}
                  para agilizar a entrega.
                </div>
              )}
            </div>

            {/* Pagamento */}
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-zinc-900">Forma de Pagamento</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pix')}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    paymentMethod === 'pix'
                      ? 'border-[#9b111e] bg-rose-50/50 ring-1 ring-[#9b111e]'
                      : 'border-zinc-200 hover:bg-[#fafaf9]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <QrCode className="w-5 h-5 text-emerald-600" />
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                      {pixPercent}% OFF
                    </span>
                  </div>
                  <p className="text-sm font-bold text-zinc-900 mt-2">Pix Instantâneo</p>
                  <p className="text-xs text-zinc-500">Aprovação imediata via QR Code</p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('boleto_hibrido')}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    paymentMethod === 'boleto_hibrido'
                      ? 'border-[#9b111e] bg-rose-50/50 ring-1 ring-[#9b111e]'
                      : 'border-zinc-200 hover:bg-[#fafaf9]'
                  }`}
                >
                  <FileSpreadsheet className="w-5 h-5 text-[#9b111e]" />
                  <p className="text-sm font-bold text-zinc-900 mt-2">Boleto Híbrido</p>
                  <p className="text-xs text-zinc-500">Código de barras + QR Code Pix</p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('boleto_faturado')}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    paymentMethod === 'boleto_faturado'
                      ? 'border-[#9b111e] bg-rose-50/50 ring-1 ring-[#9b111e]'
                      : 'border-zinc-200 hover:bg-[#fafaf9]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <ShieldCheck className="w-5 h-5 text-zinc-700" />
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-zinc-700">
                      Pagamento Seguro
                    </span>
                  </div>
                  <p className="text-sm font-bold text-zinc-900 mt-2">Boleto Bancário</p>
                  <p className="text-xs text-zinc-500">Para pessoas físicas e empresas</p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('cartao')}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    paymentMethod === 'cartao'
                      ? 'border-[#9b111e] bg-rose-50/50 ring-1 ring-[#9b111e]'
                      : 'border-zinc-200 hover:bg-[#fafaf9]'
                  }`}
                >
                  <CreditCard className="w-5 h-5 text-[#9b111e]" />
                  <p className="text-sm font-bold text-zinc-900 mt-2">Cartão de Crédito</p>
                  <p className="text-xs text-zinc-500">Parcelamento em até 12x</p>
                </button>
              </div>

              {paymentMethod === 'boleto_faturado' && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  Boleto bancário gerado com pagamento seguro e emissão de NF-e após compensação.
                </div>
              )}

              {paymentMethod === 'cartao' && (
                <div className="pt-2">
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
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
              <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#fafaf9] border border-zinc-200 cursor-pointer mt-2">
                <div className="flex items-center gap-2.5">
                  <Wallet className="w-4 h-4 text-[#9b111e]" />
                  <div>
                    <p className="text-xs font-bold text-zinc-900">
                      Usar saldo da Carteira Digital
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      Disponível: R$ {walletAvailable.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={useWalletBalance}
                  onChange={(e) => setUseWalletBalance(e.target.checked)}
                  className="rounded border-zinc-300 accent-[#9b111e]"
                />
              </label>
            </div>
          </div>

          {/* Resumo Final */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm space-y-4 h-fit">
            <h2 className="text-base font-bold text-zinc-900">Resumo</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-zinc-600">
                <span>Produtos</span>
                <span>R$ {subtotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Frete</span>
                <span>R$ {freight.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
              {pixDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>Desconto Pix ({pixPercent}%)</span>
                  <span>- R$ {pixDiscount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              {walletDeduction > 0 && (
                <div className="flex justify-between text-[#9b111e] font-medium">
                  <span>Saldo Carteira</span>
                  <span>- R$ {walletDeduction.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold text-zinc-900 pt-3 border-t border-zinc-100">
                <span>Total a pagar</span>
                <span>R$ {finalTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            <Button
              onClick={handleConfirmOrder}
              disabled={submitting || cartItems.length === 0}
              className="w-full py-3 bg-[#9b111e] hover:bg-[#7d0d18] text-white font-extrabold"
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
