'use client';

import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  Eye,
  EyeOff,
  FileSpreadsheet,
  LayoutGrid,
  ListChecks,
  Mail,
  Palette,
  PanelBottom,
  PanelTop,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  ADMIN_SECTION_LABELS,
  AdminSectionId,
  SectionKey,
  SectionOrderItem,
} from '@/types/site-builder';

interface SectionTreeSidebarProps {
  sectionsOrder: SectionOrderItem[];
  topbarVisible: boolean;
  footerVisible: boolean;
  selectedSection: AdminSectionId;
  onSelectSection: (section: AdminSectionId) => void;
  onMoveSection: (index: number, direction: 'up' | 'down') => void;
  onToggleSectionVisibility: (section: AdminSectionId) => void;
}

const SECTION_ICONS: Record<
  AdminSectionId,
  React.ComponentType<{ className?: string }>
> = {
  theme: Palette,
  topbar: Tag,
  header: PanelTop,
  hero: Sparkles,
  trustBar: ShieldCheck,
  visualCategories: LayoutGrid,
  featuredProducts: ShoppingBag,
  bomCtaBanner: FileSpreadsheet,
  howItWorks: ListChecks,
  guidesSection: BookOpen,
  partnerBrands: Award,
  newsletter: Mail,
  footer: PanelBottom,
};

export function SectionTreeSidebar({
  sectionsOrder,
  topbarVisible,
  footerVisible,
  selectedSection,
  onSelectSection,
  onMoveSection,
  onToggleSectionVisibility,
}: SectionTreeSidebarProps) {
  const renderFixedItem = (
    id: 'theme' | 'topbar' | 'header' | 'footer',
    hasToggle: boolean,
    isVisible = true
  ) => {
    const Icon = SECTION_ICONS[id];
    const isSelected = selectedSection === id;

    return (
      <div
        key={id}
        className={`group flex items-center gap-2 px-2.5 py-2 rounded-xl border transition-colors ${
          isSelected
            ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
            : 'bg-zinc-900/40 border-transparent hover:border-zinc-800 hover:bg-zinc-900 text-zinc-300'
        } ${!isVisible ? 'opacity-50' : ''}`}
      >
        <button
          type="button"
          onClick={() => onSelectSection(id)}
          className="flex-1 flex items-center gap-2.5 text-left min-w-0"
        >
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isSelected ? 'text-amber-400' : 'text-zinc-500 group-hover:text-zinc-300'
            }`}
          />
          <span className="text-xs font-medium truncate">
            {ADMIN_SECTION_LABELS[id]}
          </span>
        </button>

        {hasToggle && (
          <button
            type="button"
            title={isVisible ? 'Ocultar seção' : 'Exibir seção'}
            onClick={() => onToggleSectionVisibility(id)}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          >
            {isVisible ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>
    );
  };

  return (
    <aside className="flex flex-col h-full bg-zinc-950 border-r border-zinc-800 select-none">
      <div className="px-4 py-3 border-b border-zinc-800">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Árvore de Seções
        </p>
        <p className="text-xs text-zinc-500 mt-0.5">
          Reordene ou oculte blocos da loja
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        <p className="px-2 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Global & Cabeçalho
        </p>
        {renderFixedItem('theme', false, true)}
        {renderFixedItem('topbar', true, topbarVisible)}
        {renderFixedItem('header', false, true)}

        <p className="px-2 pt-3 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Corpo da Página (Ordenável)
        </p>
        {sectionsOrder.map((item, index) => {
          const Icon = SECTION_ICONS[item.key as SectionKey] || LayoutGrid;
          const isSelected = selectedSection === item.key;

          return (
            <div
              key={item.key}
              className={`group flex items-center gap-2 px-2.5 py-2 rounded-xl border transition-colors ${
                isSelected
                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
                  : 'bg-zinc-900/40 border-transparent hover:border-zinc-800 hover:bg-zinc-900 text-zinc-300'
              } ${!item.isVisible ? 'opacity-50' : ''}`}
            >
              <button
                type="button"
                onClick={() => onSelectSection(item.key)}
                className="flex-1 flex items-center gap-2.5 text-left min-w-0"
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isSelected
                      ? 'text-amber-400'
                      : 'text-zinc-500 group-hover:text-zinc-300'
                  }`}
                />
                <span className="text-xs font-medium truncate">
                  {ADMIN_SECTION_LABELS[item.key]}
                </span>
              </button>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  title="Mover para cima"
                  disabled={index === 0}
                  onClick={() => onMoveSection(index, 'up')}
                  className="p-1 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 disabled:opacity-25 disabled:pointer-events-none transition-colors"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Mover para baixo"
                  disabled={index === sectionsOrder.length - 1}
                  onClick={() => onMoveSection(index, 'down')}
                  className="p-1 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 disabled:opacity-25 disabled:pointer-events-none transition-colors"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title={item.isVisible ? 'Ocultar seção' : 'Exibir seção'}
                  onClick={() => onToggleSectionVisibility(item.key)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
                >
                  {item.isVisible ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          );
        })}

        <p className="px-2 pt-3 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Rodapé
        </p>
        {renderFixedItem('footer', true, footerVisible)}
      </div>
    </aside>
  );
}
