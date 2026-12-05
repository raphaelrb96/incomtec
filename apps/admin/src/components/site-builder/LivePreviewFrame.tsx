'use client';

import React, { useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';

export type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

interface LivePreviewFrameProps {
  device: PreviewDevice;
  refreshSignal?: number;
}

const DEVICE_WIDTHS: Record<PreviewDevice, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
};

export function LivePreviewFrame({ device, refreshSignal = 0 }: LivePreviewFrameProps) {
  const [manualRefresh, setManualRefresh] = useState(0);

  const clientBaseUrl =
    process.env.NEXT_PUBLIC_CLIENT_URL || 'http://localhost:3001';
  const previewUrl = `${clientBaseUrl.replace(/\/$/, '')}/?preview=draft`;
  const frameKey = `${refreshSignal}-${manualRefresh}`;

  return (
    <div className="flex flex-col h-full bg-zinc-950 border-l border-zinc-800">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-800 bg-zinc-900/60">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span className="text-xs font-medium text-zinc-300 truncate">
            Preview ao Vivo (Rascunho)
          </span>
          <span className="hidden xl:inline-block text-[11px] text-zinc-500 font-mono truncate">
            {previewUrl}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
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

      <div className="flex-1 overflow-auto bg-zinc-900/50 p-3 flex justify-center items-start">
        <div
          style={{ width: DEVICE_WIDTHS[device] }}
          className={`h-full min-h-[600px] bg-white rounded-xl overflow-hidden shadow-2xl border border-zinc-800 transition-all duration-300 ${
            device === 'desktop' ? 'w-full' : 'shrink-0'
          }`}
        >
          <iframe
            key={frameKey}
            src={previewUrl}
            title="Live Preview INCOMTEC"
            className="w-full h-full border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );
}
