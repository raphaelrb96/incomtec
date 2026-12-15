'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  DollarSign,
  ExternalLink,
  FolderTree,
  Image as ImageIcon,
  Loader2,
  Minus,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { normalizeMpnKey } from '@/lib/catalog/dedupeKeys';
import { recordProductLedgerBatch } from '@/lib/ledger/ledgerClient';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { ImageFullscreenModal } from '@/components/media/ImageFullscreenModal';
import type {
  BatchPipelineItem,
  FlattenedPlanBatch,
} from '@/lib/catalog/categoryPlansService';
import type { AiCategoryPlan } from '@/types/ai/categoryPlan';
import { cn, formatCurrency } from '@/lib/utils';

function toProductSlug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isLockedPipelineItem(item: BatchPipelineItem): boolean {
  return Boolean(
    item.isAnalyzed ||
      item.status === 'published' ||
      item.status === 'quote_only' ||
      item.pipelineStage === 'published'
  );
}
interface BatchSkusDrawerProps {
  open: boolean;
  onClose: () => void;
  plan: AiCategoryPlan | null;
  batchContext: FlattenedPlanBatch | null;
  customTitle?: string;
  customSubtitle?: string;
  skus: BatchPipelineItem[];
  onToggleAnalyzed: (item: BatchPipelineItem) => Promise<void>;
  onDeleteSku: (item: BatchPipelineItem) => Promise<void>;
  onBulkToggleAnalyzed?: (items: BatchPipelineItem[], analyzed: boolean) => Promise<void>;
  onBulkDeleteSkus?: (items: BatchPipelineItem[]) => Promise<void>;
  onRegenerateBatch?: (item: FlattenedPlanBatch) => void;
}

export function BatchSkusDrawer({
  open,
  onClose,
  plan,
  batchContext,
  customTitle,
  customSubtitle,
  skus,
  onToggleAnalyzed,
  onDeleteSku,
  onBulkToggleAnalyzed,
  onBulkDeleteSkus,
  onRegenerateBatch,
}: BatchSkusDrawerProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'analyzed'>('pending');
  const [expandedSpecsId, setExpandedSpecsId] = useState<string | null>(null);
  const [busySkuId, setBusySkuId] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [actionMarkAnalyzed, setActionMarkAnalyzed] = useState(false);
  const [actionSearchImages, setActionSearchImages] = useState(false);
  const [actionGenerateImages, setActionGenerateImages] = useState(false);
  const [actionDeleteSelected, setActionDeleteSelected] = useState(false);
  const [priceIncreaseType, setPriceIncreaseType] = useState<'percent' | 'fixed'>('percent');
  const [priceIncreaseValue, setPriceIncreaseValue] = useState('');
  const [bulkDepartment, setBulkDepartment] = useState('');
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkSubcategory, setBulkSubcategory] = useState('');
  const [bulkStatus, setBulkStatus] = useState<'' | 'quote_only' | 'published' | 'available'>('');
  const [addAttrKey, setAddAttrKey] = useState('');
  const [addAttrValue, setAddAttrValue] = useState('');
  const [removeAttrKey, setRemoveAttrKey] = useState('');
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

  const selectedSkus = useMemo(
    () => filteredSkus.filter((s) => selectedIds.has(s.id)),
    [filteredSkus, selectedIds]
  );

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    setSelectedIds(
      new Set(filteredSkus.filter((s) => !isLockedPipelineItem(s)).map((s) => s.id))
    );
  };

  const buildOfficialProductPayload = (
    item: BatchPipelineItem,
    overrides?: {
      price?: number;
      departmentName?: string;
      categoryName?: string;
      specs?: Record<string, string>;
      status?: string;
      inStock?: boolean;
    }
  ) => {
    const finalName = String(item.title || item.mpn || 'Produto').trim();
    const finalMpn = String(item.mpn || '').trim();
    const finalPrice =
      typeof overrides?.price === 'number'
        ? overrides.price
        : typeof item.price === 'number'
          ? item.price
          : 0;
    const deptName = overrides?.departmentName || item.departmentName || plan?.departmentName || '';
    const catName = overrides?.categoryName || item.categoryName || plan?.categoryName || '';
    const deptId = item.departmentId || plan?.departmentId || '';
    const catId = item.categoryId || plan?.categoryId || '';

    return {
      name: finalName,
      slug: toProductSlug(`${finalMpn}-${finalName}`).slice(0, 80) || toProductSlug(finalName).slice(0, 80),
      mpn: finalMpn,
      sku: finalMpn,
      manufacturer: String(item.manufacturer || item.planBrand || 'INCOMTEC').trim(),
      description: String(item.description || '').trim(),
      price: Math.round(finalPrice),
      ...(typeof item.costPrice === 'number' ? { costPrice: Math.round(item.costPrice) } : {}),
      ...(typeof item.costPriceUsd === 'number'
        ? { costPriceUsd: Math.round(item.costPriceUsd) }
        : {}),
      currency: item.currency || 'BRL',
      imageUrl: item.imageUrl || null,
      datasheetUrl: item.datasheetUrl || null,
      ...(deptId ? { departmentId: deptId } : {}),
      ...(deptName ? { departmentName: deptName } : {}),
      ...(catId ? { categoryId: catId } : {}),
      ...(catName ? { categoryName: catName } : {}),
      specs: overrides?.specs || (item.specs && typeof item.specs === 'object' ? item.specs : {}),
      status: overrides?.status || 'published',
      inStock: overrides?.inStock ?? false,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
  };

  const handleBulkAnalyze = async (analyzed: boolean) => {
    if (selectedSkus.length === 0) return;
    setBulkBusy(true);
    try {
      if (onBulkToggleAnalyzed) {
        await onBulkToggleAnalyzed(selectedSkus, analyzed);
      } else {
        for (const item of selectedSkus) {
          if (Boolean(item.isAnalyzed) !== analyzed) {
            await onToggleAnalyzed(item);
          }
        }
      }
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedSkus.length === 0) return;
    const confirmed = window.confirm(
      `Remover ${selectedSkus.length} SKU(s) selecionado(s) da esteira de importação?`
    );
    if (!confirmed) return;
    setBulkBusy(true);
    try {
      if (onBulkDeleteSkus) {
        await onBulkDeleteSkus(selectedSkus);
      } else {
        for (const item of selectedSkus) {
          await onDeleteSku(item);
        }
      }
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  const hasPendingFormEdits = Boolean(
    actionMarkAnalyzed ||
      actionSearchImages ||
      actionGenerateImages ||
      actionDeleteSelected ||
      priceIncreaseValue.trim() ||
      bulkDepartment.trim() ||
      bulkCategory.trim() ||
      bulkSubcategory.trim() ||
      bulkStatus ||
      (addAttrKey.trim() && addAttrValue.trim()) ||
      removeAttrKey.trim()
  );

  const handleBulkApplyAll = async () => {
    if (selectedSkus.length === 0) return;
    if (!hasPendingFormEdits) {
      toast.error('Marque ou preencha ao menos uma ação de edição em massa para executar.');
      return;
    }

    if (actionDeleteSelected) {
      const confirmed = window.confirm(
        `Remover ${selectedSkus.length} SKU(s) selecionado(s) da esteira de importação?`
      );
      if (!confirmed) return;
      setBulkBusy(true);
      try {
        if (onBulkDeleteSkus) {
          await onBulkDeleteSkus(selectedSkus);
        } else {
          for (const item of selectedSkus) {
            await onDeleteSku(item);
          }
        }
        setSelectedIds(new Set());
        setActionDeleteSelected(false);
      } finally {
        setBulkBusy(false);
      }
      return;
    }

    const priceNum = priceIncreaseValue.trim()
      ? Number(priceIncreaseValue.replace(',', '.'))
      : null;
    if (priceNum !== null && (!Number.isFinite(priceNum) || priceNum === 0)) {
      toast.error('Informe um valor válido para o ajuste de preço.');
      return;
    }

    setBulkBusy(true);
    try {
      const batch = writeBatch(db);
      const now = Date.now();
      const appliedActions: string[] = [];

      let existingProdMpns: Set<string> | null = null;
      const newlyCreatedLedgerItems: Array<{
        status?: string;
        departmentId?: string;
        departmentName?: string;
        categoryId?: string;
        categoryName?: string;
        manufacturerName?: string;
      }> = [];
      if (bulkStatus) {
        const prodSnap = await getDocs(collection(db, 'products'));
        existingProdMpns = new Set<string>();
        prodSnap.forEach((d) => {
          const m1 = normalizeMpnKey(String(d.get('mpn') || ''));
          const m2 = normalizeMpnKey(String(d.get('sku') || ''));
          if (m1) existingProdMpns!.add(m1);
          if (m2) existingProdMpns!.add(m2);
        });
      }

      let searchedImagesCount = 0;
      let generatedImagesCount = 0;

      for (const item of selectedSkus) {
        const patch: Record<string, unknown> = {
          updatedAtMs: now,
          updatedAt: serverTimestamp(),
        };

        let resolvedImageUrl = item.imageUrl;

        if (actionSearchImages) {
          try {
            const res = await fetch('/api/catalogo/import-search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                query: `${item.manufacturer || ''} ${item.mpn || item.title}`.trim(),
                source: 'gemini',
                engineMode: 'ai',
              }),
            });
            if (res.ok) {
              const data = (await res.json()) as {
                candidates?: Array<{ imageUrl?: string }>;
              };
              const foundImg = data.candidates?.find((c) => Boolean(c.imageUrl))?.imageUrl;
              if (foundImg) {
                resolvedImageUrl = foundImg;
                patch.imageUrl = foundImg;
                searchedImagesCount += 1;
              }
            }
          } catch {
            // Segue com os demais SKUs
          }
        }

        if (actionGenerateImages) {
          try {
            const res = await fetch('/api/midia/generate', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                mediaKind: 'image',
                provider: 'gemini',
                prompt: `Studio product photo of industrial B2B component: ${item.manufacturer || ''} ${item.mpn || ''} ${item.title}, clean white background, high resolution, realistic`,
                aspectRatio: '1:1',
                aiContext: {
                  entityType: 'product',
                  entityName: item.title || item.mpn,
                },
              }),
            });
            if (res.ok) {
              const data = (await res.json()) as { url?: string; imageUrl?: string };
              const genUrl = data.url || data.imageUrl;
              if (genUrl) {
                resolvedImageUrl = genUrl;
                patch.imageUrl = genUrl;
                generatedImagesCount += 1;
              }
            }
          } catch {
            // Segue com os demais SKUs
          }
        }

        let nextPriceValue = item.price;
        if (priceNum !== null) {
          const basePrice = typeof item.price === 'number' && item.price > 0 ? item.price : 0;
          const nextPrice =
            priceIncreaseType === 'percent'
              ? Math.round(basePrice * (1 + priceNum / 100))
              : Math.round(basePrice + priceNum);
          nextPriceValue = Math.max(0, nextPrice);
          patch.price = nextPriceValue;
        }

        if (bulkDepartment.trim()) patch.departmentName = bulkDepartment.trim();
        if (bulkCategory.trim()) patch.categoryName = bulkCategory.trim();
        if (bulkSubcategory.trim()) patch.planSubcategory = bulkSubcategory.trim();

        let nextSpecsValue = item.specs;
        if ((addAttrKey.trim() && addAttrValue.trim()) || removeAttrKey.trim()) {
          const nextSpecs = { ...(item.specs || {}) };
          if (addAttrKey.trim() && addAttrValue.trim()) {
            nextSpecs[addAttrKey.trim()] = addAttrValue.trim();
          }
          if (removeAttrKey.trim()) {
            delete nextSpecs[removeAttrKey.trim()];
          }
          nextSpecsValue = nextSpecs;
          patch.specs = nextSpecs;
        }

        if (actionMarkAnalyzed && !bulkStatus) {
          patch.isAnalyzed = true;
          patch.pipelineStage = 'review';
        }

        if (bulkStatus) {
          patch.status = bulkStatus;
          patch.isAnalyzed = true;
          patch.pipelineStage = 'published';

          const mpnNorm = normalizeMpnKey(item.mpn);
          if (existingProdMpns && (!mpnNorm || !existingProdMpns.has(mpnNorm))) {
            if (mpnNorm) existingProdMpns.add(mpnNorm);
            const productPayload = buildOfficialProductPayload(
              { ...item, imageUrl: resolvedImageUrl },
              {
                price: nextPriceValue,
                departmentName: bulkDepartment.trim() || item.departmentName,
                categoryName: bulkCategory.trim() || item.categoryName,
                specs: nextSpecsValue,
                status: bulkStatus === 'quote_only' ? 'quote_only' : 'published',
                inStock: bulkStatus === 'available',
              }
            );
            if (mpnNorm) {
              const detId = `prod_${mpnNorm.slice(0, 80)}`;
              await setDoc(doc(db, 'products', detId), productPayload);
              patch.publishedProductId = detId;
            } else {
              const prodRef = await addDoc(collection(db, 'products'), productPayload);
              patch.publishedProductId = prodRef.id;
            }
            newlyCreatedLedgerItems.push({
              status: productPayload.status,
              departmentId: productPayload.departmentId,
              departmentName: productPayload.departmentName,
              categoryId: productPayload.categoryId,
              categoryName: productPayload.categoryName,
              manufacturerName: productPayload.manufacturer,
            });
          }
        }

        batch.update(doc(db, 'import_pipeline', item.id), patch);
      }

      await batch.commit();
      if (newlyCreatedLedgerItems.length > 0) {
        await recordProductLedgerBatch('create', newlyCreatedLedgerItems);
      }
      if (bulkStatus || actionMarkAnalyzed) setSelectedIds(new Set());

      if (actionSearchImages) appliedActions.push(`pesquisa de imagens (${searchedImagesCount})`);
      if (actionGenerateImages) appliedActions.push(`geração de imagens (${generatedImagesCount})`);
      if (actionMarkAnalyzed) appliedActions.push('marcado como analisado');
      if (priceNum !== null) appliedActions.push('preço');
      if (bulkDepartment.trim() || bulkCategory.trim() || bulkSubcategory.trim()) {
        appliedActions.push('taxonomia');
      }
      if (bulkStatus) appliedActions.push('status e envio p/ Produtos');
      if (addAttrKey.trim() && addAttrValue.trim()) appliedActions.push('atributo adicionado');
      if (removeAttrKey.trim()) appliedActions.push('atributo removido');

      toast.success(
        `Edição em massa aplicada (${appliedActions.join(', ')}) em ${selectedSkus.length} SKU(s).`
      );
      setActionMarkAnalyzed(false);
      setActionSearchImages(false);
      setActionGenerateImages(false);
      setActionDeleteSelected(false);
      setPriceIncreaseValue('');
      setBulkDepartment('');
      setBulkCategory('');
      setBulkSubcategory('');
      setBulkStatus('');
      setAddAttrKey('');
      setAddAttrValue('');
      setRemoveAttrKey('');
    } catch {
      toast.error('Erro ao executar edição em massa.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkSearchImages = async () => {
    if (selectedSkus.length === 0) return;
    setBulkBusy(true);
    let updated = 0;
    try {
      const batch = writeBatch(db);
      const now = Date.now();
      for (const item of selectedSkus) {
        const res = await fetch('/api/catalogo/import-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: `${item.manufacturer || ''} ${item.mpn || item.title}`.trim(),
            source: 'gemini',
            engineMode: 'ai',
          }),
        });
        if (!res.ok) continue;
        const data = (await res.json()) as {
          candidates?: Array<{ imageUrl?: string }>;
        };
        const foundImg = data.candidates?.find((c) => Boolean(c.imageUrl))?.imageUrl;
        if (foundImg) {
          batch.update(doc(db, 'import_pipeline', item.id), {
            imageUrl: foundImg,
            updatedAtMs: now,
            updatedAt: serverTimestamp(),
          });
          updated += 1;
        }
      }
      if (updated > 0) {
        await batch.commit();
        toast.success(`Imagens encontradas e atualizadas para ${updated} SKU(s).`);
      } else {
        toast.info('Nenhuma nova imagem encontrada na pesquisa em massa.');
      }
    } catch {
      toast.error('Erro ao pesquisar imagens em massa.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkGenerateImages = async () => {
    if (selectedSkus.length === 0) return;
    setBulkBusy(true);
    let updated = 0;
    try {
      const batch = writeBatch(db);
      const now = Date.now();
      for (const item of selectedSkus) {
        const res = await fetch('/api/midia/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mediaKind: 'image',
            provider: 'gemini',
            prompt: `Studio product photo of industrial B2B component: ${item.manufacturer || ''} ${item.mpn || ''} ${item.title}, clean white background, high resolution, realistic`,
            aspectRatio: '1:1',
            aiContext: {
              entityType: 'product',
              entityName: item.title || item.mpn,
            },
          }),
        });
        if (!res.ok) continue;
        const data = (await res.json()) as { url?: string; imageUrl?: string };
        const genUrl = data.url || data.imageUrl;
        if (genUrl) {
          batch.update(doc(db, 'import_pipeline', item.id), {
            imageUrl: genUrl,
            updatedAtMs: now,
            updatedAt: serverTimestamp(),
          });
          updated += 1;
        }
      }
      if (updated > 0) {
        await batch.commit();
        toast.success(`Imagens geradas com IA para ${updated} SKU(s).`);
      } else {
        toast.info('Nenhuma imagem foi gerada nesta execução.');
      }
    } catch {
      toast.error('Erro ao gerar imagens em massa.');
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <>
      <SideDrawer
        open={open}
        onClose={onClose}
        title={customTitle || batchContext?.batch.title || 'SKUs Gerados no Lote'}
        subtitle={
          customSubtitle ||
          (batchContext
            ? `${batchContext.subcategoryName} › ${batchContext.subcollectionName}`
            : plan?.categoryName)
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

          {/* Container Expansivo de Edição em Massa (Topo) */}
          {skus.length > 0 && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 overflow-hidden">
              <button
                type="button"
                onClick={() => setBulkOpen((v) => !v)}
                className="cursor-pointer flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-bold text-zinc-200 transition hover:bg-zinc-800/60"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#9b111e]" />
                  <span>Ação de Edição em Massa</span>
                  {selectedSkus.length > 0 && (
                    <span className="rounded-full bg-[#9b111e] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                      {selectedSkus.length} selecionado(s)
                    </span>
                  )}
                </span>
                {bulkOpen ? (
                  <ChevronUp className="h-4 w-4 text-zinc-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-zinc-400" />
                )}
              </button>

              {bulkOpen && (
                <div className="border-t border-zinc-800 bg-zinc-950/60 px-3.5 py-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSelectAllFiltered}
                        className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 font-semibold text-zinc-200 hover:border-zinc-500 hover:text-white"
                      >
                        Selecionar Todos ({filteredSkus.length})
                      </button>
                      {selectedSkus.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearSelection}
                          className="cursor-pointer rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-semibold text-zinc-400 hover:text-white"
                        >
                          Limpar Seleção
                        </button>
                      )}
                    </div>
                    <span className="text-zinc-400 tabular-nums">
                      {selectedSkus.length} de {filteredSkus.length} selecionado(s)
                    </span>
                  </div>

                  {/* Ações Checáveis (Executadas ao clicar em Executar Edição em Massa) */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => setActionMarkAnalyzed((v) => !v)}
                      className={cn(
                        'cursor-pointer inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold transition disabled:opacity-40',
                        actionMarkAnalyzed
                          ? 'border-[#9b111e] bg-[#9b111e]/15 text-white'
                          : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-[#9b111e]/60 hover:text-white'
                      )}
                    >
                      {actionMarkAnalyzed ? (
                        <CheckSquare className="h-3.5 w-3.5 text-[#9b111e]" />
                      ) : (
                        <Square className="h-3.5 w-3.5 text-zinc-400" />
                      )}
                      <span>Marcar como Analisado</span>
                    </button>

                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => setActionSearchImages((v) => !v)}
                      className={cn(
                        'cursor-pointer inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold transition disabled:opacity-40',
                        actionSearchImages
                          ? 'border-[#9b111e] bg-[#9b111e]/15 text-white'
                          : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-[#9b111e]/60 hover:text-white'
                      )}
                    >
                      {actionSearchImages ? (
                        <CheckSquare className="h-3.5 w-3.5 text-[#9b111e]" />
                      ) : (
                        <Square className="h-3.5 w-3.5 text-zinc-400" />
                      )}
                      <span>Pesquisar Imagens em Massa</span>
                    </button>

                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => setActionGenerateImages((v) => !v)}
                      className={cn(
                        'cursor-pointer inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold transition disabled:opacity-40',
                        actionGenerateImages
                          ? 'border-[#9b111e] bg-[#9b111e]/15 text-white'
                          : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-[#9b111e]/60 hover:text-white'
                      )}
                    >
                      {actionGenerateImages ? (
                        <CheckSquare className="h-3.5 w-3.5 text-[#9b111e]" />
                      ) : (
                        <Square className="h-3.5 w-3.5 text-zinc-400" />
                      )}
                      <span>Gerar Imagens em Massa</span>
                    </button>

                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => setActionDeleteSelected((v) => !v)}
                      className={cn(
                        'cursor-pointer inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold transition disabled:opacity-40',
                        actionDeleteSelected
                          ? 'border-[#9b111e] bg-[#9b111e]/15 text-white'
                          : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-[#9b111e]/60 hover:text-white'
                      )}
                    >
                      {actionDeleteSelected ? (
                        <CheckSquare className="h-3.5 w-3.5 text-[#9b111e]" />
                      ) : (
                        <Square className="h-3.5 w-3.5 text-zinc-400" />
                      )}
                      <span>Excluir Selecionados</span>
                    </button>
                  </div>

                  {/* Aumento de Preço de Venda (Tipo + Valor Dinâmico) */}
                  <div className="grid grid-cols-1 gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Tipo de Aumento
                      </label>
                      <select
                        value={priceIncreaseType}
                        onChange={(e) =>
                          setPriceIncreaseType(e.target.value as 'percent' | 'fixed')
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-[#9b111e]"
                      >
                        <option value="percent">Porcentagem (%)</option>
                        <option value="fixed">Valor Fixo (R$)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        {priceIncreaseType === 'percent'
                          ? 'Valor do Aumento (%)'
                          : 'Valor Fixo de Aumento (R$)'}
                      </label>
                      <input
                        type="number"
                        step={priceIncreaseType === 'percent' ? '0.1' : '0.01'}
                        value={priceIncreaseValue}
                        onChange={(e) => setPriceIncreaseValue(e.target.value)}
                        placeholder={
                          priceIncreaseType === 'percent' ? 'Ex: 15.5 (%)' : 'Ex: 25.00 (R$)'
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-[#9b111e]"
                      />
                    </div>
                  </div>

                  {/* Alterar Departamento, Categoria e Subcategoria */}
                  <div className="grid grid-cols-1 gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-2.5 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Departamento
                      </label>
                      <input
                        type="text"
                        value={bulkDepartment}
                        onChange={(e) => setBulkDepartment(e.target.value)}
                        placeholder="Ex: Automação"
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-[#9b111e]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Categoria
                      </label>
                      <input
                        type="text"
                        value={bulkCategory}
                        onChange={(e) => setBulkCategory(e.target.value)}
                        placeholder="Ex: Leitores"
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-[#9b111e]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Subcategoria
                      </label>
                      <input
                        type="text"
                        value={bulkSubcategory}
                        onChange={(e) => setBulkSubcategory(e.target.value)}
                        placeholder="Ex: 2D Sem Fio"
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-[#9b111e]"
                      />
                    </div>
                  </div>

                  {/* Alterar Status + Adicionar/Remover Atributos */}
                  <div className="grid grid-cols-1 gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-2.5 sm:grid-cols-12">
                    <div className="sm:col-span-4 space-y-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Status do Produto
                      </label>
                      <select
                        value={bulkStatus}
                        onChange={(e) =>
                          setBulkStatus(
                            e.target.value as '' | 'quote_only' | 'published' | 'available'
                          )
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-[#9b111e]"
                      >
                        <option value="">Manter atual</option>
                        <option value="quote_only">Sob Consulta (Salvar Produto)</option>
                        <option value="published">Publicado (Salvar Produto)</option>
                        <option value="available">Disponível (Salvar Produto)</option>
                      </select>
                    </div>

                    <div className="sm:col-span-5 space-y-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Adicionar Atributo
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={addAttrKey}
                          onChange={(e) => setAddAttrKey(e.target.value)}
                          placeholder="Atributo"
                          className="w-1/2 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-[#9b111e]"
                        />
                        <input
                          type="text"
                          value={addAttrValue}
                          onChange={(e) => setAddAttrValue(e.target.value)}
                          placeholder="Valor"
                          className="w-1/2 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-[#9b111e]"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-3 space-y-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Remover Atributo
                      </label>
                      <input
                        type="text"
                        value={removeAttrKey}
                        onChange={(e) => setRemoveAttrKey(e.target.value)}
                        placeholder="Nome do atributo"
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-[#9b111e]"
                      />
                    </div>
                  </div>

                  {/* Botão Único Geral de Execução da Edição em Massa */}
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={bulkBusy || selectedSkus.length === 0 || !hasPendingFormEdits}
                      onClick={handleBulkApplyAll}
                      className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-[#9b111e] px-4 py-2 text-[11px] font-bold text-white transition hover:bg-[#7d0d18] disabled:opacity-40"
                    >
                      {bulkBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      )}
                      <span>Executar Edição em Massa</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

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
                const isLocked = isLockedPipelineItem(sku);
                const specsEntries = Object.entries(sku.specs || {});
                const isSpecsOpen = expandedSpecsId === sku.id;

                return (
                  <div
                    key={sku.id}
                    className={cn(
                      'rounded-xl border bg-zinc-950 p-3.5 transition',
                      isLocked
                        ? 'border-zinc-800/60 opacity-60'
                        : selectedIds.has(sku.id)
                          ? 'border-[#9b111e]/70 bg-[#9b111e]/5'
                          : 'border-zinc-800 hover:border-zinc-700'
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => !isLocked && toggleSelectId(sku.id)}
                        title={
                          isLocked
                            ? 'Produto já aprovado/enviado para /produtos (não editável aqui)'
                            : selectedIds.has(sku.id)
                              ? 'Desmarcar SKU'
                              : 'Selecionar SKU para edição em massa'
                        }
                        className={cn(
                          'mt-1 shrink-0 text-zinc-400',
                          isLocked
                            ? 'cursor-not-allowed opacity-35'
                            : 'cursor-pointer hover:text-white'
                        )}
                      >
                        {selectedIds.has(sku.id) ? (
                          <CheckSquare className="h-4 w-4 text-[#9b111e]" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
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
                                    (US$ {Math.round(Number(sku.costPriceUsd || sku.priceUsd)).toFixed(2)})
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
                            {isLocked ? (
                              <Link
                                href="/produtos"
                                className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-[10px] font-bold text-zinc-300 hover:border-[#9b111e]/50 hover:text-white"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Enviado p/ Produtos · Editar lá</span>
                              </Link>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggle(sku)}
                                className="cursor-pointer inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Clock className="h-3 w-3" />
                                )}
                                <span>Rascunho Pendente</span>
                              </button>
                            )}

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
