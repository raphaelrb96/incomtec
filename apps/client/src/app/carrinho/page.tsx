'use client';

import React, { useEffect, useState } from 'react';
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
import { useAuth } from '@/contexts/AuthContext';
import {
  getUserCart,
  saveUserCart,
  type CartItemRecord,
} from '@/lib/firestore/consumerService';
import { Button } from '@/components/ui/Button';

export default function CarrinhoPage() {
  const { firebaseUser } = useAuth();
  const [items, setItems] = useState<CartItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [cep, setCep] = useState('');
  const [freightPrice, setFreightPrice] = useState<number | null>(null);

  useEffect(() => {
    if (!firebaseUser) return;
    getUserCart(firebaseUser.uid)
      .then(setItems)
      .finally(() => setLoading(false));
  }, [firebaseUser]);

  const updateQty = async (id: string, delta: number) => {
    const next = items.map((item) => {
      if (item.id !== id) return item;
      const nextQty = Math.max(item.moq, item.quantity + delta);
      return { ...item, quantity: nextQty };
    });
    setItems(next);
    if (firebaseUser) await saveUserCart(firebaseUser.uid, next);
  };

  const removeItem = async (id: string) => {
    const next = items.filter((item) => item.id !== id);
    setItems(next);
    if (firebaseUser) await saveUserCart(firebaseUser.uid, next);
  };

  const handleCalcFreight = (e: React.FormEvent) => {
    e.preventDefault();
    if (cep.replace(/\D/g, '').length === 8) {
      setFreightPrice(65.0);
    }
  };

  const subtotal = items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
  const total = subtotal + (freightPrice ?? 0);

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Continuar comprando
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShoppingCart className="w-6 h-6 text-blue-600" />
            Carrinho de Compras
          </h1>
        </div>

        {items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <p className="text-slate-500 text-sm">Seu carrinho está vazio.</p>
            <Link
              href="/"
              className="mt-4 inline-block text-sm font-semibold text-blue-600 hover:underline"
            >
              Explorar catálogo
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Lista de Itens */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
              {items.map((item) => (
                <div key={item.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      MPN: {item.mpn}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 mt-1">{item.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      MOQ: {item.moq} un. · Unitário: R$ {item.unitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center border border-slate-300 rounded-lg">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        className="p-2 text-slate-600 hover:bg-slate-100"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-sm font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        className="p-2 text-slate-600 hover:bg-slate-100"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right min-w-[95px]">
                      <span className="text-sm font-bold text-slate-900">
                        R$ {(item.unitPrice * item.quantity).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Resumo */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5 h-fit">
              <h2 className="text-base font-bold text-slate-900">Resumo do Pedido</h2>

              <form onSubmit={handleCalcFreight} className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-blue-600" />
                  Calcular Frete (CEP)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="00000-000"
                    value={cep}
                    onChange={(e) => setCep(e.target.value)}
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <Button type="submit" variant="outline" className="text-xs">
                    OK
                  </Button>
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
                <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-100">
                  <span>Total</span>
                  <span>R$ {total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <Link href="/checkout" className="block">
                  <Button className="w-full py-2.5 flex items-center justify-center gap-2">
                    Finalizar Compra
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                <Link href="/cotacoes/nova" className="block">
                  <Button variant="outline" className="w-full py-2.5 text-xs flex items-center justify-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    Converter Carrinho em Cotação (RFQ)
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
