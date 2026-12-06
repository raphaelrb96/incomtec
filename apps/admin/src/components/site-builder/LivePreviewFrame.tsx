'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, RefreshCw, ZoomIn, ZoomOut } from 'lucide-react';

export type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

interface LivePreviewFrameProps {
  device: PreviewDevice;
  refreshSignal?: number;
}

const DEFAULT_CONTENT_ZOOM = 0.8;

const TARGET_DIMENSIONS: Record<PreviewDevice, { width: number; label: string }> = {
  desktop: { width: 1440, label: '1440px' },
  tablet: { width: 768, label: '768px' },
  mobile: { width: 390, label: '390px' },
};

export function LivePreviewFrame({ device, refreshSignal = 0 }: LivePreviewFrameProps) {
  const [manualRefresh, setManualRefresh] = useState(0);
  const [contentZoom, setContentZoom] = useState(DEFAULT_CONTENT_ZOOM);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setContainerSize({
        width: Math.floor(rect.width),
        height: Math.floor(rect.height),
      });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Reseta o zoom do conteúdo ao trocar de dispositivo
  useEffect(() => {
    setContentZoom(DEFAULT_CONTENT_ZOOM);
  }, [device]);

  const target = TARGET_DIMENSIONS[device];
  const measuredWidth = containerSize.width > 0 ? containerSize.width : 360;
  const measuredHeight = containerSize.height > 0 ? containerSize.height : 620;
  const availableWidth = Math.max(240, measuredWidth - 24);
  const availableHeight = Math.max(400, measuredHeight - 24);

  // Moldura do dispositivo contida estritamente dentro da largura disponível do painel
  const frameWidth =
    device === 'desktop' ? availableWidth : Math.min(target.width, availableWidth);
  const baseScale = frameWidth / target.width;

  // Zoom no estilo navegador (Ctrl+ / Ctrl-): altera a escala do conteúdo sem deixar margens brancas
  const totalScale = Math.max(0.2, baseScale * contentZoom);
  const iframeWidth = Math.round(frameWidth / totalScale);
  const iframeHeight = Math.round(availableHeight / totalScale);

  const clientBaseUrl =
    process.env.NEXT_PUBLIC_CLIENT_URL || 'http://localhost:3000';
  const previewUrl = `${clientBaseUrl.replace(/\/$/, '')}/?preview=draft`;
  const frameKey = `${refreshSignal}-${manualRefresh}`;

  return (
    <div className="flex flex-col h-full min-w-0 w-full max-w-full overflow-hidden bg-zinc-950 border-t lg:border-t-0 lg:border-l border-zinc-800">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-800 bg-zinc-900/60 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span className="text-xs font-medium text-zinc-300 truncate">
            Preview ({target.label})
          </span>
          <button
            type="button"
            onClick={() => setContentZoom(DEFAULT_CONTENT_ZOOM)}
            title="Resetar zoom do conteúdo para 80%"
            className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-amber-400 shrink-0 transition-colors"
          >
            {Math.round(contentZoom * 100)}%
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setContentZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
            title="Diminuir zoom do conteúdo"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setContentZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
            title="Aumentar zoom do conteúdo"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setManualRefresh((v) => v + 1)}
            title="Recarregar preview"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Abrir preview em nova aba"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-400 hover:bg-zinc-800 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <div
        ref={containerRef}
        className="flex-1 min-w-0 w-full overflow-hidden bg-zinc-900/50 p-3 flex justify-center items-start"
      >
        <div
          style={{
            width: device === 'desktop' ? '100%' : `${frameWidth}px`,
            maxWidth: '100%',
            height: `${availableHeight}px`,
          }}
          className="relative bg-zinc-950 rounded-xl overflow-hidden shadow-2xl border border-zinc-800 shrink-0"
        >
          {containerSize.width > 0 && (
            <iframe
              key={frameKey}
              src={previewUrl}
              title="Live Preview INCOMTEC"
              style={{
                width: `${iframeWidth}px`,
                height: `${iframeHeight}px`,
                transform: `scale(${totalScale})`,
                transformOrigin: 'top left',
              }}
              className="absolute top-0 left-0 border-0 bg-zinc-950 block"
            />
          )}
        </div>
      </div>
    </div>
  );
}
