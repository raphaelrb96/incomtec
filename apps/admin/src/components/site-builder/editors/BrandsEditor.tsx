'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { BrandsStripConfig } from '@/types/site-builder';

interface BrandsEditorProps {
  value: BrandsStripConfig;
  onChange: (next: BrandsStripConfig) => void;
}

export function BrandsEditor({ value, onChange }: BrandsEditorProps) {
  const updateBrand = (
    idx: number,
    patch: Partial<{ name: string; logoUrl?: string; href?: string }>
  ) => {
    const next = [...value.brands];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...value, brands: next });
  };

  const addBrand = () => {
    onChange({
      ...value,
      brands: [...value.brands, { name: 'NOVA MARCA' }],
    });
  };

  const removeBrand = (idx: number) => {
    onChange({
      ...value,
      brands: value.brands.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Título da Faixa de Marcas
        </label>
        <input
          type="text"
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        />
      </div>

      <div className="pt-2 border-t border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-300">
            Marcas ({value.brands.length})
          </span>
          <button
            type="button"
            onClick={addBrand}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-400 text-[11px] font-medium hover:bg-amber-500/20"
          >
            <Plus className="w-3.5 h-3.5" /> Adicionar Marca
          </button>
        </div>

        <div className="space-y-2">
          {value.brands.map((brand, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={brand.name}
                onChange={(e) => updateBrand(idx, { name: e.target.value })}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
              />
              <button
                type="button"
                onClick={() => removeBrand(idx)}
                className="p-1.5 text-zinc-500 hover:text-red-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
