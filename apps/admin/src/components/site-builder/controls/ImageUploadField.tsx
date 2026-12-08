'use client';

import React, { useState } from 'react';
import {
  Eye,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { MediaLibraryModal } from '@/components/media/MediaLibraryModal';
import { ImageFullscreenModal } from '@/components/media/ImageFullscreenModal';
import type { MediaAiContext } from '@/components/media/MediaStudioPanel';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  onSelectSource?: (source: 'storage' | 'external' | 'none') => void;
  folder?: string;
  aiContext?: MediaAiContext;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  onSelectSource,
  folder = 'site-builder',
  aiContext,
}: ImageUploadFieldProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-[11px] font-semibold text-zinc-300">
          {label}
        </label>
        <button
          type="button"
          onClick={() => setShowUrlInput((v) => !v)}
          className="inline-flex items-center gap-1 text-[10px] font-medium text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
        >
          <Link2 className="w-3 h-3" />
          {showUrlInput ? 'Ocultar URL manual' : 'Inserir URL manual'}
        </button>
      </div>

      {value ? (
        <div className="group flex items-center gap-3 p-2.5 rounded-2xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 transition-colors">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            title="Visualizar em tela cheia"
            className="relative w-16 h-16 rounded-xl bg-zinc-950 border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center group/thumb cursor-pointer"
          >
            <img src={value} alt={label} className="w-full h-full object-cover" />
            <span className="absolute inset-0 bg-black/50 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center text-white">
              <Eye className="w-4 h-4" />
            </span>
          </button>

          <div className="flex-1 min-w-0 space-y-1">
            <p className="text-xs font-semibold text-zinc-100">Imagem vinculada</p>
            <p className="text-[11px] font-mono text-zinc-500 truncate" title={value}>
              {value}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                title="Visualizar em tela cheia"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-red-600/40 text-[11px] font-semibold text-zinc-200 transition-colors cursor-pointer"
              >
                <Eye className="w-3 h-3 text-red-400" />
                Visualizar
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600/10 hover:bg-red-600/20 border border-red-600/30 text-[11px] font-semibold text-red-300 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3 h-3" />
                Trocar na Biblioteca
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  onSelectSource?.('none');
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-950 hover:bg-rose-500/10 border border-zinc-800 hover:border-rose-500/30 text-[11px] text-zinc-400 hover:text-rose-300 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Remover
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border-2 border-dashed border-zinc-800 hover:border-red-600/50 bg-zinc-900/40 hover:bg-zinc-900/80 transition-all text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-zinc-950 border border-zinc-800 group-hover:border-red-600/40 flex items-center justify-center shrink-0 transition-colors">
              <ImageIcon className="w-5 h-5 text-zinc-500 group-hover:text-red-400 transition-colors" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-200 group-hover:text-white truncate">
                Selecionar ou Enviar Imagem
              </p>
              <p className="text-[11px] text-zinc-500 truncate">
                Abrir Biblioteca de Mídia, fazer upload ou gerar com IA
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600/10 border border-red-600/30 text-[11px] font-bold text-red-300 shrink-0 group-hover:bg-[#7d0d18] group-hover:text-white transition-colors">
            <Sparkles className="w-3 h-3" />
            Biblioteca
          </span>
        </button>
      )}

      {showUrlInput && (
        <input
          type="url"
          value={value}
          onChange={(e) => {
            const next = e.target.value;
            onChange(next);
            if (!next.trim()) {
              onSelectSource?.('none');
            } else if (next.includes('firebasestorage.googleapis.com')) {
              onSelectSource?.('storage');
            } else {
              onSelectSource?.('external');
            }
          }}
          placeholder="https://... cole uma URL direta de imagem"
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600"
        />
      )}

      <MediaLibraryModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSelect={(asset) => {
          onChange(asset.url);
          onSelectSource?.('storage');
        }}
        acceptedTypes={['image']}
        defaultFolder={folder}
        title={`Biblioteca de Mídia — ${label}`}
        aiContext={aiContext}
      />

      <ImageFullscreenModal
        open={previewOpen}
        src={value}
        alt={label}
        subtitle={value}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}
