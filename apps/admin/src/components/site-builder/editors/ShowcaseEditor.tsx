'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ProductShowcaseConfig, ShowcaseProductItem } from '@/types/site-builder';
import { ImageUploadField } from '../controls/ImageUploadField';

interface ShowcaseEditorProps {
  value: ProductShowcaseConfig;
  onChange: (next: ProductShowcaseConfig) => void;
}

export function ShowcaseEditor({ value, onChange }: ShowcaseEditorProps) {
  const updateItem = (idx: number, patch: Partial<ShowcaseProductItem>) => {
    const next = [...value.items];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...value, items: next });
  };

  const addItem = () => {
    onChange({
      ...value,
      items: [
        ...value.items,
        {
          sku: `INC-${Date.now().toString().slice(-4)}`,
          mpn: 'PART-NUMBER',
          brand: 'SIEMENS',
          name: 'Novo Produto em Destaque',
          imageUrl: '',
          price: 990,
          tierNote: 'Faturamento B2B disponível',
          stockLabel: '10 un. em estoque',
          isVisible: true,
        },
      ],
    });
  };

  const removeItem = (idx: number) => {
    onChange({
      ...value,
      items: value.items.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Eyebrow (Sobretítulo)
        </label>
        <input
          type="text"
          value={value.eyebrowText}
          onChange={(e) => onChange({ ...value, eyebrowText: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Título da Vitrine
        </label>
        <input
          type="text"
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 items-end">
        <label className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer">
          <span className="text-xs text-zinc-300">Badge Desconto Pix</span>
          <input
            type="checkbox"
            checked={value.showPixDiscountBadge}
            onChange={(e) =>
              onChange({ ...value, showPixDiscountBadge: e.target.checked })
            }
            className="accent-amber-500 w-4 h-4"
          />
        </label>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Desconto Pix (%)
          </label>
          <input
            type="number"
            min={0}
            max={50}
            value={value.pixDiscountPercent}
            onChange={(e) =>
              onChange({ ...value, pixDiscountPercent: Number(e.target.value) })
            }
            className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-300">
            Produtos em Destaque ({value.items.length})
          </span>
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-400 text-[11px] font-medium hover:bg-amber-500/20"
          >
            <Plus className="w-3.5 h-3.5" /> Adicionar SKU
          </button>
        </div>

        {value.items.map((item, idx) => (
          <div
            key={`${item.sku}-${idx}`}
            className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-amber-400">
                Produto #{idx + 1}
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={item.isVisible}
                  onChange={(e) =>
                    updateItem(idx, { isVisible: e.target.checked })
                  }
                  className="accent-amber-500"
                />
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="SKU"
                value={item.sku}
                onChange={(e) => updateItem(idx, { sku: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 font-mono"
              />
              <input
                type="text"
                placeholder="MPN"
                value={item.mpn}
                onChange={(e) => updateItem(idx, { mpn: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Fabricante"
                value={item.brand}
                onChange={(e) => updateItem(idx, { brand: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
              <input
                type="number"
                placeholder="Preço (R$)"
                value={item.price}
                onChange={(e) => updateItem(idx, { price: Number(e.target.value) })}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
            </div>

            <input
              type="text"
              placeholder="Nome do produto"
              value={item.name}
              onChange={(e) => updateItem(idx, { name: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Nota escalonada"
                value={item.tierNote}
                onChange={(e) => updateItem(idx, { tierNote: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
              <input
                type="text"
                placeholder="Estoque"
                value={item.stockLabel}
                onChange={(e) => updateItem(idx, { stockLabel: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
            </div>

            <ImageUploadField
              label="Foto do Produto"
              value={item.imageUrl}
              folder="site-builder/products"
              aiContext={
                item.name?.trim() || item.sku?.trim()
                  ? {
                      entityType: 'product',
                      entityName: item.name?.trim() || item.sku?.trim() || 'Produto Industrial',
                      secondaryName: item.brand?.trim() || undefined,
                    }
                  : undefined
              }
              onChange={(imageUrl) => updateItem(idx, { imageUrl })}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
