'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Search, ShoppingCart, Heart, User, FileText } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { DynamicTopbar } from './DynamicTopbar';
import { Button } from '@/components/ui/Button';

export function DynamicHeader() {
  const { config, isPreviewDraft } = useSiteConfig();
  const { header, theme } = config;
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <header
      style={{ backgroundColor: header.bgColor }}
      className={`w-full border-b border-zinc-800 z-50 shadow-md ${
        header.isSticky ? 'sticky top-0' : ''
      }`}
    >
      {isPreviewDraft && (
        <div className="bg-amber-500 text-zinc-950 text-[11px] font-extrabold text-center py-1 px-4">
          MODO PREVIEW (RASCUNHO) — Alterações sincronizadas em tempo real com o Admin
        </div>
      )}

      <DynamicTopbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
          <div
            style={{
              background: `linear-gradient(135deg, ${theme.goldPrimary}, ${theme.goldHover})`,
            }}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-zinc-950 font-black text-xl tracking-tighter shadow-md group-hover:scale-105 transition-transform"
          >
            {header.logoText.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <span className="text-xl font-black text-zinc-100 tracking-tight flex items-center gap-1.5">
              {header.logoText}
              {header.logoBadgeText && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-400 font-bold uppercase tracking-wider font-mono">
                  {header.logoBadgeText}
                </span>
              )}
            </span>
            <p className="text-[10px] text-zinc-400 font-semibold uppercase tracking-widest -mt-0.5">
              {header.logoSubtitle}
            </p>
          </div>
        </Link>

        {header.showSearchBar && (
          <div className="flex-1 max-w-2xl hidden md:block">
            <form onSubmit={(e) => e.preventDefault()} className="relative flex items-center">
              <div className="absolute left-3.5 pointer-events-none text-zinc-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={header.searchPlaceholder}
                className="w-full pl-10 pr-24 py-2 text-sm bg-zinc-900 border border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-zinc-100 placeholder:text-zinc-500"
              />
              <Button
                type="submit"
                size="sm"
                style={{ backgroundColor: theme.goldPrimary, color: '#09090b' }}
                className="absolute right-1 top-1 bottom-1 h-auto text-xs px-3 font-bold"
              >
                Pesquisar
              </Button>
            </form>
          </div>
        )}

        <div className="flex items-center space-x-1 sm:space-x-3">
          {header.showQuoteButton && (
            <Link href="/cotacoes/nova">
              <Button variant="quote" size="sm" className="hidden lg:flex items-center gap-1.5">
                <FileText className="w-4 h-4" />
                <span>{header.quoteButtonLabel}</span>
              </Button>
            </Link>
          )}

          {header.showFavoritesIcon && (
            <Link href="/favoritos">
              <button
                title="Lista de Favoritos / Projetos"
                className="p-2 text-zinc-400 hover:text-amber-400 hover:bg-zinc-800 rounded-lg transition"
              >
                <Heart className="w-5 h-5" />
              </button>
            </Link>
          )}

          {header.showCartIcon && (
            <Link href="/carrinho">
              <button
                title="Carrinho de Compras"
                className="p-2 text-zinc-400 hover:text-amber-400 hover:bg-zinc-800 rounded-lg transition relative"
              >
                <ShoppingCart className="w-5 h-5" />
                <span className="absolute top-1 right-1 w-4 h-4 bg-amber-500 text-zinc-950 rounded-full text-[10px] font-bold flex items-center justify-center">
                  0
                </span>
              </button>
            </Link>
          )}

          <div className="h-6 w-px bg-zinc-800 mx-1 hidden sm:block" />

          <Link href="/entrar">
            <Button variant="outline" size="sm" className="flex items-center gap-1.5">
              <User className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Entrar PF / PJ</span>
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
