'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface SpacingSelectFieldProps<T extends string | number> {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}

export function SpacingSelectField<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: SpacingSelectFieldProps<T>) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-semibold text-zinc-300">{label}</label>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onChange(opt.value)}
              className={cn(
                'px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer',
                active
                  ? 'bg-amber-500 border-amber-500 text-zinc-950 font-bold'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
