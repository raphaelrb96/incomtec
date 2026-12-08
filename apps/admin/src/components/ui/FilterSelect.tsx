'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FilterSelectOption {
  value: string;
  label: string;
  description?: string;
  count?: number;
  dotColor?: string;
  icon?: React.ReactNode;
  badge?: string;
  badgeClassName?: string;
}

export interface FilterSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: FilterSelectOption[];
  placeholder?: string;
  allLabel?: string;
  sectionLabel?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  icon?: React.ReactNode;
  clearable?: boolean;
  align?: 'left' | 'right';
  className?: string;
  buttonClassName?: string;
}

/**
 * Seletor dropdown universal para filtros do Painel Admin INCOMTEC.
 * Suporta busca interna automática, indicador de filtro ativo em vermelho rubi,
 * limpeza rápida e descrições/contadores opcionais.
 */
export function FilterSelect({
  value,
  onChange,
  options,
  placeholder = 'Selecionar...',
  allLabel,
  sectionLabel,
  searchable,
  searchPlaceholder = 'Filtrar opções...',
  icon,
  clearable = true,
  align = 'left',
  className,
  buttonClassName,
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const fullOptions = useMemo(() => {
    if (!allLabel) return options;
    const hasAll = options.some((o) => o.value === 'all');
    if (hasAll) return options;
    return [{ value: 'all', label: allLabel }, ...options];
  }, [options, allLabel]);

  const selectedOption = fullOptions.find((o) => o.value === value);
  const isFiltered = value !== 'all' && value !== '';
  const shouldShowSearch = searchable ?? fullOptions.length > 6;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const filteredOptions = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return fullOptions;
    return fullOptions.filter(
      (o) =>
        o.label.toLowerCase().includes(term) ||
        (o.description && o.description.toLowerCase().includes(term))
    );
  }, [fullOptions, searchTerm]);

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setSearchTerm('');
        }}
        aria-expanded={open}
        className={cn(
          'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer',
          open
            ? 'border-red-600 ring-2 ring-red-600/20 bg-zinc-900 text-zinc-100'
            : isFiltered
              ? 'border-red-600/40 bg-red-600/10 text-zinc-900 dark:text-red-200 hover:bg-red-600/15'
              : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900/70',
          buttonClassName
        )}
      >
        <span className="flex items-center gap-2 min-w-0">
          {icon && (
            <span className={cn('shrink-0', isFiltered ? 'text-red-400' : 'text-zinc-500')}>
              {icon}
            </span>
          )}
          {selectedOption?.dotColor && (
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: selectedOption.dotColor }}
            />
          )}
          <span className="truncate font-medium">
            {selectedOption?.label || placeholder}
          </span>
        </span>

        <span className="flex items-center gap-1 shrink-0">
          {clearable && isFiltered && (
            <span
              role="button"
              tabIndex={-1}
              title="Limpar filtro"
              onClick={(e) => {
                e.stopPropagation();
                onChange('all');
                setOpen(false);
              }}
              className="p-0.5 rounded-md hover:bg-red-600/20 text-red-400 transition-colors"
            >
              <X className="w-3 h-3" />
            </span>
          )}
          <ChevronDown
            className={cn(
              'w-3.5 h-3.5 transition-transform duration-150',
              open ? 'rotate-180 text-red-400' : 'text-zinc-500'
            )}
          />
        </span>
      </button>

      {open && (
        <div
          className={cn(
            'absolute z-50 mt-1.5 min-w-full w-max max-w-xs bg-zinc-950/95 backdrop-blur-md border border-zinc-800 rounded-xl shadow-2xl shadow-black/80 overflow-hidden',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          {shouldShowSearch && (
            <div className="p-2 border-b border-zinc-800/80">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-zinc-900/80 border border-zinc-800 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
                />
              </div>
            </div>
          )}

          <div className="p-1.5 space-y-0.5 max-h-64 overflow-y-auto">
            {sectionLabel && (
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                {sectionLabel}
              </div>
            )}

            {filteredOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-zinc-500">
                Nenhuma opção encontrada
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      'w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer',
                      isSelected
                        ? 'bg-red-600/15 text-zinc-900 dark:text-red-200 font-semibold'
                        : 'text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100'
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {opt.icon && (
                        <span className="shrink-0 text-zinc-400">{opt.icon}</span>
                      )}
                      {opt.dotColor && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: opt.dotColor }}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">
                          {opt.label}
                        </div>
                        {opt.description && (
                          <div className="text-[11px] text-zinc-500 truncate">
                            {opt.description}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.badge && (
                        <span
                          className={cn(
                            'text-[10px] font-bold px-2 py-0.5 rounded-full border',
                            opt.badgeClassName ||
                              'bg-zinc-900 text-zinc-300 border-zinc-700'
                          )}
                        >
                          {opt.badge}
                        </span>
                      )}
                      {typeof opt.count === 'number' && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                          {opt.count}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 text-red-400" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
