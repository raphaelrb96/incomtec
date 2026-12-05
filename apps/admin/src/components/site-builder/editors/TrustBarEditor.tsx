'use client';

import React from 'react';
import type { TrustBarConfig, TrustBarItem } from '@/types/site-builder';
import { ColorPickerField } from '../controls/ColorPickerField';
import { SpacingSelectField } from '../controls/SpacingSelectField';

interface TrustBarEditorProps {
  value: TrustBarConfig;
  onChange: (next: TrustBarConfig) => void;
}

export function TrustBarEditor({ value, onChange }: TrustBarEditorProps) {
  const updateItem = (idx: number, patch: Partial<TrustBarItem>) => {
    const next = [...value.items];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...value, items: next });
  };

  return (
    <div className="space-y-4">
      <ColorPickerField
        label="Cor de Fundo da Faixa"
        value={value.bgColor}
        onChange={(bgColor) => onChange({ ...value, bgColor })}
      />
      <ColorPickerField
        label="Cor da Borda"
        value={value.borderColor}
        onChange={(borderColor) => onChange({ ...value, borderColor })}
      />

      <div className="space-y-3 pt-2 border-t border-zinc-800">
        {value.items.map((item, idx) => (
          <div
            key={item.id || idx}
            className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2.5"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              Card #{idx + 1}
            </p>

            <SpacingSelectField
              label="Ícone"
              value={item.icon}
              options={[
                { label: 'Pix / QR Code', value: 'qrcode' },
                { label: 'Boleto / Fatura', value: 'file' },
                { label: 'Carteira Digital', value: 'wallet' },
                { label: 'Entrega / Caminhão', value: 'truck' },
                { label: 'Segurança / Escudo', value: 'shield' },
              ]}
              onChange={(icon) =>
                updateItem(idx, { icon: icon as TrustBarItem['icon'] })
              }
            />

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Título</label>
              <input
                type="text"
                value={item.title}
                onChange={(e) => updateItem(idx, { title: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Subtítulo</label>
              <input
                type="text"
                value={item.subtitle}
                onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <ColorPickerField
                label="Fundo do Ícone"
                value={item.iconBgColor}
                onChange={(iconBgColor) => updateItem(idx, { iconBgColor })}
              />
              <ColorPickerField
                label="Cor do Ícone"
                value={item.iconColor}
                onChange={(iconColor) => updateItem(idx, { iconColor })}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
