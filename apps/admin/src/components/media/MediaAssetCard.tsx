'use client';

import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  File,
  FileSpreadsheet,
  FileText,
  Film,
  Globe,
  Lock,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  formatBytes,
  MEDIA_TYPE_LABELS,
  MediaAsset,
  MediaType,
} from '@/types/media';
import {
  renameMediaAsset,
  updateMediaVisibility,
} from '@/lib/firestore/mediaService';
import { ImageFullscreenModal } from '@/components/media/ImageFullscreenModal';
import { cn } from '@/lib/utils';

interface MediaAssetCardProps {
  asset: MediaAsset;
  mode?: 'library' | 'picker';
  selected?: boolean;
  isSuperAdmin?: boolean;
  onSelect?: (asset: MediaAsset) => void;
  onDelete?: (asset: MediaAsset) => void;
}

function MediaVisualPreview({ asset }: { asset: MediaAsset }) {
  switch (asset.mediaType) {
    case 'image':
      return (
        <div className="relative w-full h-36 bg-zinc-900 overflow-hidden">
          <img
            src={asset.url}
            alt={asset.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-sm text-[10px] font-semibold text-red-300 border border-white/10">
            IMG
          </span>
        </div>
      );

    case 'video':
      return (
        <div className="relative w-full h-36 bg-zinc-900 overflow-hidden flex items-center justify-center">
          <video
            src={asset.url}
            muted
            playsInline
            preload="metadata"
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <div className="w-10 h-10 rounded-full bg-violet-500/20 border border-violet-400/50 backdrop-blur-sm flex items-center justify-center">
              <Film className="w-5 h-5 text-violet-300" />
            </div>
          </div>
          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-violet-950/90 text-[10px] font-semibold text-violet-300 border border-violet-500/30">
            VÍDEO
          </span>
        </div>
      );

    case 'pdf':
      return (
        <div className="relative w-full h-36 bg-gradient-to-br from-rose-950/50 via-zinc-900 to-zinc-950 flex flex-col items-center justify-center gap-2 border-b border-zinc-800/80">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
            <FileText className="w-6 h-6 text-rose-400" />
          </div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-rose-300">
            Documento PDF
          </span>
        </div>
      );

    case 'spreadsheet':
      return (
        <div className="relative w-full h-36 bg-gradient-to-br from-emerald-950/50 via-zinc-900 to-zinc-950 flex flex-col items-center justify-center gap-2 border-b border-zinc-800/80">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
          </div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">
            Planilha
          </span>
        </div>
      );

    case 'document':
      return (
        <div className="relative w-full h-36 bg-gradient-to-br from-sky-950/50 via-zinc-900 to-zinc-950 flex flex-col items-center justify-center gap-2 border-b border-zinc-800/80">
          <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
            <FileText className="w-6 h-6 text-sky-400" />
          </div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
            Documento
          </span>
        </div>
      );

    default:
      return (
        <div className="relative w-full h-36 bg-zinc-900/90 flex flex-col items-center justify-center gap-2 border-b border-zinc-800/80">
          <div className="w-12 h-12 rounded-2xl bg-zinc-800 border border-zinc-700 flex items-center justify-center">
            <File className="w-6 h-6 text-zinc-400" />
          </div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
            Arquivo
          </span>
        </div>
      );
  }
}

export const MEDIA_TYPE_BADGE_STYLES: Record<MediaType, string> = {
  image: 'bg-red-600/10 text-red-300 border-red-600/30',
  video: 'bg-violet-500/10 text-violet-300 border-violet-500/30',
  pdf: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
  spreadsheet: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  document: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
  other: 'bg-zinc-800 text-zinc-300 border-zinc-700',
};

export function MediaAssetCard({
  asset,
  mode = 'library',
  selected = false,
  isSuperAdmin = false,
  onSelect,
  onDelete,
}: MediaAssetCardProps) {
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(asset.name);
  const [savingRename, setSavingRename] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const handleRenameSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!draftName.trim() || draftName.trim() === asset.name) {
      setRenaming(false);
      setDraftName(asset.name);
      return;
    }
    try {
      setSavingRename(true);
      await renameMediaAsset(asset.id, draftName);
      toast.success('Mídia renomeada.');
      setRenaming(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao renomear mídia.');
    } finally {
      setSavingRename(false);
    }
  };

  const handleCopyUrl = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(asset.url);
    toast.success('URL copiada para a área de transferência!');
  };

  const handleToggleVisibility = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isSuperAdmin) return;
    const next = asset.visibility === 'private' ? 'public' : 'private';
    try {
      await updateMediaVisibility(asset.id, next);
      toast.success(
        next === 'private'
          ? 'Mídia definida como Privada (apenas Super Admin).'
          : 'Mídia definida como Pública (toda a equipe).'
      );
    } catch {
      toast.error('Erro ao alterar visibilidade.');
    }
  };

  return (
    <div
      onClick={() => {
        if (!renaming && onSelect) onSelect(asset);
      }}
      className={cn(
        'group rounded-2xl border bg-zinc-950 overflow-hidden transition-all flex flex-col',
        onSelect && !renaming && 'cursor-pointer',
        selected
          ? 'border-red-600 ring-2 ring-red-600/25'
          : 'border-zinc-800 hover:border-zinc-700'
      )}
    >
      <div className="relative">
        <MediaVisualPreview asset={asset} />

        {asset.mediaType === 'image' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewOpen(true);
            }}
            title="Visualizar em tela cheia"
            aria-label="Visualizar imagem em tela cheia"
            className="absolute top-2 left-2 p-1.5 rounded-lg bg-black/70 hover:bg-[#9b111e] text-white backdrop-blur-md border border-white/15 transition-colors cursor-pointer opacity-90 group-hover:opacity-100"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Badge de Visibilidade */}
        <button
          type="button"
          onClick={handleToggleVisibility}
          title={
            isSuperAdmin
              ? 'Clique para alternar visibilidade (Pública / Privada)'
              : asset.visibility === 'private'
                ? 'Privada (Super Admin)'
                : 'Pública (Equipe)'
          }
          className={cn(
            'absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold backdrop-blur-md border',
            asset.visibility === 'private'
              ? 'bg-rose-950/85 text-rose-300 border-rose-500/40'
              : 'bg-zinc-950/80 text-zinc-200 border-zinc-700/80',
            isSuperAdmin && 'hover:scale-105 transition-transform cursor-pointer'
          )}
        >
          {asset.visibility === 'private' ? (
            <>
              <Lock className="w-2.5 h-2.5" />
              Privada
            </>
          ) : (
            <>
              <Globe className="w-2.5 h-2.5 text-emerald-400" />
              Pública
            </>
          )}
        </button>

        {/* Badge de Tamanho */}
        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-sm text-[10px] font-mono text-zinc-200 border border-white/10">
          {formatBytes(asset.sizeBytes)}
        </span>
      </div>

      <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
        {renaming ? (
          <form
            onSubmit={handleRenameSubmit}
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1"
          >
            <input
              type="text"
              autoFocus
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              disabled={savingRename}
              className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-zinc-900 border border-red-600 text-xs text-zinc-100 focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingRename}
              className="p-1 rounded-lg bg-[#9b111e] text-white hover:bg-[#7d0d18]"
              title="Salvar nome"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRenaming(false);
                setDraftName(asset.name);
              }}
              className="p-1 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
              title="Cancelar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <div>
            <p className="text-xs font-semibold text-zinc-100 truncate" title={asset.name}>
              {asset.name}
            </p>
            <div className="flex items-center justify-between gap-2 mt-1">
              <span
                className={cn(
                  'text-[10px] font-medium px-1.5 py-0.5 rounded border',
                  MEDIA_TYPE_BADGE_STYLES[asset.mediaType]
                )}
              >
                {MEDIA_TYPE_LABELS[asset.mediaType]}
              </span>
              <span className="text-[10px] text-zinc-500 truncate font-mono">
                /{asset.folder}
              </span>
            </div>
          </div>
        )}

        <div
          className="flex items-center justify-between pt-2 border-t border-zinc-900 gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setDraftName(asset.name);
                setRenaming(true);
              }}
              title="Renomear mídia"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-900 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleCopyUrl}
              title="Copiar URL"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <a
              href={asset.url}
              target="_blank"
              rel="noopener noreferrer"
              title="Abrir arquivo"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {asset.mediaType === 'image' && (
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                title="Visualizar em tela cheia"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-900 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {mode === 'picker' && onSelect ? (
            <button
              type="button"
              onClick={() => onSelect(asset)}
              className="px-2.5 py-1 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-[11px] font-bold transition-colors cursor-pointer"
            >
              Usar
            </button>
          ) : (
            onDelete && (
              <button
                type="button"
                onClick={() => onDelete(asset)}
                title="Excluir mídia"
                className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )
          )}
        </div>
      </div>

      {asset.mediaType === 'image' && (
        <ImageFullscreenModal
          open={previewOpen}
          src={asset.url}
          alt={asset.name}
          subtitle={`/${asset.folder} • ${formatBytes(asset.sizeBytes)}`}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}
