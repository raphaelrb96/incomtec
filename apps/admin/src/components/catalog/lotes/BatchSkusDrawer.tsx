'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Package,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { ImageFullscreenModal } from '@/components/media/ImageFullscreenModal';
import type {
  BatchPipelineItem,
  FlattenedPlanBatch,
} from '@/lib/catalog/categoryPlansService';
import type { AiCategoryPlan } from '@/types/ai/categoryPlan';
import { cn, formatCurrency } from '@/lib/utils';

interface BatchSkusDrawerProps {
  open: boolean;
  onClose: () => void;
  plan: AiCategoryPlan | null;
  batchContext: FlattenedPlanBatch | null;
  skus: BatchPipelineItem[];
  onToggleAnalyzed: (item: BatchPipelineItem) => Promise<void>;
  onDeleteSku: (item: BatchPipelineItem) => Promise<void>;
  onRegenerateBatch?: (item: FlattenedPlanBatch) => void;
}

export function BatchSkusDrawer({
  open,
  onClose,
  plan,
  batchContext,
  skus,
  onToggleAnalyzed,
  onDeleteSku,
  onRegenerateBatch,
}: BatchSkusDrawerProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'analyzed'>('all');
  const [expandedSpecsId, setExpandedSpecsId] = useState<string | null>(null);
  const [busySkuId, setBusySkuId] = useState<string | null>(null);
  const [fullscreenImage, setFullscreenImage] = useState<{
    src: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  const pendingCount = useMemo(
    () => skus.filter((s) => !s.isAnalyzed).length,
    [skus]
  );
  const analyzedCount = useMemo(
    () => skus.filter((s) => Boolean(s.isAnalyzed)).length,
    [skus]
  );

  const filteredSkus = useMemo(() => {
    const list =
      filterMode === 'pending'
        ? skus.filter((s) => !s.isAnalyzed)
        : filterMode === 'analyzed'
          ? skus.filter((s) => Boolean(s.isAnalyzed))
          : skus;

    return [...list].sort((a, b) => {
      const aHasImg = Boolean(a.imageUrl && a.imageUrl.trim()) ? 1 : 0;
      const bHasImg = Boolean(b.imageUrl && b.imageUrl.trim()) ? 1 : 0;
      if (aHasImg !== bHasImg) return bHasImg - aHasImg;
      return (b.createdAtMs || 0) - (a.createdAtMs || 0);
    });
  }, [skus, filterMode]);

  const handleToggle = async (item: BatchPipelineItem) => {
    setBusySkuId(item.id);
    try {
      await onToggleAnalyzed(item);
    } finally {
      setBusySkuId(null);
    }
  };

  const handleDelete = async (item: BatchPipelineItem) => {
    setBusySkuId(item.id);
    try {
      await onDeleteSku(item);
    } finally {
      setBusySkuId(null);
    }
  };

  return (
    <>
      <SideDrawer
        open={open}
        onClose={onClose}
        title={batchContext?.batch.title || 'SKUs Gerados no Lote'}
        subtitle={
          batchContext
            ? `${batchContext.subcategoryName} › ${batchContext.subcollectionName}`
            : plan?.categoryName
        }
        icon={<Package className="h-4 w-4 text-[#9b111e]" />}
        maxWidthClass="max-w-2xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/catalogo/importacao"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-red-600/40 hover:text-white"
            >
              <span>Abrir Esteira de Importação</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <div className="flex items-center gap-2">
              {batchContext && onRegenerateBatch && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRegenerateBatch(batchContext);
                  }}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-bold text-white transition hover:border-red-600/40"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#9b111e]" />
                  <span>Gerar Mais SKUs</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-xl bg-[#9b111e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#7d0d18]"
              >
                Fechar
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Barra de Resumo + Switch Pendentes/Analisados */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
            <div className="text-xs text-zinc-300">
              <strong className="text-white">{skus.length}</strong>{' '}
              {skus.length === 1 ? 'SKU na esteira' : 'SKUs na esteira'}
              {batchContext && (
                <span className="ml-1.5 text-zinc-400">
                  (meta do lote: {batchContext.batch.targetCount})
                </span>
              )}
            </div>

            <div className="inline-flex items-center rounded-xl border border-zinc-800 bg-zinc-950 p-1 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={cn(
                  'cursor-pointer rounded-lg px-2.5 py-1 transition',
                  filterMode === 'all'
                    ? 'bg-[#9b111e] text-white'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                Todos ({skus.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('pending')}
                className={cn(
                  'cursor-pointer rounded-lg px-2.5 py-1 transition',
                  filterMode === 'pending'
                    ? 'bg-[#9b111e] text-white'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                Pendentes ({pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('analyzed')}
                className={cn(
                  'cursor-pointer rounded-lg px-2.5 py-1 transition',
                  filterMode === 'analyzed'
                    ? 'bg-[#9b111e] text-white'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                Analisados ({analyzedCount})
              </button>
            </div>
          </div>

          {/* Lista de SKUs */}
          {filteredSkus.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center text-xs text-zinc-400">
              <Package className="mx-auto mb-2 h-8 w-8 text-zinc-600" />
              <p className="font-semibold text-zinc-200">Nenhum SKU neste filtro</p>
              <p className="mt-1">
                {skus.length === 0
                  ? 'Clique em "Gerar SKUs" no card do lote para enviar novos itens para a esteira.'
                  : 'Alterne entre Todos, Pendentes ou Analisados acima.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredSkus.map((sku) => {
                const isBusy = busySkuId === sku.id;
                const specsEntries = Object.entries(sku.specs || {});
                const isSpecsOpen = expandedSpecsId === sku.id;

                return (
                  <div
                    key={sku.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 transition hover:border-zinc-700"
                  >
                    <div className="flex items-start gap-3">
                      {/* Miniatura clicável para fullscreen */}
                      <button
                        type="button"
                        disabled={!sku.imageUrl}
                        onClick={() =>
                          sku.imageUrl &&
                          setFullscreenImage({
                            src: sku.imageUrl,
                            title: sku.title,
                            subtitle: `${sku.manufacturer} · ${sku.mpn}`,
                          })
                        }
                        title={
                          sku.imageUrl
                            ? 'Ampliar imagem do produto'
                            : 'Sem imagem cadastrada'
                        }
                        className={cn(
                          'relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900',
                          sku.imageUrl && 'cursor-pointer hover:border-red-600/50'
                        )}
                      >
                        {sku.imageUrl ? (
                          <img
                            src={sku.imageUrl}
                            alt={sku.title}
                            className="h-full w-full object-contain p-1"
                          />
                        ) : (
                          <ImageIcon className="h-5 w-5 text-zinc-600" />
                        )}
                      </button>

                      {/* Dados do SKU */}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-300 border border-zinc-800">
                            {sku.mpn}
                          </span>
                          <span className="text-[11px] font-semibold text-zinc-400">
                            {sku.manufacturer || '—'}
                          </span>
                        </div>

                        <h4 className="text-xs font-bold leading-snug text-white">
                          {sku.title}
                        </h4>

                        {sku.description && (
                          <p className="text-[11px] leading-relaxed text-zinc-300">
                            {sku.description}
                          </p>
                        )}

                        {/* Preço de Custo e Preço de Venda */}
                        <div className="grid grid-cols-2 gap-2 pt-1.5">
                          <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5">
                            <span className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                              Preço de Custo
                            </span>
                            <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5 font-mono">
                              <span className="text-xs font-bold text-white">
                                {typeof sku.costPrice === 'number' && sku.costPrice > 0
                                  ? formatCurrency(sku.costPrice)
                                  : typeof sku.priceUsd === 'number' && sku.priceUsd > 0
                                    ? formatCurrency(sku.priceUsd * 6.0)
                                    : '—'}
                              </span>
                              {(sku.costPriceUsd || sku.priceUsd) ? (
                                <span className="text-[10px] text-zinc-400">
                                  (US$ {Number(sku.costPriceUsd || sku.priceUsd).toFixed(2)})
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-2.5 py-1.5">
                            <span className="block text-[9px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                              Preço de Venda
                            </span>
                            <span className="mt-0.5 block font-mono text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                              {typeof sku.price === 'number' && sku.price > 0
                                ? formatCurrency(sku.price)
                                : '—'}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggle(sku)}
                              className={cn(
                                'cursor-pointer inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition disabled:opacity-50',
                                sku.isAnalyzed
                                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                                  : 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                              )}
                            >
                              {isBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : sku.isAnalyzed ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <Clock className="h-3 w-3" />
                              )}
                              <span>{sku.isAnalyzed ? 'Analisado' : 'Rascunho Pendente'}</span>
                            </button>

                            {specsEntries.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSpecsId(isSpecsOpen ? null : sku.id)
                                }
                                className="cursor-pointer inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-zinc-300 hover:text-white"
                              >
                                <span>Atributos ({specsEntries.length})</span>
                                {isSpecsOpen ? (
                                  <ChevronUp className="h-3 w-3" />
                                ) : (
                                  <ChevronDown className="h-3 w-3" />
                                )}
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(sku)}
                            title="Remover rascunho da esteira"
                            className="cursor-pointer rounded-lg p-1 text-zinc-500 transition hover:bg-red-600/15 hover:text-red-600 disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Atributos técnicos expandidos */}
                        {isSpecsOpen && specsEntries.length > 0 && (
                          <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2.5 text-[10px]">
                            {specsEntries.map(([k, v]) => (
                              <div key={k} className="truncate">
                                <span className="text-zinc-400">{k}: </span>
                                <span className="font-semibold text-zinc-200">{String(v)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </SideDrawer>

      <ImageFullscreenModal
        open={Boolean(fullscreenImage)}
        src={fullscreenImage?.src || ''}
        alt={fullscreenImage?.title || ''}
        subtitle={fullscreenImage?.subtitle}
        onClose={() => setFullscreenImage(null)}
      />
    </>
  );
}
