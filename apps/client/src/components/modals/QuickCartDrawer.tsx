'use client';

import React from 'react';
import Link from 'next/link';
import {
  X,
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ExternalLink,
  FileText,
} from 'lucide-react';
import { useCommerce } from '@/contexts/CommerceContext';
import { useAuth } from '@/contexts/AuthContext';

export function QuickCartDrawer() {
  const {
    cartItems,
    isCartDrawerOpen,
    closeCartDrawer,
    updateCartQty,
    removeFromCart,
  } = useCommerce();
  const { firebaseUser, openAuthModal } = useAuth();

  if (!isCartDrawerOpen) return null;

  const subtotal = cartItems.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);

  return (
    <div className="fixed inset-0 z-[95] flex justify-end">
      <div
        onClick={closeCartDrawer}
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
      />

      <aside className="relative w-full max-w-md bg-zinc-950 border-l border-amber-500/25 text-white h-full flex flex-col shadow-2xl z-10">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">Carrinho Rápido</h2>
              <p className="text-[11px] text-zinc-400">
                {cartItems.length} item(ns) no carrinho
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeCartDrawer}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {!firebaseUser ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-10">
              <ShoppingCart className="w-10 h-10 text-amber-400/70" />
              <p className="text-sm font-bold text-white">Entre para ver seu carrinho</p>
              <p className="text-xs text-zinc-400 max-w-xs">
                Seus itens ficam salvos no Firestore e sincronizados entre celular e computador.
              </p>
              <button
                type="button"
                onClick={() => {
                  closeCartDrawer();
                  openAuthModal();
                }}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
              >
                Entrar / Criar conta rápida
              </button>
            </div>
          ) : cartItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-10">
              <ShoppingCart className="w-10 h-10 text-zinc-700" />
              <p className="text-sm font-bold text-zinc-200">Seu carrinho está vazio</p>
              <p className="text-xs text-zinc-500 max-w-xs">
                Explore os departamentos, categorias ou pesquise por Part Number para adicionar itens.
              </p>
              <Link
                href="/departamentos"
                onClick={closeCartDrawer}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-amber-300 text-xs font-bold"
              >
                Explorar catálogo
              </Link>
            </div>
          ) : (
            cartItems.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono text-amber-400 font-bold">
                      MPN: {item.mpn}
                    </span>
                    <p className="text-xs font-bold text-zinc-100 line-clamp-2 mt-0.5">
                      {item.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.id)}
                    className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center border border-white/15 rounded-lg bg-zinc-900">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, -1)}
                      className="p-1.5 text-zinc-300 hover:text-white cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, 1)}
                      className="p-1.5 text-zinc-300 hover:text-white cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <span className="text-sm font-black text-amber-400">
                    R$ {(item.unitPrice * item.quantity).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Rodapé */}
        <div className="p-5 border-t border-white/[0.08] bg-zinc-900/60 space-y-3">
          {cartItems.length > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-400 font-medium">Subtotal</span>
              <span className="text-lg font-black text-white">
                R$ {subtotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          )}

          <div className="space-y-2">
            {cartItems.length > 0 && (
              <Link
                href="/checkout"
                onClick={closeCartDrawer}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-2 transition"
              >
                Finalizar Compra
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}

            <Link
              href="/carrinho"
              onClick={closeCartDrawer}
              className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-100 text-xs font-bold flex items-center justify-center gap-2 transition"
            >
              <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
              Ver página completa do Carrinho
            </Link>

            {cartItems.length > 0 && (
              <Link
                href="/cotacoes/nova"
                onClick={closeCartDrawer}
                className="w-full py-2 rounded-xl text-amber-400 hover:text-amber-300 text-[11px] font-bold flex items-center justify-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                Converter em Cotação (RFQ)
              </Link>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
