'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { HeaderConfig, TopbarConfig } from '@/types/site-builder';
import { ColorPickerField } from '../controls/ColorPickerField';

interface TopbarEditorProps {
  value: TopbarConfig;
  onChange: (next: TopbarConfig) => void;
}

export function TopbarEditor({ value, onChange }: TopbarEditorProps) {
  const updateLink = (idx: number, field: 'label' | 'href', val: string) => {
    const nextLinks = [...value.rightLinks];
    nextLinks[idx] = { ...nextLinks[idx], [field]: val };
    onChange({ ...value, rightLinks: nextLinks });
  };

  const addLink = () => {
    onChange({
      ...value,
      rightLinks: [...value.rightLinks, { label: 'Novo Link', href: '/' }],
    });
  };

  const removeLink = (idx: number) => {
    onChange({
      ...value,
      rightLinks: value.rightLinks.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-4">
      <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer">
        <span className="text-xs font-medium text-zinc-200">Exibir Topbar Superior</span>
        <input
          type="checkbox"
          checked={value.isVisible}
          onChange={(e) => onChange({ ...value, isVisible: e.target.checked })}
          className="accent-amber-500 w-4 h-4"
        />
      </label>

      <ColorPickerField
        label="Cor de Fundo da Topbar"
        value={value.bgColor}
        onChange={(bgColor) => onChange({ ...value, bgColor })}
      />

      <ColorPickerField
        label="Cor de Destaque (Accent)"
        value={value.accentColor}
        onChange={(accentColor) => onChange({ ...value, accentColor })}
      />

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Texto de Aviso (Announcement)
        </label>
        <input
          type="text"
          value={value.announcementText}
          onChange={(e) => onChange({ ...value, announcementText: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Texto de Telefone / Suporte
        </label>
        <input
          type="text"
          value={value.phoneText}
          onChange={(e) => onChange({ ...value, phoneText: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div className="pt-2 border-t border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-300">Links à Direita</span>
          <button
            type="button"
            onClick={addLink}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 text-amber-400 text-[11px] font-medium hover:bg-amber-500/20"
          >
            <Plus className="w-3 h-3" /> Adicionar
          </button>
        </div>

        {value.rightLinks.map((link, idx) => (
          <div
            key={idx}
            className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center p-2 rounded-xl bg-zinc-900/60 border border-zinc-800"
          >
            <input
              type="text"
              placeholder="Rótulo"
              value={link.label}
              onChange={(e) => updateLink(idx, 'label', e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
            />
            <input
              type="text"
              placeholder="/rota"
              value={link.href}
              onChange={(e) => updateLink(idx, 'href', e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 font-mono"
            />
            <button
              type="button"
              onClick={() => removeLink(idx)}
              className="p-1.5 text-zinc-500 hover:text-red-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

interface HeaderEditorProps {
  value: HeaderConfig;
  onChange: (next: HeaderConfig) => void;
}

export function HeaderEditor({ value, onChange }: HeaderEditorProps) {
  return (
    <div className="space-y-4">
      <ColorPickerField
        label="Cor de Fundo do Header"
        value={value.bgColor}
        onChange={(bgColor) => onChange({ ...value, bgColor })}
      />

      <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer">
        <span className="text-xs font-medium text-zinc-200">Header Fixo (Sticky)</span>
        <input
          type="checkbox"
          checked={value.isSticky}
          onChange={(e) => onChange({ ...value, isSticky: e.target.checked })}
          className="accent-amber-500 w-4 h-4"
        />
      </label>

      <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer">
        <span className="text-xs font-medium text-zinc-200">Barra de Departamentos / Mega-Menu</span>
        <input
          type="checkbox"
          checked={value.showDepartmentBar !== false}
          onChange={(e) => onChange({ ...value, showDepartmentBar: e.target.checked })}
          className="accent-amber-500 w-4 h-4"
        />
      </label>

      <ColorPickerField
        label="Cor da Borda Dourada Inferior"
        value={value.accentBorderColor || 'rgba(245, 158, 11, 0.25)'}
        onChange={(accentBorderColor) => onChange({ ...value, accentBorderColor })}
      />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Texto da Marca (Logo)
          </label>
          <input
            type="text"
            value={value.logoText}
            onChange={(e) => onChange({ ...value, logoText: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Badge da Logo
          </label>
          <input
            type="text"
            value={value.logoBadgeText}
            onChange={(e) => onChange({ ...value, logoBadgeText: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Subtítulo da Logo
        </label>
        <input
          type="text"
          value={value.logoSubtitle}
          onChange={(e) => onChange({ ...value, logoSubtitle: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Placeholder da Barra de Busca
        </label>
        <input
          type="text"
          value={value.searchPlaceholder}
          onChange={(e) => onChange({ ...value, searchPlaceholder: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Texto do Botão de Cotação
        </label>
        <input
          type="text"
          value={value.quoteButtonLabel}
          onChange={(e) => onChange({ ...value, quoteButtonLabel: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2">
        {(
          [
            ['showSearchBar', 'Barra de Busca'],
            ['showQuoteButton', 'Botão Cotação'],
            ['showFavoritesIcon', 'Ícone Favoritos'],
            ['showCartIcon', 'Ícone Carrinho'],
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800 cursor-pointer"
          >
            <span className="text-xs text-zinc-300">{label}</span>
            <input
              type="checkbox"
              checked={value[key]}
              onChange={(e) => onChange({ ...value, [key]: e.target.checked })}
              className="accent-amber-500 w-4 h-4"
            />
          </label>
        ))}
      </div>
    </div>
  );
}
