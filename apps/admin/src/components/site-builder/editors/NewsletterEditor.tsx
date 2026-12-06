'use client';

import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { NewsletterConfig } from '@/types/site-builder';
import { ColorPickerField } from '../controls/ColorPickerField';

interface NewsletterEditorProps {
  value: NewsletterConfig;
  onChange: (next: NewsletterConfig) => void;
}

export function NewsletterEditor({ value, onChange }: NewsletterEditorProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/70 border border-zinc-800">
        <div>
          <p className="text-xs font-semibold text-zinc-200">Exibir Seção na Home</p>
          <p className="text-[11px] text-zinc-500">Bloco &quot;Receba Ofertas e Novidades&quot;</p>
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...value, isVisible: !value.isVisible })}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
            value.isVisible
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
              : 'bg-zinc-950 border-zinc-800 text-zinc-400'
          }`}
        >
          {value.isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>{value.isVisible ? 'Visível' : 'Oculto'}</span>
        </button>
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Eyebrow (Sobretítulo)
        </label>
        <input
          type="text"
          value={value.eyebrowText ?? ''}
          onChange={(e) => onChange({ ...value, eyebrowText: e.target.value })}
          placeholder="OFERTAS & LANÇAMENTOS"
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Título da Newsletter
        </label>
        <input
          type="text"
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Subtítulo
        </label>
        <textarea
          rows={3}
          value={value.subtitle}
          onChange={(e) => onChange({ ...value, subtitle: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Placeholder do Campo de E-mail
        </label>
        <input
          type="text"
          value={value.placeholder ?? ''}
          onChange={(e) => onChange({ ...value, placeholder: e.target.value })}
          placeholder="Digite seu melhor e-mail corporativo..."
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Texto do Botão
        </label>
        <input
          type="text"
          value={value.buttonLabel}
          onChange={(e) => onChange({ ...value, buttonLabel: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <ColorPickerField
          label="Cor de Fundo"
          value={value.bgColor || '#09090b'}
          onChange={(bgColor) => onChange({ ...value, bgColor })}
        />
        <ColorPickerField
          label="Cor de Destaque"
          value={value.accentColor || '#f59e0b'}
          onChange={(accentColor) => onChange({ ...value, accentColor })}
        />
      </div>
    </div>
  );
}
