'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ShoppingCart,
  Trash2,
  ArrowLeft,
  Truck,
  FileText,
  ArrowRight,
  Minus,
  Plus,
} from 'lucide-react';
import { useCommerce } from '@/contexts/CommerceContext';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';

export default function CarrinhoPage() {
  const { cartItems, updateCartQty, removeFromCart } = useCommerce();
  const [cep, setCep] = useState('');
  const [freightPrice, setFreightPrice] = useState<number | null>(null);

  const handleCalcFreight = (e: React.FormEvent) => {
    e.preventDefault();
    if (cep.replace(/\D/g, '').length === 8) {
      setFreightPrice(65.0);
    }
  };

  const subtotal = cartItems.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
  const total = subtotal + (freightPrice ?? 0);

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        <main className="max-w-5xl w-full mx-auto py-8 px-4 sm:px-6 flex-1 space-y-6">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-amber-600 mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Continuar comprando
            </Link>
            <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
              <ShoppingCart className="w-6 h-6 text-amber-600" />
              Carrinho de Compras
            </h1>
          </div>

          {cartItems.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
              <p className="text-slate-500 text-sm">Seu carrinho está vazio.</p>
              <Link
                href="/departamentos"
                className="inline-block px-5 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-xs font-extrabold"
              >
                Explorar catálogo
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
                {cartItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        MPN: {item.mpn}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 mt-1">{item.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Mínimo: {item.moq} un. · Unitário: R${' '}
                        {item.unitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="flex items-center border border-slate-300 rounded-xl">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, -1)}
                          className="p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-sm font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, 1)}
                          className="p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-right min-w-[95px]">
                        <span className="text-sm font-black text-slate-900">
                          R${' '}
                          {(item.unitPrice * item.quantity).toLocaleString('pt-BR', {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5 h-fit">
                <h2 className="text-base font-extrabold text-slate-900">Resumo do Pedido</h2>

                <form onSubmit={handleCalcFreight} className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-amber-600" />
                    Calcular Frete (CEP)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="00000-000"
                      value={cep}
                      onChange={(e) => setCep(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-xl"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold hover:border-amber-400 cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                </form>

                <div className="space-y-2 pt-3 border-t border-slate-100 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>R$ {subtotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Frete</span>
                    <span>
                      {freightPrice !== null
                        ? `R$ ${freightPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                        : 'A calcular'}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-100">
                    <span>Total</span>
                    <span>R$ {total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <Link
                    href="/checkout"
                    className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-2"
                  >
                    Finalizar Compra
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/cotacoes/nova"
                    className="w-full py-2.5 rounded-xl border border-slate-300 hover:border-amber-400 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5 text-amber-600" />
                    Converter Carrinho em Cotação
                  </Link>
                </div>
              </div>
            </div>
          )}
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
