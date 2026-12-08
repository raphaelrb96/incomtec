'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ExternalLink,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface ImageFullscreenModalProps {
  open: boolean;
  src: string;
  alt?: string;
  subtitle?: string;
  onClose: () => void;
}

export function ImageFullscreenModal({
  open,
  src,
  alt = 'Visualização de imagem',
  subtitle,
  onClose,
}: ImageFullscreenModalProps) {
  const [zoom, setZoom] = useState(1);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setZoom(1);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
      } else if (e.key === '-') {
        setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
      } else if (e.key === '0') {
        setZoom(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!mounted || !open || !src) return null;

  const isDataUrl = src.startsWith('data:');

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col select-none animate-in fade-in duration-150"
    >
      {/* Barra Superior Flutuante */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 bg-zinc-950/75 border-b border-white/10 backdrop-blur-md shrink-0"
      >
        <div className="min-w-0">
          <p className="text-sm font-bold text-white truncate">{alt}</p>
          {subtitle && (
            <p className="text-[11px] font-mono text-zinc-400 truncate">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            title="Diminuir zoom (-)"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Resetar zoom (0)"
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-mono font-semibold min-w-[54px] text-center transition-colors cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            title="Aumentar zoom (+)"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              title="Ajustar à tela"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}

          {!isDataUrl && (
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              title="Abrir imagem em nova aba"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            title="Fechar (ESC)"
            aria-label="Fechar visualização"
            className="ml-1 p-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Palco Central Imersivo */}
      <div className="flex-1 min-h-0 w-full overflow-auto flex items-center justify-center p-4 sm:p-8">
        <img
          src={src}
          alt={alt}
          onClick={(e) => {
            e.stopPropagation();
            setZoom((z) => (z === 1 ? 1.5 : 1));
          }}
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
          }}
          className="max-w-full max-h-full object-contain rounded-lg shadow-2xl shadow-black/80 transition-transform duration-200 cursor-zoom-in"
        />
      </div>
    </div>,
    document.body
  );
}
