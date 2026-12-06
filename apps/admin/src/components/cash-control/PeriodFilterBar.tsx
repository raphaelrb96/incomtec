'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown } from 'lucide-react';
import type { DateFilterPreset, DateRangeFilter } from '@/lib/cash-control/engine';
import { cn } from '@/lib/utils';

const PRESETS: Array<{ id: DateFilterPreset; label: string }> = [
  { id: 'today', label: 'Hoje' },
  { id: 'yesterday', label: 'Ontem' },
  { id: '7d', label: 'Últimos 7 dias' },
  { id: 'this_month', label: 'Este Mês' },
  { id: '30d', label: 'Últimos 30 dias' },
  { id: '90d', label: 'Últimos 90 dias' },
  { id: '1y', label: 'Último 1 Ano' },
  { id: 'custom', label: 'Personalizado' },
];

interface PeriodFilterBarProps {
  value: DateRangeFilter;
  onChange: (next: DateRangeFilter) => void;
  align?: 'left' | 'right';
}

export function PeriodFilterBar({ value, onChange, align = 'right' }: PeriodFilterBarProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const todayIso = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const currentLabel =
    value.preset === 'custom' && value.customStart && value.customEnd
      ? `${value.customStart.split('-').reverse().join('/')} - ${value.customEnd
          .split('-')
          .reverse()
          .join('/')}`
      : PRESETS.find((p) => p.id === value.preset)?.label || 'Período';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer',
          open
            ? 'bg-zinc-900 border-amber-500/60 text-white'
            : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700 text-zinc-200'
        )}
      >
        <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span className="truncate max-w-[180px]">{currentLabel}</span>
        <ChevronDown
          className={cn('w-3.5 h-3.5 text-zinc-400 transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div
          className={cn(
            'absolute mt-1.5 w-64 max-w-[calc(100vw-2rem)] bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl z-50 overflow-hidden p-1.5 space-y-1',
            align === 'left' ? 'left-0' : 'right-0'
          )}
        >
          {PRESETS.map((opt) => {
            const active = value.preset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange({
                    preset: opt.id,
                    customStart: value.customStart || todayIso,
                    customEnd: value.customEnd || todayIso,
                  });
                  if (opt.id !== 'custom') {
                    setOpen(false);
                  }
                }}
                className={cn(
                  'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition cursor-pointer',
                  active
                    ? 'bg-amber-500/15 text-amber-300 font-semibold'
                    : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                )}
              >
                <span>{opt.label}</span>
                {active && <Check className="w-3.5 h-3.5 text-amber-400" />}
              </button>
            );
          })}

          {value.preset === 'custom' && (
            <div className="pt-2 mt-1 border-t border-zinc-800/80 px-2 pb-1.5 space-y-2">
              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold block">
                  Data Inicial
                </label>
                <input
                  type="date"
                  value={value.customStart || todayIso}
                  onChange={(e) =>
                    onChange({ ...value, preset: 'custom', customStart: e.target.value })
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1 text-[11px] font-mono text-zinc-200 focus:outline-none focus:border-amber-500/60"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold block">
                  Data Final
                </label>
                <input
                  type="date"
                  value={value.customEnd || todayIso}
                  onChange={(e) =>
                    onChange({ ...value, preset: 'custom', customEnd: e.target.value })
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1 text-[11px] font-mono text-zinc-200 focus:outline-none focus:border-amber-500/60"
                />
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[11px] font-bold cursor-pointer"
              >
                Aplicar Período
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
