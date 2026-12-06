'use client';

import React from 'react';
import Link from 'next/link';
import { X, Heart, Trash2, ShoppingCart, ExternalLink } from 'lucide-react';
import { useCommerce } from '@/contexts/CommerceContext';
import { useAuth } from '@/contexts/AuthContext';

export function QuickFavoritesDrawer() {
  const {
    favoriteItems,
    isFavoritesDrawerOpen,
    closeFavoritesDrawer,
    removeFavoriteById,
    addToCart,
  } = useCommerce();
  const { firebaseUser, openAuthModal } = useAuth();

  if (!isFavoritesDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-[95] flex justify-end">
      <div
        onClick={closeFavoritesDrawer}
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
      />

      <aside className="relative w-full max-w-md bg-zinc-950 border-l border-amber-500/25 text-white h-full flex flex-col shadow-2xl z-10">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-500/15 text-rose-400">
              <Heart className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">Favoritos Rápidos</h2>
              <p className="text-[11px] text-zinc-400">
                {favoriteItems.length} item(ns) salvos
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeFavoritesDrawer}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {!firebaseUser ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-10">
              <Heart className="w-10 h-10 text-rose-400/70" />
              <p className="text-sm font-bold text-white">Entre para salvar seus favoritos</p>
              <p className="text-xs text-zinc-400 max-w-xs">
                Organize componentes em listas de projeto e cote em lote quando precisar.
              </p>
              <button
                type="button"
                onClick={() => {
                  closeFavoritesDrawer();
                  openAuthModal();
                }}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
              >
                Entrar / Criar conta rápida
              </button>
            </div>
          ) : favoriteItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-10">
              <Heart className="w-10 h-10 text-zinc-700" />
              <p className="text-sm font-bold text-zinc-200">Nenhum item favoritado ainda</p>
              <p className="text-xs text-zinc-500 max-w-xs">
                Clique no ícone de coração nos produtos para salvá-los aqui.
              </p>
            </div>
          ) : (
            favoriteItems.map((item) => (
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
                    <p className="text-[11px] text-zinc-400 mt-0.5">{item.manufacturer}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFavoriteById(item.id)}
                    className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-black text-white">
                    {item.unitPrice > 0
                      ? `R$ ${item.unitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                      : 'Sob consulta'}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      addToCart({
                        id: item.id,
                        sku: item.sku,
                        mpn: item.mpn,
                        name: item.name,
                        manufacturer: item.manufacturer,
                        unitPrice: item.unitPrice,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ShoppingCart className="w-3 h-3" />
                    Mover p/ Carrinho
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Rodapé */}
        <div className="p-5 border-t border-white/[0.08] bg-zinc-900/60">
          <Link
            href="/favoritos"
            onClick={closeFavoritesDrawer}
            className="w-full py-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-zinc-100 text-xs font-bold flex items-center justify-center gap-2 transition"
          >
            <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
            Ver página completa de Favoritos
          </Link>
        </div>
      </aside>
    </div>
  );
}
