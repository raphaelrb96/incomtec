'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { BomBannerConfig } from '@/types/site-builder';
import { ColorPickerField } from '../controls/ColorPickerField';

interface BomBannerEditorProps {
  value: BomBannerConfig;
  onChange: (next: BomBannerConfig) => void;
}

export function BomBannerEditor({ value, onChange }: BomBannerEditorProps) {
  const updateChecklist = (idx: number, text: string) => {
    const next = [...value.checklistItems];
    next[idx] = text;
    onChange({ ...value, checklistItems: next });
  };

  const addChecklist = () => {
    onChange({
      ...value,
      checklistItems: [...value.checklistItems, 'Novo benefício B2B'],
    });
  };

  const removeChecklist = (idx: number) => {
    onChange({
      ...value,
      checklistItems: value.checklistItems.filter((_, i) => i !== idx),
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
          Título do Banner
        </label>
        <input
          type="text"
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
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
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <ColorPickerField
          label="Gradiente Início"
          value={value.gradientFrom}
          onChange={(gradientFrom) => onChange({ ...value, gradientFrom })}
        />
        <ColorPickerField
          label="Gradiente Fim"
          value={value.gradientTo}
          onChange={(gradientTo) => onChange({ ...value, gradientTo })}
        />
      </div>

      <div className="pt-2 border-t border-zinc-800 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-300">Itens do Checklist</span>
          <button
            type="button"
            onClick={addChecklist}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 text-amber-400 text-[11px]"
          >
            <Plus className="w-3 h-3" /> Item
          </button>
        </div>

        {value.checklistItems.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              value={item}
              onChange={(e) => updateChecklist(idx, e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            />
            <button
              type="button"
              onClick={() => removeChecklist(idx)}
              className="p-1.5 text-zinc-500 hover:text-red-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="pt-2 border-t border-zinc-800 space-y-3">
        <p className="text-xs font-semibold text-amber-400">Botão Primário</p>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            placeholder="Texto"
            value={value.primaryButton.label}
            onChange={(e) =>
              onChange({
                ...value,
                primaryButton: { ...value.primaryButton, label: e.target.value },
              })
            }
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            placeholder="Link"
            value={value.primaryButton.href}
            onChange={(e) =>
              onChange({
                ...value,
                primaryButton: { ...value.primaryButton, href: e.target.value },
              })
            }
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ColorPickerField
            label="Fundo"
            value={value.primaryButton.bgColor}
            onChange={(bgColor) =>
              onChange({
                ...value,
                primaryButton: { ...value.primaryButton, bgColor },
              })
            }
          />
          <ColorPickerField
            label="Texto"
            value={value.primaryButton.textColor}
            onChange={(textColor) =>
              onChange({
                ...value,
                primaryButton: { ...value.primaryButton, textColor },
              })
            }
          />
        </div>
      </div>

      <div className="pt-2 border-t border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-300">Botão Secundário</span>
          <input
            type="checkbox"
            checked={value.secondaryButton.isVisible}
            onChange={(e) =>
              onChange({
                ...value,
                secondaryButton: {
                  ...value.secondaryButton,
                  isVisible: e.target.checked,
                },
              })
            }
            className="accent-amber-500"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            placeholder="Texto"
            value={value.secondaryButton.label}
            onChange={(e) =>
              onChange({
                ...value,
                secondaryButton: { ...value.secondaryButton, label: e.target.value },
              })
            }
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            placeholder="Link"
            value={value.secondaryButton.href}
            onChange={(e) =>
              onChange({
                ...value,
                secondaryButton: { ...value.secondaryButton, href: e.target.value },
              })
            }
            className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
          />
        </div>
      </div>
    </div>
  );
}
