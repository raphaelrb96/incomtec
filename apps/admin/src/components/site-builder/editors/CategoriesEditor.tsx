'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CategoriesGridConfig, VisualCategoryItem } from '@/types/site-builder';
import { ImageUploadField } from '../controls/ImageUploadField';
import { SpacingSelectField } from '../controls/SpacingSelectField';

interface CategoriesEditorProps {
  value: CategoriesGridConfig;
  onChange: (next: CategoriesGridConfig) => void;
}

export function CategoriesEditor({ value, onChange }: CategoriesEditorProps) {
  const updateCategory = (idx: number, patch: Partial<VisualCategoryItem>) => {
    const next = [...value.categories];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...value, categories: next });
  };

  const addCategory = () => {
    onChange({
      ...value,
      categories: [
        ...value.categories,
        {
          id: `cat-${Date.now()}`,
          isVisible: true,
          title: 'Nova Categoria',
          countLabel: 'Linha Industrial',
          description: 'Descrição da categoria técnica.',
          imageUrl: '',
          href: '#vitrine',
          badgeBgColor: '#fef3c7',
          badgeTextColor: '#b45309',
        },
      ],
    });
  };

  const removeCategory = (idx: number) => {
    onChange({
      ...value,
      categories: value.categories.filter((_, i) => i !== idx),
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
          Título da Seção
        </label>
        <input
          type="text"
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Botão CTA
          </label>
          <input
            type="text"
            value={value.ctaLabel}
            onChange={(e) => onChange({ ...value, ctaLabel: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Link CTA
          </label>
          <input
            type="text"
            value={value.ctaHref}
            onChange={(e) => onChange({ ...value, ctaHref: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono"
          />
        </div>
      </div>

      <SpacingSelectField
        label="Colunas no Desktop"
        value={String(value.columnsDesktop)}
        options={[
          { label: '2 Colunas', value: '2' },
          { label: '3 Colunas', value: '3' },
          { label: '4 Colunas', value: '4' },
        ]}
        onChange={(cols) =>
          onChange({ ...value, columnsDesktop: Number(cols) as 2 | 3 | 4 })
        }
      />

      <div className="space-y-2.5 pt-2 border-t border-zinc-800">
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Título dos Departamentos
          </label>
          <input
            type="text"
            value={value.departmentsTitle ?? 'Departamentos Industriais'}
            onChange={(e) => onChange({ ...value, departmentsTitle: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
        </div>

        <label className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer">
          <span className="text-xs font-medium text-zinc-200">Exibir Capas nos Departamentos</span>
          <input
            type="checkbox"
            checked={value.showDepartmentCovers !== false}
            onChange={(e) => onChange({ ...value, showDepartmentCovers: e.target.checked })}
            className="accent-amber-500 w-4 h-4"
          />
        </label>

        <label className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer">
          <span className="text-xs font-medium text-zinc-200">Exibir Capas nas Categorias</span>
          <input
            type="checkbox"
            checked={value.showCategoryCovers !== false}
            onChange={(e) => onChange({ ...value, showCategoryCovers: e.target.checked })}
            className="accent-amber-500 w-4 h-4"
          />
        </label>

        <label className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer">
          <span className="text-xs font-medium text-zinc-200">Barra de Busca de Categorias</span>
          <input
            type="checkbox"
            checked={value.showCategorySearch !== false}
            onChange={(e) => onChange({ ...value, showCategorySearch: e.target.checked })}
            className="accent-amber-500 w-4 h-4"
          />
        </label>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Categorias Visíveis Inicialmente
          </label>
          <input
            type="number"
            min={3}
            max={48}
            value={value.initialVisibleCategories ?? 12}
            onChange={(e) =>
              onChange({
                ...value,
                initialVisibleCategories: Math.max(3, Number(e.target.value || 12)),
              })
            }
            className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-300">
            Cards de Categorias ({value.categories.length})
          </span>
          <button
            type="button"
            onClick={addCategory}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-400 text-[11px] font-medium hover:bg-amber-500/20"
          >
            <Plus className="w-3.5 h-3.5" /> Adicionar Card
          </button>
        </div>

        {value.categories.map((cat, idx) => (
          <div
            key={cat.id || idx}
            className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-amber-400">
                Categoria #{idx + 1}
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cat.isVisible}
                  onChange={(e) =>
                    updateCategory(idx, { isVisible: e.target.checked })
                  }
                  className="accent-amber-500"
                />
                <button
                  type="button"
                  onClick={() => removeCategory(idx)}
                  className="text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <input
              type="text"
              placeholder="Título"
              value={cat.title}
              onChange={(e) => updateCategory(idx, { title: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
            />
            <input
              type="text"
              placeholder="Subtítulo / Contagem"
              value={cat.countLabel}
              onChange={(e) => updateCategory(idx, { countLabel: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
            />
            <textarea
              rows={2}
              placeholder="Descrição"
              value={cat.description}
              onChange={(e) => updateCategory(idx, { description: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
            />
            <ImageUploadField
              label="Imagem da Categoria"
              value={cat.imageUrl}
              folder="site-builder/categories"
              aiContext={
                cat.title?.trim()
                  ? { entityType: 'category', entityName: cat.title.trim() }
                  : undefined
              }
              onChange={(imageUrl) => updateCategory(idx, { imageUrl })}
            />
            <input
              type="text"
              placeholder="URL destino"
              value={cat.href}
              onChange={(e) => updateCategory(idx, { href: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 font-mono"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
