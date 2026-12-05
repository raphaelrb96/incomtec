'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectDropdownOption {
  value: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  isAction?: boolean;
}

interface SelectDropdownProps {
  value: string;
  options: SelectDropdownOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  sectionLabel?: string;
  searchable?: boolean;
  onChange: (value: string) => void;
  className?: string;
  buttonClassName?: string;
  align?: 'left' | 'right';
}

export function SelectDropdown({
  value,
  options,
  placeholder = 'Selecionar...',
  searchPlaceholder = 'Buscar...',
  sectionLabel,
  searchable = false,
  onChange,
  className,
  buttonClassName,
  align = 'left',
}: SelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value && !o.isAction);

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

  const regularOptions = useMemo(() => {
    const base = options.filter((o) => !o.isAction);
    const term = searchTerm.trim().toLowerCase();
    if (!term) return base;
    return base.filter((o) => o.label.toLowerCase().includes(term));
  }, [options, searchTerm]);

  const actionOptions = useMemo(() => options.filter((o) => o.isAction), [options]);

  return (
    <div ref={containerRef} className={cn('relative inline-block', className)}>
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setSearchTerm('');
        }}
        aria-expanded={open}
        className={cn(
          'flex items-center justify-between gap-2.5 bg-zinc-900 hover:bg-zinc-800/90 border rounded-xl px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-zinc-100 transition cursor-pointer min-w-[200px]',
          open ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-zinc-800',
          buttonClassName
        )}
      >
        <span className="truncate">{selectedOption?.label || placeholder}</span>
        <ChevronsUpDown
          className={cn(
            'w-3.5 h-3.5 text-zinc-400 shrink-0 transition-colors',
            open && 'text-amber-400'
          )}
        />
      </button>

      {open && (
        <div
          className={cn(
            'absolute z-50 mt-2 min-w-[260px] w-max max-w-xs bg-zinc-950/95 backdrop-blur-md border border-zinc-800 rounded-xl shadow-2xl shadow-black/70 overflow-hidden',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          {searchable && (
            <div className="p-2 border-b border-zinc-800/80">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-zinc-900/70 border border-zinc-800/80 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          )}

          <div className="p-1.5 space-y-0.5 max-h-60 overflow-y-auto">
            {sectionLabel && (
              <p className="px-2.5 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                {sectionLabel}
              </p>
            )}

            {regularOptions.length === 0 ? (
              <div className="px-3 py-2 text-[11px] text-zinc-500 font-medium">
                {placeholder}
              </div>
            ) : (
              regularOptions.map((opt) => {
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
                      'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs transition cursor-pointer',
                      isSelected
                        ? 'bg-amber-500 text-zinc-950 font-bold shadow-sm'
                        : 'text-zinc-200 hover:bg-zinc-900 hover:text-white font-medium'
                    )}
                  >
                    <span className="w-3.5 shrink-0 flex items-center justify-center">
                      {isSelected ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : opt.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{opt.label}</p>
                      {opt.description && (
                        <p
                          className={cn(
                            'text-[10px] truncate font-normal',
                            isSelected ? 'text-zinc-800' : 'text-zinc-500'
                          )}
                        >
                          {opt.description}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {actionOptions.length > 0 && (
            <div className="p-1.5 border-t border-zinc-800/80 space-y-0.5 bg-zinc-950">
              {actionOptions.map((act) => (
                <button
                  key={act.value}
                  type="button"
                  onClick={() => {
                    onChange(act.value);
                    setOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs font-semibold text-zinc-200 hover:bg-amber-500/15 hover:text-amber-300 transition cursor-pointer"
                >
                  <span className="w-4 flex items-center justify-center text-amber-400">
                    {act.icon}
                  </span>
                  <span>{act.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
