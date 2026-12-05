'use client';

import React from 'react';
import { cn } from '@/lib/utils';

const INCOMTEC_SWATCHES = [
  { hex: '#f59e0b', label: 'Dourado Principal' },
  { hex: '#d97706', label: 'Dourado Hover' },
  { hex: '#09090b', label: 'Fundo Grafite' },
  { hex: '#f8fafc', label: 'Fundo Claro' },
];

interface ColorPickerFieldProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

export function ColorPickerField({ label, value, onChange }: ColorPickerFieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-semibold text-zinc-300">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 p-0.5 cursor-pointer shrink-0"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500"
        />
        <div className="flex items-center gap-1">
          {INCOMTEC_SWATCHES.map((sw) => (
            <button
              key={sw.hex}
              type="button"
              title={sw.label}
              onClick={() => onChange(sw.hex)}
              className={cn(
                'w-5 h-5 rounded-full border border-zinc-700 cursor-pointer transition',
                value.toLowerCase() === sw.hex.toLowerCase() &&
                  'ring-2 ring-amber-400 ring-offset-1 ring-offset-zinc-950'
              )}
              style={{ backgroundColor: sw.hex }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
