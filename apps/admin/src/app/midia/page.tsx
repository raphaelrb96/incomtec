'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  Globe,
  HardDrive,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { AdminShell } from '@/components/AdminShell';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { SideDrawer } from '@/components/ui/SideDrawer';
import {
  MEDIA_TYPE_BADGE_STYLES,
  MediaAssetCard,
} from '@/components/media/MediaAssetCard';
import { MediaStudioPanel, StudioMode } from '@/components/media/MediaStudioPanel';
import { ImageFullscreenModal } from '@/components/media/ImageFullscreenModal';
import {
  calculateStorageMetrics,
  deleteMediaAsset,
  renameMediaAsset,
  subscribeMediaAssets,
  updateMediaVisibility,
} from '@/lib/firestore/mediaService';
import {
  formatBytes,
  MEDIA_TYPE_LABELS,
  MediaAsset,
  MediaType,
  MediaVisibility,
} from '@/types/media';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

const STORAGE_QUOTA_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB referência

const TYPE_COLORS: Record<MediaType, string> = {
  image: 'bg-[#9b111e]',
  video: 'bg-violet-500',
  pdf: 'bg-rose-500',
  spreadsheet: 'bg-emerald-500',
  document: 'bg-sky-500',
  other: 'bg-zinc-500',
};

export default function BibliotecaMidiaPage() {
  const { profile } = useAuth();
  const isSuperAdmin = profile?.role === 'super_admin';

  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | MediaType>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | MediaVisibility>('all');
  const [folderFilter, setFolderFilter] = useState('all');

  // Gaveta Lateral de Criação (Upload Manual + Estúdio IA)
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioMode, setStudioMode] = useState<StudioMode>('upload');

  // Rename inline na visualização de lista
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [fullscreenAsset, setFullscreenAsset] = useState<MediaAsset | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeMediaAssets(
      isSuperAdmin,
      (items) => {
        setAssets(items);
        setLoading(false);
      },
      () => {
        toast.error('Erro ao carregar Biblioteca de Mídia.');
        setLoading(false);
      }
    );
    return () => unsub();
  }, [isSuperAdmin]);

  const metrics = useMemo(() => calculateStorageMetrics(assets), [assets]);
  const quotaPct = Math.min(100, (metrics.totalBytes / STORAGE_QUOTA_BYTES) * 100);

  const folders = useMemo(
    () => Array.from(new Set(assets.map((a) => a.folder).filter(Boolean))).sort(),
    [assets]
  );

  const filteredAssets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return assets.filter((a) => {
      if (typeFilter !== 'all' && a.mediaType !== typeFilter) return false;
      if (visibilityFilter !== 'all' && a.visibility !== visibilityFilter) return false;
      if (folderFilter !== 'all' && a.folder !== folderFilter) return false;
      if (q) {
        const hay = `${a.name} ${a.originalFileName} ${a.folder} ${a.uploadedByEmail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assets, typeFilter, visibilityFilter, folderFilter, searchTerm]);

  const openStudio = (mode: StudioMode) => {
    setStudioMode(mode);
    setStudioOpen(true);
  };

  const handleDelete = async (asset: MediaAsset) => {
    try {
      await deleteMediaAsset(asset);
      toast.success(`Mídia "${asset.name}" removida.`);
    } catch {
      toast.error('Erro ao excluir mídia.');
    }
  };

  const handleListRename = async (id: string) => {
    if (!draftName.trim()) {
      setRenamingId(null);
      return;
    }
    try {
      await renameMediaAsset(id, draftName);
      toast.success('Mídia renomeada.');
      setRenamingId(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao renomear.');
    }
  };

  return (
    <AdminShell
      title="Biblioteca de Mídia"
      subtitle="Gerencie imagens, vídeos, PDFs, planilhas e documentos com cálculo de armazenamento"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openStudio('ai')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600/10 hover:bg-red-600/20 border border-red-600/30 text-red-300 text-xs font-bold transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Gerar com IA
          </button>
          <button
            type="button"
            onClick={() => openStudio('upload')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Adicionar Nova Mídia
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Métricas & Cálculo de Armazenamento */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-600/10 border border-red-600/30 flex items-center justify-center">
                  <HardDrive className="w-4 h-4 text-red-400" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Armazenamento Utilizado
                  </p>
                  <p className="text-lg font-bold text-white">
                    {formatBytes(metrics.totalBytes)}{' '}
                    <span className="text-xs font-normal text-zinc-500">
                      de 5 GB ({quotaPct.toFixed(2)}%)
                    </span>
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300">
                {metrics.totalCount} arquivo(s)
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-zinc-900 overflow-hidden flex">
              {metrics.totalBytes > 0 &&
                (Object.keys(metrics.byType) as MediaType[]).map((t) => {
                  const pct = (metrics.byType[t].bytes / metrics.totalBytes) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={t}
                      style={{ width: `${pct}%` }}
                      title={`${MEDIA_TYPE_LABELS[t]}: ${formatBytes(metrics.byType[t].bytes)}`}
                      className={cn('h-full transition-all', TYPE_COLORS[t])}
                    />
                  );
                })}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {(Object.keys(metrics.byType) as MediaType[]).map((t) => {
                const info = metrics.byType[t];
                return (
                  <div
                    key={t}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900/80 border border-zinc-800 text-[11px] text-zinc-300"
                  >
                    <span className={cn('w-2 h-2 rounded-full', TYPE_COLORS[t])} />
                    <span>{MEDIA_TYPE_LABELS[t]}:</span>
                    <strong className="text-white">{info.count}</strong>
                    <span className="text-zinc-500 font-mono">
                      ({formatBytes(info.bytes)})
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex flex-col justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Controle de Acesso
              </p>
              <p className="text-xs text-zinc-500 mt-0.5">
                Mídias públicas são usadas por toda a equipe
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                  <Globe className="w-3.5 h-3.5" />
                  Públicas (Equipe)
                </span>
                <span className="text-xs font-mono text-zinc-200">
                  {metrics.publicCount} ({formatBytes(metrics.publicBytes)})
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-rose-500/5 border border-rose-500/20">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-300">
                  <Lock className="w-3.5 h-3.5" />
                  Privadas (Super Admin)
                </span>
                <span className="text-xs font-mono text-zinc-200">
                  {isSuperAdmin
                    ? `${metrics.privateCount} (${formatBytes(metrics.privateBytes)})`
                    : 'Restrito'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Barra de Filtros Universais */}
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nome, arquivo original ou pasta..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="w-44">
            <FilterSelect
              value={typeFilter}
              onChange={(v) => setTypeFilter(v as 'all' | MediaType)}
              allLabel="Todos os Tipos"
              options={(Object.keys(MEDIA_TYPE_LABELS) as MediaType[]).map((t) => ({
                value: t,
                label: MEDIA_TYPE_LABELS[t],
                count: metrics.byType[t].count,
              }))}
            />
          </div>

          {isSuperAdmin && (
            <div className="w-48">
              <FilterSelect
                value={visibilityFilter}
                onChange={(v) => setVisibilityFilter(v as 'all' | MediaVisibility)}
                allLabel="Todas Visibilidades"
                options={[
                  { value: 'public', label: 'Pública (Equipe)', dotColor: '#10b981' },
                  { value: 'private', label: 'Privada (Super Admin)', dotColor: '#f43f5e' },
                ]}
              />
            </div>
          )}

          <div className="w-44">
            <FilterSelect
              value={folderFilter}
              onChange={setFolderFilter}
              allLabel="Todas as Pastas"
              options={folders.map((f) => ({ value: f, label: `/${f}` }))}
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-900 border border-zinc-800 ml-auto">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Visualização em Grade"
              className={cn(
                'p-1.5 rounded-lg transition-colors cursor-pointer',
                viewMode === 'grid'
                  ? 'bg-[#9b111e] text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Visualização em Lista"
              className={cn(
                'p-1.5 rounded-lg transition-colors cursor-pointer',
                viewMode === 'list'
                  ? 'bg-[#9b111e] text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              )}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Listagem Completa */}
        {loading ? (
          <div className="flex items-center justify-center h-64 text-zinc-400 gap-2 text-xs">
            <Loader2 className="w-5 h-5 animate-spin text-red-400" />
            Carregando Biblioteca de Mídia...
          </div>
        ) : filteredAssets.length === 0 ? (
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-12 text-center space-y-3">
            <FolderOpen className="w-10 h-10 text-zinc-700 mx-auto" />
            <p className="text-sm font-medium text-zinc-300">
              Nenhuma mídia encontrada
            </p>
            <p className="text-xs text-zinc-500">
              Envie imagens, vídeos, PDFs, planilhas ou gere novas mídias com IA.
            </p>
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => openStudio('upload')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Enviar Primeira Mídia
              </button>
              <button
                type="button"
                onClick={() => openStudio('ai')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600/10 hover:bg-red-600/20 border border-red-600/30 text-red-300 text-xs font-bold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Gerar com IA
              </button>
            </div>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {filteredAssets.map((asset) => (
              <MediaAssetCard
                key={asset.id}
                asset={asset}
                mode="library"
                isSuperAdmin={isSuperAdmin}
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : (
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900/70 border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Arquivo</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Tamanho</th>
                    <th className="px-4 py-3">Visibilidade</th>
                    <th className="px-4 py-3">Pasta</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900">
                  {filteredAssets.map((asset) => (
                    <tr key={asset.id} className="hover:bg-zinc-900/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center overflow-hidden shrink-0">
                            {asset.mediaType === 'image' ? (
                              <img
                                src={asset.url}
                                alt={asset.name}
                                className="w-full h-full object-cover"
                              />
                            ) : asset.mediaType === 'video' ? (
                              <Film className="w-4 h-4 text-violet-400" />
                            ) : asset.mediaType === 'spreadsheet' ? (
                              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                            ) : asset.mediaType === 'pdf' ? (
                              <FileText className="w-4 h-4 text-rose-400" />
                            ) : (
                              <ImageIcon className="w-4 h-4 text-zinc-500" />
                            )}
                          </div>
                          <div className="min-w-0">
                            {renamingId === asset.id ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  autoFocus
                                  value={draftName}
                                  onChange={(e) => setDraftName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleListRename(asset.id);
                                    if (e.key === 'Escape') setRenamingId(null);
                                  }}
                                  className="px-2 py-1 rounded bg-zinc-900 border border-red-600 text-xs text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleListRename(asset.id)}
                                  className="px-2 py-1 rounded bg-[#9b111e] text-white font-semibold"
                                >
                                  OK
                                </button>
                              </div>
                            ) : (
                              <>
                                <p className="font-semibold text-zinc-100 truncate max-w-[260px]">
                                  {asset.name}
                                </p>
                                <p className="text-[11px] text-zinc-500 truncate max-w-[260px]">
                                  {asset.originalFileName}
                                </p>
                              </>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded border text-[10px] font-medium',
                            MEDIA_TYPE_BADGE_STYLES[asset.mediaType]
                          )}
                        >
                          {MEDIA_TYPE_LABELS[asset.mediaType]}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-300">
                        {formatBytes(asset.sizeBytes)}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={!isSuperAdmin}
                          onClick={() =>
                            updateMediaVisibility(
                              asset.id,
                              asset.visibility === 'private' ? 'public' : 'private'
                            )
                          }
                          className={cn(
                            'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border',
                            asset.visibility === 'private'
                              ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                              : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                          )}
                        >
                          {asset.visibility === 'private' ? (
                            <>
                              <Lock className="w-2.5 h-2.5" /> Privada
                            </>
                          ) : (
                            <>
                              <Globe className="w-2.5 h-2.5" /> Pública
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-400">
                        /{asset.folder}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setDraftName(asset.name);
                              setRenamingId(asset.id);
                            }}
                            title="Renomear"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-900"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(asset.url);
                              toast.success('URL copiada!');
                            }}
                            title="Copiar URL"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <a
                            href={asset.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Abrir"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          {asset.mediaType === 'image' && (
                            <button
                              type="button"
                              onClick={() => setFullscreenAsset(asset)}
                              title="Visualizar em tela cheia"
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-900 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(asset)}
                            title="Excluir"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Gaveta Lateral Grande com Upload Manual + Estúdio IA (Imagem & Vídeo) */}
      <SideDrawer
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        title="Adicionar Mídia à Biblioteca"
        subtitle="Envie arquivos locais ou gere imagens e vídeos com Inteligência Artificial"
        icon={<FolderOpen className="w-4 h-4 text-red-400" />}
        maxWidthClass="max-w-4xl"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStudioOpen(false)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-xs font-semibold text-zinc-200 cursor-pointer"
            >
              Fechar Gaveta
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-2xl bg-zinc-900/70 border border-zinc-800">
            <button
              type="button"
              onClick={() => setStudioMode('upload')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer border',
                studioMode === 'upload'
                  ? 'bg-[#9b111e] text-white border-red-400'
                  : 'bg-zinc-950 text-zinc-200 border-zinc-800 hover:border-red-600/40'
              )}
            >
              <Upload className="w-3.5 h-3.5" />
              Enviar Arquivo(s)
            </button>

            <button
              type="button"
              onClick={() => setStudioMode('ai')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border',
                studioMode === 'ai'
                  ? 'bg-[#9b111e] hover:bg-[#7d0d18] text-white border-[#7d0d18] shadow-md shadow-[#9b111e]/25'
                  : 'bg-red-600/10 text-zinc-900 dark:text-red-300 border-red-600/30 hover:bg-red-600/20'
              )}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Gerar Imagem / Vídeo com IA
            </button>
          </div>

          <MediaStudioPanel
            mode={studioMode}
            allowFolderEdit
            allowMultipleUpload
            libraryAssets={assets}
            submitAiLabel="Salvar na Biblioteca"
            onSuccess={() => setStudioOpen(false)}
          />
        </div>
      </SideDrawer>

      <ImageFullscreenModal
        open={Boolean(fullscreenAsset)}
        src={fullscreenAsset?.url || ''}
        alt={fullscreenAsset?.name}
        subtitle={
          fullscreenAsset
            ? `/${fullscreenAsset.folder} • ${formatBytes(fullscreenAsset.sizeBytes)}`
            : undefined
        }
        onClose={() => setFullscreenAsset(null)}
      />
    </AdminShell>
  );
}
