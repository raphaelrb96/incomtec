'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { FooterConfig } from '@/types/site-builder';
import { ColorPickerField } from '../controls/ColorPickerField';

interface FooterEditorProps {
  value: FooterConfig;
  onChange: (next: FooterConfig) => void;
}

export function FooterEditor({ value, onChange }: FooterEditorProps) {
  const updateColumnTitle = (colIdx: number, title: string) => {
    const nextCols = [...value.columns];
    nextCols[colIdx] = { ...nextCols[colIdx], title };
    onChange({ ...value, columns: nextCols });
  };

  const updateLink = (
    colIdx: number,
    linkIdx: number,
    field: 'label' | 'href',
    val: string
  ) => {
    const nextCols = [...value.columns];
    const nextLinks = [...nextCols[colIdx].links];
    nextLinks[linkIdx] = { ...nextLinks[linkIdx], [field]: val };
    nextCols[colIdx] = { ...nextCols[colIdx], links: nextLinks };
    onChange({ ...value, columns: nextCols });
  };

  const addLink = (colIdx: number) => {
    const nextCols = [...value.columns];
    nextCols[colIdx] = {
      ...nextCols[colIdx],
      links: [...nextCols[colIdx].links, { label: 'Novo Link', href: '/' }],
    };
    onChange({ ...value, columns: nextCols });
  };

  const removeLink = (colIdx: number, linkIdx: number) => {
    const nextCols = [...value.columns];
    nextCols[colIdx] = {
      ...nextCols[colIdx],
      links: nextCols[colIdx].links.filter((_, i) => i !== linkIdx),
    };
    onChange({ ...value, columns: nextCols });
  };

  return (
    <div className="space-y-4">
      <ColorPickerField
        label="Cor de Fundo do Rodapé"
        value={value.bgColor}
        onChange={(bgColor) => onChange({ ...value, bgColor })}
      />

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Título da Marca
        </label>
        <input
          type="text"
          value={value.brandTitle}
          onChange={(e) => onChange({ ...value, brandTitle: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Descrição Institucional
        </label>
        <textarea
          rows={3}
          value={value.brandDescription}
          onChange={(e) => onChange({ ...value, brandDescription: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Selo de Segurança
          </label>
          <input
            type="text"
            value={value.securityBadgeText}
            onChange={(e) =>
              onChange({ ...value, securityBadgeText: e.target.value })
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Meios de Pagamento
          </label>
          <input
            type="text"
            value={value.paymentMethodsText}
            onChange={(e) =>
              onChange({ ...value, paymentMethodsText: e.target.value })
            }
            className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-zinc-800 space-y-3">
        {value.columns.map((col, colIdx) => (
          <div
            key={colIdx}
            className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={col.title}
                onChange={(e) => updateColumnTitle(colIdx, e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-semibold text-amber-400"
              />
              <button
                type="button"
                onClick={() => addLink(colIdx)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 text-amber-400 text-[11px]"
              >
                <Plus className="w-3 h-3" /> Link
              </button>
            </div>

            {col.links.map((link, linkIdx) => (
              <div
                key={linkIdx}
                className="grid grid-cols-[1fr_1fr_auto] gap-1.5 items-center"
              >
                <input
                  type="text"
                  value={link.label}
                  onChange={(e) =>
                    updateLink(colIdx, linkIdx, 'label', e.target.value)
                  }
                  className="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                />
                <input
                  type="text"
                  value={link.href}
                  onChange={(e) =>
                    updateLink(colIdx, linkIdx, 'href', e.target.value)
                  }
                  className="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 font-mono"
                />
                <button
                  type="button"
                  onClick={() => removeLink(colIdx, linkIdx)}
                  className="p-1 text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
