'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import type {
  ActivePlan3DSummary,
  AiLog3DSummary,
  Pipeline3DSkuSummary,
  Pipeline3DTelemetry,
} from '../types';

function hasCompletePrices(costPrice?: number, costPriceUsd?: number, salePrice?: number): boolean {
  const hasCost =
    (typeof costPrice === 'number' && costPrice > 0) ||
    (typeof costPriceUsd === 'number' && costPriceUsd > 0);
  const hasSale = typeof salePrice === 'number' && salePrice > 0;
  return hasCost && hasSale;
}

function classifyPipelineSku(item: Pipeline3DSkuSummary): 'pending' | 'analyzed' | 'published' | 'available' {
  const pricesOk = hasCompletePrices(item.costPrice, item.costPriceUsd, item.price);
  if ((item.status === 'available' || item.inStock) && pricesOk) {
    return 'available';
  }
  if (item.status === 'published' && pricesOk) {
    return 'published';
  }
  if (item.status === 'quote_only' || item.isAnalyzed || item.status === 'published') {
    return 'analyzed';
  }
  return 'pending';
}

function toMs(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function usePipeline3DData(): Pipeline3DTelemetry {
  const [pipelineSkus, setPipelineSkus] = useState<Pipeline3DSkuSummary[]>([]);
  const [plans, setPlans] = useState<ActivePlan3DSummary[]>([]);
  const [liveStorefrontProductsCount, setLiveStorefrontProductsCount] = useState(0);
  const [totalCatalogBrands, setTotalCatalogBrands] = useState(0);
  const [recentAiLogs, setRecentAiLogs] = useState<AiLog3DSummary[]>([]);
  const [loadedFlags, setLoadedFlags] = useState({
    pipeline: false,
    plans: false,
  });

  useEffect(() => {
    const unsubPipeline = onSnapshot(
      collection(db, 'import_pipeline'),
      (snap) => {
        const list: Pipeline3DSkuSummary[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          const createdAtMs =
            Number(data.createdAtMs) || toMs(data.createdAt) || toMs(data.updatedAt) || 0;
          return {
            id: d.id,
            title: String(data.title || data.mpn || 'SKU sem título'),
            mpn: String(data.mpn || ''),
            manufacturer: String(data.manufacturer || data.planBrand || ''),
            price: typeof data.price === 'number' ? data.price : undefined,
            costPrice: typeof data.costPrice === 'number' ? data.costPrice : undefined,
            costPriceUsd:
              typeof data.costPriceUsd === 'number'
                ? data.costPriceUsd
                : typeof data.priceUsd === 'number'
                  ? data.priceUsd
                  : undefined,
            imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
            status: String(data.status || 'draft'),
            isAnalyzed: Boolean(data.isAnalyzed),
            inStock: Boolean(data.inStock),
            departmentName: String(data.departmentName || 'Geral'),
            categoryName: String(data.categoryName || 'Geral'),
            planBrand: typeof data.planBrand === 'string' ? data.planBrand : undefined,
            planSubcategory:
              typeof data.planSubcategory === 'string' ? data.planSubcategory : undefined,
            planSubcollection:
              typeof data.planSubcollection === 'string' ? data.planSubcollection : undefined,
            expansionMode: typeof data.expansionMode === 'string' ? data.expansionMode : undefined,
            createdAtMs,
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setPipelineSkus(list);
        setLoadedFlags((prev) => ({ ...prev, pipeline: true }));
      },
      () => {
        setLoadedFlags((prev) => ({ ...prev, pipeline: true }));
      }
    );

    const plansCol = COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans';
    const unsubPlans = onSnapshot(
      collection(db, plansCol),
      (snap) => {
        const list: ActivePlan3DSummary[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            categoryName: String(data.categoryName || 'Categoria'),
            departmentName: String(data.departmentName || 'Departamento'),
            totalBrands: Number(data.totalBrands) || (Array.isArray(data.brands) ? data.brands.length : 0),
            totalSubcategories: Number(data.totalSubcategories) || 0,
            totalSubcollections: Number(data.totalSubcollections) || 0,
            totalBatches: Number(data.totalBatches) || 0,
            completedBatches: Number(data.completedBatches) || 0,
            totalGeneratedProducts: Number(data.totalGeneratedProducts) || 0,
            queueState: String(data.queueState || 'idle'),
            queueCurrentBatchTitle:
              typeof data.queueCurrentBatchTitle === 'string'
                ? data.queueCurrentBatchTitle
                : undefined,
            queueProcessedCount: Number(data.queueProcessedCount) || 0,
            queueTotalCount: Number(data.queueTotalCount) || 0,
            queueCreatedSkus: Number(data.queueCreatedSkus) || 0,
            queueLastError:
              typeof data.queueLastError === 'string' ? data.queueLastError : undefined,
            modelUsed: typeof data.modelUsed === 'string' ? data.modelUsed : undefined,
            updatedAtIso: typeof data.updatedAtIso === 'string' ? data.updatedAtIso : undefined,
          };
        });
        list.sort((a, b) => (b.updatedAtIso || '').localeCompare(a.updatedAtIso || ''));
        setPlans(list);
        setLoadedFlags((prev) => ({ ...prev, plans: true }));
      },
      () => {
        setLoadedFlags((prev) => ({ ...prev, plans: true }));
      }
    );

    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        let count = 0;
        snap.docs.forEach((d) => {
          const st = String(d.data()?.status || '');
          if (st !== 'archived' && st !== 'deleted') count += 1;
        });
        setLiveStorefrontProductsCount(count);
      },
      () => undefined
    );

    const brandsCol = COLLECTIONS.BRANDS || 'brands';
    const unsubBrands = onSnapshot(
      collection(db, brandsCol),
      (snap) => {
        setTotalCatalogBrands(snap.size);
      },
      () => undefined
    );

    const logsCol = COLLECTIONS.AI_USAGE_LOGS || 'ai_usage_logs';
    const unsubLogs = onSnapshot(
      query(collection(db, logsCol), orderBy('createdAt', 'desc'), limit(15)),
      (snap) => {
        const list: AiLog3DSummary[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          const tokensObj = (data.tokens || {}) as Record<string, unknown>;
          return {
            id: d.id,
            feature: String(data.feature || 'ai_call'),
            model: String(data.model || 'gemini'),
            status: String(data.status || 'success'),
            inputSummary: String(data.inputSummary || ''),
            outputSummary: String(data.outputSummary || ''),
            latencyMs: Number(data.latencyMs) || 0,
            totalTokens: Number(tokensObj.total) || 0,
            createdAtMs: toMs(data.createdAt),
          };
        });
        setRecentAiLogs(list);
      },
      () => undefined
    );

    return () => {
      unsubPipeline();
      unsubPlans();
      unsubProducts();
      unsubBrands();
      unsubLogs();
    };
  }, []);

  return useMemo<Pipeline3DTelemetry>(() => {
    const pending: Pipeline3DSkuSummary[] = [];
    const analyzed: Pipeline3DSkuSummary[] = [];
    const published: Pipeline3DSkuSummary[] = [];
    const available: Pipeline3DSkuSummary[] = [];

    let strategicAutoSkusCount = 0;
    let shallowFitSkusCount = 0;

    for (const sku of pipelineSkus) {
      const bucket = classifyPipelineSku(sku);
      if (bucket === 'pending') pending.push(sku);
      else if (bucket === 'analyzed') analyzed.push(sku);
      else if (bucket === 'published') published.push(sku);
      else available.push(sku);

      if (sku.expansionMode === 'initial_strategic_fill') strategicAutoSkusCount += 1;
      if (sku.expansionMode === 'shallow_fit' || sku.expansionMode === 'category_breadth') {
        shallowFitSkusCount += 1;
      }
    }

    const runningPlans = plans.filter((p) => p.queueState === 'running');
    const totalPlannedBatches = plans.reduce((acc, p) => acc + p.totalBatches, 0);
    const completedPlannedBatches = plans.reduce((acc, p) => acc + p.completedBatches, 0);

    return {
      loading: !loadedFlags.pipeline || !loadedFlags.plans,
      depots: { pending, analyzed, published, available },
      totalPipelineSkus: pipelineSkus.length,
      liveStorefrontProductsCount,
      totalCatalogBrands,
      plans,
      runningPlans,
      totalPlannedBatches,
      completedPlannedBatches,
      strategicAutoSkusCount,
      shallowFitSkusCount,
      recentAiLogs,
      isAnyAiActive: runningPlans.length > 0,
    };
  }, [
    pipelineSkus,
    plans,
    liveStorefrontProductsCount,
    totalCatalogBrands,
    recentAiLogs,
    loadedFlags.pipeline,
    loadedFlags.plans,
  ]);
}
