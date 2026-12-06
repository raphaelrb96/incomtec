'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  maxWidthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function SideDrawer({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = 'max-w-lg',
  footer,
  children,
}: SideDrawerProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-[2px] flex justify-end">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        className={cn(
          'relative z-10 w-full h-full bg-zinc-950 border-l border-zinc-800/90 shadow-2xl flex flex-col overflow-hidden',
          maxWidthClass
        )}
      >
        {/* Header Fixo */}
        <header className="shrink-0 px-6 py-4 border-b border-zinc-800/80 flex items-start justify-between gap-3 bg-zinc-950">
          <div className="flex items-start gap-3 min-w-0">
            {icon && (
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white truncate">{title}</h3>
              {subtitle && (
                <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Conteúdo Scrollável */}
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {/* Footer Action Fixo */}
        {footer && (
          <footer className="shrink-0 px-6 py-4 border-t border-zinc-800/80 bg-zinc-950/95">
            {footer}
          </footer>
        )}
      </aside>
    </div>,
    document.body
  );
}
