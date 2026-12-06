'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FilterSelectOption {
  value: string;
  label: string;
  description?: string;
  count?: number;
  icon?: React.ReactNode;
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
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const isFiltered = Boolean(allLabel ? value !== 'all' && value !== '' : value !== '');
  const showSearch = searchable ?? options.length > 6;

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q))
    );
  }, [options, search]);

  const displayLabel = selectedOption
    ? selectedOption.label
    : allLabel && (value === 'all' || !value)
      ? allLabel
      : placeholder;

  return (
    <div ref={containerRef} className={cn('relative inline-block text-left', className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-all cursor-pointer',
          isFiltered
            ? 'bg-amber-50 border-amber-400 text-amber-950 font-semibold'
            : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700',
          buttonClassName
        )}
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          {icon && <span className="text-amber-600 shrink-0">{icon}</span>}
          <span className="truncate">{displayLabel}</span>
        </span>

        <span className="inline-flex items-center gap-1 shrink-0">
          {clearable && isFiltered && allLabel && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onChange('all');
                setOpen(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.stopPropagation();
                  onChange('all');
                  setOpen(false);
                }
              }}
              title="Limpar filtro"
              className="p-0.5 rounded hover:bg-amber-200/70 text-amber-800"
            >
              <X className="w-3 h-3" />
            </span>
          )}
          <ChevronDown
            className={cn(
              'w-3.5 h-3.5 text-slate-400 transition-transform',
              open && 'rotate-180 text-amber-600'
            )}
          />
        </span>
      </button>

      {open && (
        <div
          className={cn(
            'absolute z-50 mt-1.5 w-full min-w-[210px] rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          {showSearch && (
            <div className="p-2 border-b border-slate-100">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  autoFocus
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          )}

          {sectionLabel && (
            <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
              {sectionLabel}
            </div>
          )}

          <div className="max-h-60 overflow-y-auto p-1 space-y-0.5">
            {allLabel && (
              <button
                type="button"
                onClick={() => {
                  onChange('all');
                  setOpen(false);
                  setSearch('');
                }}
                className={cn(
                  'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left cursor-pointer transition-colors',
                  value === 'all' || !value
                    ? 'bg-amber-50 text-amber-900 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                )}
              >
                <span className="truncate">{allLabel}</span>
                {(value === 'all' || !value) && <Check className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
              </button>
            )}

            {filteredOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">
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
                      setSearch('');
                    }}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left cursor-pointer transition-colors',
                      isSelected
                        ? 'bg-amber-50 text-amber-900 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="truncate block">{opt.label}</span>
                      {opt.description && (
                        <span className="text-[10px] text-slate-400 truncate block">
                          {opt.description}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {typeof opt.count === 'number' && (
                        <span className="text-[10px] font-mono text-slate-400">
                          {opt.count}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 text-amber-600" />}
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
