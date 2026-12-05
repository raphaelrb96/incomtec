'use client';

import React, { useEffect, useState } from 'react';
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
import { useAuth } from '@/contexts/AuthContext';
import {
  getUserFavorites,
  removeUserFavorite,
  type FavoriteRecord,
} from '@/lib/firestore/consumerService';
import { Button } from '@/components/ui/Button';

export default function FavoritosPage() {
  const { firebaseUser } = useAuth();
  const [items, setItems] = useState<Array<FavoriteRecord & { id: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFolder, setSelectedFolder] = useState<string>('Todas');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUser) return;
    getUserFavorites(firebaseUser.uid)
      .then(setItems)
      .finally(() => setLoading(false));
  }, [firebaseUser]);

  const folders = ['Todas', ...Array.from(new Set(items.map((i) => i.folder)))];
  const filteredItems =
    selectedFolder === 'Todas'
      ? items
      : items.filter((i) => i.folder === selectedFolder);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const removeItem = async (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    setSelectedIds((prev) => prev.filter((i) => i !== id));
    if (firebaseUser) {
      await removeUserFavorite(firebaseUser.uid, id);
    }
  };

  const handleBulkAction = (action: 'cart' | 'quote') => {
    if (selectedIds.length === 0) return;
    setFeedback(
      action === 'cart'
        ? `${selectedIds.length} item(ns) adicionado(s) ao carrinho!`
        : `${selectedIds.length} item(ns) enviado(s) para nova cotação (RFQ)!`
    );
    setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar para a vitrine
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Heart className="w-6 h-6 text-rose-500" />
              Meus Favoritos & Listas de Projeto
            </h1>
            <p className="text-sm text-slate-500">
              Organize componentes por projeto e envie em lote para o carrinho ou cotação.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              disabled={selectedIds.length === 0}
              onClick={() => handleBulkAction('quote')}
              className="text-xs inline-flex items-center gap-1.5"
            >
              <FileText className="w-4 h-4" />
              Cotar selecionados ({selectedIds.length})
            </Button>
            <Button
              disabled={selectedIds.length === 0}
              onClick={() => handleBulkAction('cart')}
              className="text-xs inline-flex items-center gap-1.5"
            >
              <ShoppingCart className="w-4 h-4" />
              Adicionar ao carrinho
            </Button>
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
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                selectedFolder === folder
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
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
                      className="mt-1 text-slate-500 hover:text-blue-600"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-5 h-5 text-blue-600" />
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
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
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
                      <span className="text-base font-bold text-slate-900">
                        R$ {item.unitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"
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
      </div>
    </div>
  );
}
