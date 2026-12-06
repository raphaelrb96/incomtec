'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { FolderOpen, Loader2, Plus, Search, Sparkles } from 'lucide-react';
import {
  MEDIA_TYPE_LABELS,
  MediaAsset,
  MediaType,
  MediaVisibility,
} from '@/types/media';
import { subscribeMediaAssets } from '@/lib/firestore/mediaService';
import { useAuth } from '@/contexts/AuthContext';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { MediaAssetCard } from './MediaAssetCard';
import { MediaAiContext, MediaStudioPanel, StudioMode } from './MediaStudioPanel';
import { cn } from '@/lib/utils';

interface MediaLibraryModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (asset: MediaAsset) => void;
  acceptedTypes?: MediaType[];
  defaultFolder?: string;
  title?: string;
  aiContext?: MediaAiContext;
}

type ActiveSubPanel = 'none' | StudioMode;

export function MediaLibraryModal({
  open,
  onClose,
  onSelect,
  acceptedTypes,
  defaultFolder = 'geral',
  title = 'Biblioteca de Mídia',
  aiContext,
}: MediaLibraryModalProps) {
  const { profile } = useAuth();
  const isSuperAdmin = profile?.role === 'super_admin';

  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | MediaType>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | MediaVisibility>('all');
  const [subPanel, setSubPanel] = useState<ActiveSubPanel>('none');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const unsub = subscribeMediaAssets(
      isSuperAdmin,
      (items) => {
        setAssets(items);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [open, isSuperAdmin]);

  const recentAssets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return assets
      .filter((a) => {
        if (acceptedTypes && acceptedTypes.length > 0 && !acceptedTypes.includes(a.mediaType)) {
          return false;
        }
        if (typeFilter !== 'all' && a.mediaType !== typeFilter) return false;
        if (visibilityFilter !== 'all' && a.visibility !== visibilityFilter) return false;
        if (q) {
          const hay = `${a.name} ${a.originalFileName} ${a.folder}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice(0, 18);
  }, [assets, acceptedTypes, typeFilter, visibilityFilter, searchTerm]);

  const availableTypeOptions = (
    acceptedTypes && acceptedTypes.length > 0
      ? acceptedTypes
      : (['image', 'video', 'pdf', 'spreadsheet', 'document', 'other'] as MediaType[])
  ).map((t) => ({ value: t, label: MEDIA_TYPE_LABELS[t] }));

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title={title}
      subtitle={
        aiContext?.entityName
          ? `Contexto ativo: ${aiContext.entityName} — escolha mídias existentes, envie arquivos ou gere imagens e vídeos com IA`
          : 'Escolha mídias existentes, envie novos arquivos ou gere imagens e vídeos com IA'
      }
      icon={<FolderOpen className="w-4 h-4 text-amber-400" />}
      maxWidthClass="max-w-4xl lg:max-w-5xl"
      footer={
        <div className="flex items-center justify-between gap-3 text-[11px] text-zinc-400">
          <span>
            Exibindo {recentAssets.length} mídia(s) recente(s) • Clique no lápis para renomear
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-200 font-semibold cursor-pointer"
          >
            Fechar
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Barra Superior de Ações Rápidas (Upload Manual vs Geração com IA) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-2xl bg-zinc-900/70 border border-zinc-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSubPanel((p) => (p === 'upload' ? 'none' : 'upload'))}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer border',
                subPanel === 'upload'
                  ? 'bg-amber-500 text-zinc-950 border-amber-400'
                  : 'bg-zinc-950 text-zinc-200 border-zinc-800 hover:border-amber-500/40'
              )}
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar Nova Mídia
            </button>

            <button
              type="button"
              onClick={() => setSubPanel((p) => (p === 'ai' ? 'none' : 'ai'))}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border',
                subPanel === 'ai'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-zinc-950 border-amber-400 shadow-lg shadow-amber-500/20'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
              )}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Gerar com IA
            </button>
          </div>

          <span className="text-[11px] text-zinc-500 font-mono">
            Pasta destino: /{defaultFolder}
          </span>
        </div>

        {/* Sub-container Upload / Estúdio IA */}
        {subPanel !== 'none' && (
          <MediaStudioPanel
            mode={subPanel}
            defaultFolder={defaultFolder}
            libraryAssets={assets}
            aiContext={aiContext}
            onCollapse={() => setSubPanel('none')}
            onSuccess={(uploaded) => {
              if (uploaded[0]) {
                setSubPanel('none');
                onSelect(uploaded[0]);
                onClose();
              }
            }}
          />
        )}

        {/* Filtros da Lista de Mídias Recentes */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar mídia recente..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <FilterSelect
            value={typeFilter}
            onChange={(v) => setTypeFilter(v as 'all' | MediaType)}
            allLabel="Todos os Tipos"
            options={availableTypeOptions}
          />

          {isSuperAdmin ? (
            <FilterSelect
              value={visibilityFilter}
              onChange={(v) => setVisibilityFilter(v as 'all' | MediaVisibility)}
              allLabel="Todas as Visibilidades"
              options={[
                { value: 'public', label: 'Pública (Equipe)', dotColor: '#10b981' },
                { value: 'private', label: 'Privada (Super Admin)', dotColor: '#f43f5e' },
              ]}
            />
          ) : (
            <div className="flex items-center px-3 py-2 rounded-xl bg-zinc-900/50 border border-zinc-800 text-[11px] text-zinc-400">
              Exibindo até 18 mídias públicas recentes
            </div>
          )}
        </div>

        {/* Grid de Mídias Recentes */}
        {loading ? (
          <div className="flex items-center justify-center h-48 text-zinc-400 gap-2 text-xs">
            <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
            Carregando mídias recentes...
          </div>
        ) : recentAssets.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-center text-zinc-500 gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/30">
            <FolderOpen className="w-8 h-8 text-zinc-700" />
            <p className="text-xs">Nenhuma mídia encontrada para os filtros atuais.</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSubPanel('upload')}
                className="text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                + Enviar arquivo
              </button>
              <button
                type="button"
                onClick={() => setSubPanel('ai')}
                className="text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                ✨ Gerar com IA
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {recentAssets.map((asset) => (
              <MediaAssetCard
                key={asset.id}
                asset={asset}
                mode="picker"
                isSuperAdmin={isSuperAdmin}
                onSelect={(picked) => {
                  onSelect(picked);
                  onClose();
                }}
              />
            ))}
          </div>
        )}
      </div>
    </SideDrawer>
  );
}
