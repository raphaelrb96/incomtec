'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Heart,
  FolderOpen,
  ShoppingCart,
  FileText,
  Trash2,
  ArrowLeft,
  CheckSquare,
  Square,
} from 'lucide-react';
import { useCommerce } from '@/contexts/CommerceContext';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';

export default function FavoritosPage() {
  const { favoriteItems, removeFavoriteById, addToCart } = useCommerce();
  const [selectedFolder, setSelectedFolder] = useState<string>('Todas');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const folders = ['Todas', ...Array.from(new Set(favoriteItems.map((i) => i.folder)))];
  const filteredItems =
    selectedFolder === 'Todas'
      ? favoriteItems
      : favoriteItems.filter((i) => i.folder === selectedFolder);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkAddToCart = async () => {
    if (selectedIds.length === 0) return;
    const chosen = favoriteItems.filter((i) => selectedIds.includes(i.id));
    for (const item of chosen) {
      await addToCart({
        id: item.id,
        sku: item.sku,
        mpn: item.mpn,
        name: item.name,
        manufacturer: item.manufacturer,
        unitPrice: item.unitPrice,
      });
    }
    setFeedback(`${chosen.length} item(ns) adicionado(s) ao carrinho!`);
    setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        <main className="max-w-5xl w-full mx-auto py-8 px-4 sm:px-6 flex-1 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-amber-600 mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar para a vitrine
              </Link>
              <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
                <Heart className="w-6 h-6 text-rose-500" />
                Meus Favoritos & Listas de Projeto
              </h1>
              <p className="text-sm text-slate-500">
                Organize componentes por projeto e envie em lote para o carrinho ou cotação.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/cotacoes/nova"
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:border-amber-400 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4 text-amber-600" />
                Cotar em Lote
              </Link>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={handleBulkAddToCart}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                Adicionar ({selectedIds.length})
              </button>
            </div>
          </div>

          {feedback && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              {feedback}
            </div>
          )}

          {/* Filtro de Pastas */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {folders.map((folder) => (
              <button
                key={folder}
                type="button"
                onClick={() => setSelectedFolder(folder)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                  selectedFolder === folder
                    ? 'bg-zinc-900 text-amber-400 border-zinc-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-amber-400'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                {folder}
              </button>
            ))}
          </div>

          {/* Lista de Favoritos */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
            {filteredItems.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Nenhum produto favorito encontrado nesta lista.
              </div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60"
                  >
                    <div className="flex items-start gap-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        className="mt-1 text-slate-500 hover:text-amber-600 cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-5 h-5 text-amber-600" />
                        ) : (
                          <Square className="w-5 h-5" />
                        )}
                      </button>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            MPN: {item.mpn}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500">
                            {item.manufacturer}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-semibold">
                            {item.folder}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 mt-1">{item.name}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          SKU: {item.sku} ·{' '}
                          <span className={item.inStock ? 'text-emerald-600 font-medium' : 'text-amber-600 font-medium'}>
                            {item.inStock ? 'Pronta entrega' : 'Sob encomenda'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="text-right">
                        <span className="block text-[11px] text-slate-400">Preço unitário</span>
                        <span className="text-base font-black text-slate-900">
                          {item.unitPrice > 0
                            ? `R$ ${item.unitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                            : 'Sob consulta'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          removeFavoriteById(item.id);
                          setSelectedIds((prev) => prev.filter((i) => i !== item.id));
                        }}
                        className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer"
                        title="Remover dos favoritos"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
