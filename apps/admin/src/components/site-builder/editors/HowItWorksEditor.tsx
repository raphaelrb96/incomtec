'use client';

import React from 'react';
import { Eye, EyeOff, FileText, Search, ShieldCheck, Truck } from 'lucide-react';
import type { HowItWorksConfig, HowItWorksStep } from '@/types/site-builder';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { ColorPickerField } from '../controls/ColorPickerField';

interface HowItWorksEditorProps {
  value: HowItWorksConfig;
  onChange: (next: HowItWorksConfig) => void;
}

const ICON_OPTIONS: Array<{
  value: HowItWorksStep['icon'];
  label: string;
  icon: React.ReactNode;
}> = [
  { value: 'search', label: 'Lupa (Busca)', icon: <Search className="w-3.5 h-3.5" /> },
  { value: 'file', label: 'Documento (BOM)', icon: <FileText className="w-3.5 h-3.5" /> },
  { value: 'shield', label: 'Escudo (Garantia)', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  { value: 'truck', label: 'Caminhão (Entrega)', icon: <Truck className="w-3.5 h-3.5" /> },
];

export function HowItWorksEditor({ value, onChange }: HowItWorksEditorProps) {
  const updateStep = (index: number, patch: Partial<HowItWorksStep>) => {
    const nextSteps = value.steps.map((s, i) => (i === index ? { ...s, ...patch } : s));
    onChange({ ...value, steps: nextSteps });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/70 border border-zinc-800">
        <div>
          <p className="text-xs font-semibold text-zinc-200">Exibir Seção na Home</p>
          <p className="text-[11px] text-zinc-500">Bloco &quot;Como Funciona (4 Passos)&quot;</p>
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
          value={value.eyebrowText}
          onChange={(e) => onChange({ ...value, eyebrowText: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Título Principal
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
          rows={2}
          value={value.subtitle}
          onChange={(e) => onChange({ ...value, subtitle: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <ColorPickerField
          label="Cor de Fundo"
          value={value.bgColor}
          onChange={(bgColor) => onChange({ ...value, bgColor })}
        />
        <ColorPickerField
          label="Cor de Destaque"
          value={value.accentColor}
          onChange={(accentColor) => onChange({ ...value, accentColor })}
        />
      </div>

      <div className="pt-2 border-t border-zinc-800 space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Passos ({value.steps.length})
        </p>

        {value.steps.map((step, idx) => (
          <div
            key={step.id || idx}
            className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2.5"
          >
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-medium text-zinc-400 mb-1">
                  Número
                </label>
                <input
                  type="text"
                  value={step.stepNumber}
                  onChange={(e) => updateStep(idx, { stepNumber: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-mono text-amber-300 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-[10px] font-medium text-zinc-400 mb-1">
                  Ícone
                </label>
                <FilterSelect
                  value={step.icon}
                  onChange={(val) =>
                    updateStep(idx, { icon: val as HowItWorksStep['icon'] })
                  }
                  clearable={false}
                  searchable={false}
                  options={ICON_OPTIONS}
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-medium text-zinc-400 mb-1">
                Título do Passo
              </label>
              <input
                type="text"
                value={step.title}
                onChange={(e) => updateStep(idx, { title: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-medium text-zinc-400 mb-1">
                Descrição
              </label>
              <textarea
                rows={2}
                value={step.description}
                onChange={(e) => updateStep(idx, { description: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
