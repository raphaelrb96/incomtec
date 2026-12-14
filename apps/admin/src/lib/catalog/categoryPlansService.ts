import {
  collection,
  addDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { fetchCatalogModelsForWorkType } from '@/lib/ai-telemetry/modelResolver';
import {
  computePlanMetrics,
  resolvePlanSubcategories,
  type AiCategoryPlan,
  type CategoryPlanBatch,
  type CategoryPlanBrand,
  type CategoryPlanSubcategory,
  type CategoryPlanSubcollection,
  type PlanQueueLogEventType,
  type PlanQueueScope,
  type PlanQueueState,
} from '@/types/ai/categoryPlan';

export interface PlanModelOption {
  value: string;
  label: string;
  description?: string;
}

export interface BrandCatalogOption {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  departmentIds: string[];
  categoryIds: string[];
  isFeatured: boolean;
  isActive: boolean;
}

export const FALLBACK_GEMINI_MODELS: PlanModelOption[] = [
  {
    value: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    description: 'Padrão econômico para lotes',
  },
  {
    value: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    description: 'Rápido e equilibrado',
  },
  {
    value: 'gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    description: 'Alta precisão técnica B2B',
  },
];

export interface FlattenedPlanBatch {
  planId: string;
  brandId?: string;
  brandName?: string;
  brandLogoUrl?: string;
  subcategoryId: string;
  subcategoryName: string;
  subcollectionId: string;
  subcollectionName: string;
  subcollectionDescription: string;
  batch: CategoryPlanBatch;
  orderIndex: number;
}

export interface BatchPipelineItem {
  id: string;
  title: string;
  mpn: string;
  manufacturer: string;
  description: string;
  price?: number;
  costPrice?: number;
  costPriceUsd?: number;
  priceUsd?: number;
  currency?: string;
  imageUrl?: string;
  datasheetUrl?: string;
  source?: string;
  pipelineStage?: 'captured' | 'enriching' | 'review' | 'published';
  isAnalyzed?: boolean;
  status?: 'draft' | 'published' | 'quote_only';
  departmentId?: string;
  departmentName?: string;
  categoryId?: string;
  categoryName?: string;
  specs?: Record<string, string>;
  planId?: string;
  planBrand?: string;
  planSubcategory?: string;
  planSubcollection?: string;
  planBatchId?: string;
  planBatchTitle?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

const PLANS_COLLECTION = COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans';

export function makeScopedId(prefix: string, label: string, seed: string | number): string {
  const clean = (label || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return `${prefix}-${seed}${clean ? `-${clean}` : ''}`;
}

export function normalizeBrandKey(name: string): string {
  return (name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizePlanDoc(id: string, raw: Record<string, unknown>): AiCategoryPlan {
  const rawBrands = Array.isArray(raw.brands)
    ? (raw.brands as CategoryPlanBrand[])
    : [];

  const brands: CategoryPlanBrand[] = rawBrands.map((b, bIdx) => {
    const brandId = String(b.brandId || makeScopedId('brand', b.name || 'marca', bIdx + 1));
    const brandName = String(b.name || 'Marca');
    const subs = Array.isArray(b.subcategories) ? b.subcategories : [];

    return {
      brandId,
      name: brandName,
      ...(typeof b.logoUrl === 'string' && b.logoUrl.trim() ? { logoUrl: b.logoUrl.trim() } : {}),
      description: String(b.description || ''),
      estimatedTotal: Number(b.estimatedTotal) || 0,
      subcategories: subs.map((s) => ({
        ...s,
        brandId,
        brandName,
        subcollections: (Array.isArray(s.subcollections) ? s.subcollections : []).map((c) => ({
          ...c,
          batches: (Array.isArray(c.batches) ? c.batches : []).map((bt) => ({
            ...bt,
            brandId: bt.brandId || brandId,
            brandName: bt.brandName || brandName,
          })),
        })),
      })),
    };
  });

  const subcategories = Array.isArray(raw.subcategories)
    ? (raw.subcategories as CategoryPlanSubcategory[])
    : [];
  const computed = computePlanMetrics(subcategories, brands);

  return {
    id,
    departmentId: String(raw.departmentId || ''),
    departmentName: String(raw.departmentName || 'Departamento'),
    categoryId: String(raw.categoryId || ''),
    categoryName: String(raw.categoryName || 'Categoria'),
    refinementPrompt:
      typeof raw.refinementPrompt === 'string' && raw.refinementPrompt.trim()
        ? raw.refinementPrompt.trim()
        : undefined,
    modelUsed: String(raw.modelUsed || 'gemini-3.5-flash-lite'),
    marketNotes: String(raw.marketNotes || ''),
    estimatedTotalProducts: Number(raw.estimatedTotalProducts) || computed.plannedProductsCount,
    totalBrands:
      typeof raw.totalBrands === 'number' && raw.totalBrands > 0
        ? raw.totalBrands
        : computed.totalBrands,
    brandNames:
      Array.isArray(raw.brandNames) && raw.brandNames.length > 0
        ? raw.brandNames.map(String)
        : computed.brandNames,
    totalSubcategories:
      typeof raw.totalSubcategories === 'number'
        ? raw.totalSubcategories
        : computed.totalSubcategories,
    totalSubcollections:
      typeof raw.totalSubcollections === 'number'
        ? raw.totalSubcollections
        : computed.totalSubcollections,
    totalBatches:
      typeof raw.totalBatches === 'number' ? raw.totalBatches : computed.totalBatches,
    completedBatches:
      typeof raw.completedBatches === 'number'
        ? raw.completedBatches
        : computed.completedBatches,
    plannedProductsCount:
      typeof raw.plannedProductsCount === 'number'
        ? raw.plannedProductsCount
        : computed.plannedProductsCount,
    totalGeneratedProducts:
      typeof raw.totalGeneratedProducts === 'number'
        ? raw.totalGeneratedProducts
        : computed.totalGeneratedProducts,
    status: raw.status === 'completed' ? 'completed' : computed.status,
    brands: brands.length > 0 ? brands : undefined,
    subcategories,
    queueState:
      raw.queueState === 'running' ||
      raw.queueState === 'paused' ||
      raw.queueState === 'completed'
        ? (raw.queueState as PlanQueueState)
        : 'idle',
    queueScope:
      raw.queueScope === 'brand' || raw.queueScope === 'subcategory'
        ? (raw.queueScope as PlanQueueScope)
        : 'all',
    queueRunId: typeof raw.queueRunId === 'string' ? raw.queueRunId : undefined,
    queueModel: typeof raw.queueModel === 'string' ? raw.queueModel : undefined,
    queueBrandId: typeof raw.queueBrandId === 'string' ? raw.queueBrandId : undefined,
    queueSubcategoryId:
      typeof raw.queueSubcategoryId === 'string' ? raw.queueSubcategoryId : undefined,
    queueCurrentBatchId:
      typeof raw.queueCurrentBatchId === 'string' ? raw.queueCurrentBatchId : undefined,
    queueCurrentBatchTitle:
      typeof raw.queueCurrentBatchTitle === 'string' ? raw.queueCurrentBatchTitle : undefined,
    queueProcessedCount: Number(raw.queueProcessedCount) || 0,
    queueTotalCount: Number(raw.queueTotalCount) || 0,
    queueCreatedSkus: Number(raw.queueCreatedSkus) || 0,
    queueConsecutiveErrors: Number(raw.queueConsecutiveErrors) || 0,
    queueLastError: typeof raw.queueLastError === 'string' ? raw.queueLastError : undefined,
    queueLockUntilMs: Number(raw.queueLockUntilMs) || 0,
    queueUpdatedAtMs: Number(raw.queueUpdatedAtMs) || 0,
    queueStartedAtMs: Number(raw.queueStartedAtMs) || 0,
    queueLastBatchDurationMs: Number(raw.queueLastBatchDurationMs) || 0,
    queueAvgBatchDurationMs: Number(raw.queueAvgBatchDurationMs) || 0,
    strategicExpansionState:
      raw.strategicExpansionState === 'running' ||
      raw.strategicExpansionState === 'done' ||
      raw.strategicExpansionState === 'error'
        ? raw.strategicExpansionState
        : 'idle',
    strategicExpansionModel:
      typeof raw.strategicExpansionModel === 'string'
        ? raw.strategicExpansionModel
        : undefined,
    strategicExpansionStartedAtMs: Number(raw.strategicExpansionStartedAtMs) || 0,
    strategicExpansionFinishedAtMs: Number(raw.strategicExpansionFinishedAtMs) || 0,
    strategicExpansionLastCount: Number(raw.strategicExpansionLastCount) || 0,
    strategicExpansionError:
      typeof raw.strategicExpansionError === 'string'
        ? raw.strategicExpansionError
        : undefined,
    createdAtIso: String(raw.createdAtIso || new Date().toISOString()),
    updatedAtIso: String(raw.updatedAtIso || raw.createdAtIso || new Date().toISOString()),
  };
}

export async function loadCatalogBrands(): Promise<BrandCatalogOption[]> {
  try {
    const q = query(collection(db, COLLECTIONS.BRANDS || 'brands'), orderBy('name', 'asc'));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          name: String(data.name || '').trim(),
          slug: String(data.slug || d.id),
          logoUrl: typeof data.logoUrl === 'string' && data.logoUrl.trim() ? data.logoUrl.trim() : undefined,
          departmentIds: Array.isArray(data.departmentIds)
            ? data.departmentIds.map(String)
            : [],
          categoryIds: Array.isArray(data.categoryIds) ? data.categoryIds.map(String) : [],
          isFeatured: Boolean(data.isFeatured),
          isActive: data.isActive !== false,
        };
      })
      .filter((b) => b.name && b.isActive);
  } catch {
    return [];
  }
}

export async function loadBatchAiModels(): Promise<{
  models: PlanModelOption[];
  defaultModel: string;
}> {
  let defaultModel = 'gemini-3.5-flash-lite';
  let models: PlanModelOption[] = [...FALLBACK_GEMINI_MODELS];

  try {
    const [snap, catalogModels] = await Promise.all([
      getDoc(doc(db, 'settings', 'integrations')),
      fetchCatalogModelsForWorkType('gemini', 'conversations').catch(() => []),
    ]);

    if (snap.exists()) {
      const configured = (
        snap.data()?.ai?.gemini?.defaultModels?.products as string | undefined
      )?.trim();
      if (configured) {
        defaultModel = configured;
      }
    }

    if (catalogModels.length > 0) {
      models = catalogModels.map((m) => ({
        value: m.model,
        label: m.displayName || m.model,
        description: m.description || undefined,
      }));
    }

    if (!models.some((m) => m.value === defaultModel)) {
      models = [
        { value: defaultModel, label: defaultModel, description: 'Padrão configurado' },
        ...models,
      ];
    }
  } catch {
    // Keep fallback models silently
  }

  return { models, defaultModel };
}

/**
 * Replicação estrutural em código (economia de tokens):
 * Clona uma árvore modelo de Subcategorias → Subcoleções → Lotes para dentro
 * de cada Marca pai, garantindo IDs únicos escopados pela marca.
 */
export function expandTemplateAcrossBrands(
  brandsInput: Array<{
    brandId?: string;
    name: string;
    logoUrl?: string;
    description?: string;
    estimatedTotal?: number;
  }>,
  templateSubcategories: CategoryPlanSubcategory[],
  seedOffset = 0
): CategoryPlanBrand[] {
  let batchSeq = seedOffset;
  const seenBrandKeys = new Set<string>();
  const result: CategoryPlanBrand[] = [];

  for (let bIdx = 0; bIdx < brandsInput.length; bIdx++) {
    const rawBrand = brandsInput[bIdx];
    const cleanName = (rawBrand.name || '').trim();
    const normKey = normalizeBrandKey(cleanName);
    if (!cleanName || seenBrandKeys.has(normKey)) continue;
    seenBrandKeys.add(normKey);

    const brandIndex = result.length + 1;
    const brandId =
      rawBrand.brandId?.trim() || makeScopedId('brand', cleanName, `${brandIndex}-${seedOffset}`);
    const brandSlug = cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 8);

    const clonedSubs: CategoryPlanSubcategory[] = templateSubcategories.map((sub, sIdx) => {
      const subId = makeScopedId('sub', sub.name, `${brandSlug || brandIndex}-${sIdx + 1}`);
      const subcollections: CategoryPlanSubcollection[] = (sub.subcollections || []).map(
        (coll, cIdx) => {
          const collId = makeScopedId(
            'col',
            coll.name,
            `${brandSlug || brandIndex}-${sIdx + 1}-${cIdx + 1}`
          );
          const batches: CategoryPlanBatch[] = (coll.batches || []).map((bt) => {
            const currentSeq = ++batchSeq;
            const cleanKeywords = Array.isArray(bt.keywords) ? bt.keywords.filter(Boolean) : [];
            return {
              batchId: makeScopedId('lote', `${cleanName}-${bt.title}`, currentSeq),
              title: bt.title,
              description: bt.description || '',
              keywords: cleanKeywords,
              targetCount: Math.min(Math.max(Math.round(Number(bt.targetCount) || 30), 10), 30),
              generatedCount: 0,
              status: 'pending',
              pipelineIds: [],
              brandId,
              brandName: cleanName,
            };
          });

          return {
            subcollectionId: collId,
            name: coll.name,
            description: coll.description || '',
            batches,
          };
        }
      );

      const est = Math.max(
        Number(sub.estimatedTotal) || 0,
        subcollections.reduce(
          (acc, c) => acc + c.batches.reduce((bAcc, b) => bAcc + b.targetCount, 0),
          0
        )
      );

      return {
        subcategoryId: subId,
        brandId,
        brandName: cleanName,
        name: sub.name,
        description: sub.description || '',
        estimatedTotal: est,
        subcollections,
      };
    });

    const brandEstimated = Math.max(
      Number(rawBrand.estimatedTotal) || 0,
      clonedSubs.reduce((acc, s) => acc + (s.estimatedTotal || 0), 0)
    );

    result.push({
      brandId,
      name: cleanName,
      ...(rawBrand.logoUrl?.trim() ? { logoUrl: rawBrand.logoUrl.trim() } : {}),
      description: rawBrand.description?.trim() || `Linha completa ${cleanName} para a categoria.`,
      estimatedTotal: brandEstimated,
      subcategories: clonedSubs,
    });
  }

  return result;
}

export function flattenPlanBatches(plan: AiCategoryPlan): FlattenedPlanBatch[] {
  const result: FlattenedPlanBatch[] = [];
  let orderIndex = 0;

  if (Array.isArray(plan.brands) && plan.brands.length > 0) {
    for (const brand of plan.brands) {
      for (const sub of brand.subcategories || []) {
        for (const coll of sub.subcollections || []) {
          for (const batch of coll.batches || []) {
            result.push({
              planId: plan.id,
              brandId: brand.brandId,
              brandName: brand.name,
              brandLogoUrl: brand.logoUrl,
              subcategoryId: sub.subcategoryId,
              subcategoryName: sub.name,
              subcollectionId: coll.subcollectionId,
              subcollectionName: coll.name,
              subcollectionDescription: coll.description || '',
              batch,
              orderIndex: orderIndex++,
            });
          }
        }
      }
    }
    return result;
  }

  for (const sub of plan.subcategories || []) {
    for (const coll of sub.subcollections || []) {
      for (const batch of coll.batches || []) {
        result.push({
          planId: plan.id,
          brandId: sub.brandId || batch.brandId,
          brandName: sub.brandName || batch.brandName,
          subcategoryId: sub.subcategoryId,
          subcategoryName: sub.name,
          subcollectionId: coll.subcollectionId,
          subcollectionName: coll.name,
          subcollectionDescription: coll.description || '',
          batch,
          orderIndex: orderIndex++,
        });
      }
    }
  }

  return result;
}

export function findNextActionableBatch(plan: AiCategoryPlan): FlattenedPlanBatch | null {
  const flat = flattenPlanBatches(plan);
  return (
    flat.find((item) => item.batch.status === 'pending' || item.batch.status === 'error') || null
  );
}

async function persistPlanStructure(
  sourcePlan: AiCategoryPlan,
  nextBrands: CategoryPlanBrand[] | undefined,
  nextSubcategories: CategoryPlanSubcategory[]
): Promise<AiCategoryPlan> {
  const ref = doc(db, PLANS_COLLECTION, sourcePlan.id);
  const metrics = computePlanMetrics(nextSubcategories, nextBrands);
  const updatedAtIso = new Date().toISOString();

  const payload: Record<string, unknown> = {
    subcategories: nextSubcategories,
    ...metrics,
    updatedAtIso,
  };
  if (nextBrands && nextBrands.length > 0) {
    payload.brands = nextBrands;
  }

  await updateDoc(ref, payload);

  return {
    ...sourcePlan,
    ...(nextBrands && nextBrands.length > 0 ? { brands: nextBrands } : {}),
    subcategories: nextSubcategories,
    ...metrics,
    updatedAtIso,
  };
}

export async function mutatePlanBatch(
  plan: AiCategoryPlan,
  batchId: string,
  updater: (batch: CategoryPlanBatch) => CategoryPlanBatch
): Promise<AiCategoryPlan> {
  const ref = doc(db, PLANS_COLLECTION, plan.id);
  const freshSnap = await getDoc(ref);
  const sourcePlan = freshSnap.exists()
    ? normalizePlanDoc(freshSnap.id, freshSnap.data() as Record<string, unknown>)
    : plan;

  if (Array.isArray(sourcePlan.brands) && sourcePlan.brands.length > 0) {
    const updatedBrands: CategoryPlanBrand[] = sourcePlan.brands.map((brand) => ({
      ...brand,
      subcategories: (brand.subcategories || []).map((sub) => ({
        ...sub,
        subcollections: (sub.subcollections || []).map((coll) => ({
          ...coll,
          batches: (coll.batches || []).map((b) => (b.batchId === batchId ? updater(b) : b)),
        })),
      })),
    }));
    return persistPlanStructure(sourcePlan, updatedBrands, sourcePlan.subcategories || []);
  }

  const updatedSubcategories: CategoryPlanSubcategory[] = sourcePlan.subcategories.map((sub) => ({
    ...sub,
    subcollections: sub.subcollections.map((coll) => ({
      ...coll,
      batches: coll.batches.map((b) => (b.batchId === batchId ? updater(b) : b)),
    })),
  }));

  return persistPlanStructure(sourcePlan, undefined, updatedSubcategories);
}

export function getTemplateSubcategoriesFromPlan(
  plan: AiCategoryPlan
): CategoryPlanSubcategory[] {
  const baseSubs =
    Array.isArray(plan.brands) && plan.brands.length > 0
      ? plan.brands[0]?.subcategories || []
      : plan.subcategories || [];

  if (baseSubs.length > 0) {
    return baseSubs.map((s) => ({
      subcategoryId: s.subcategoryId,
      name: s.name,
      description: s.description || '',
      estimatedTotal: s.estimatedTotal || 20,
      subcollections: (s.subcollections || []).map((c) => ({
        subcollectionId: c.subcollectionId,
        name: c.name,
        description: c.description || '',
        batches: (c.batches || []).map((b) => ({
          batchId: b.batchId,
          title: b.title,
          description: b.description || '',
          keywords: Array.isArray(b.keywords) ? b.keywords : [],
          targetCount: b.targetCount || 30,
          generatedCount: 0,
          status: 'pending',
          pipelineIds: [],
        })),
      })),
    }));
  }

  return [
    {
      subcategoryId: 'sub-linha-principal',
      name: `Linha Principal — ${plan.categoryName}`,
      description: 'Subcategoria base criada automaticamente',
      estimatedTotal: 20,
      subcollections: [
        {
          subcollectionId: 'col-modelos-comerciais',
          name: 'Modelos Comerciais Padrão',
          description: 'Itens mais demandados da linha',
          batches: [
            {
              batchId: 'lote-inicial',
              title: `Catálogo Inicial — ${plan.categoryName}`,
              description: 'Seleção inicial de SKUs comerciais',
              keywords: [plan.categoryName],
              targetCount: 30,
              generatedCount: 0,
              status: 'pending',
              pipelineIds: [],
            },
          ],
        },
      ],
    },
  ];
}

export async function extendPlanWithBrandsInCode(
  plan: AiCategoryPlan,
  newBrandsInput: Array<{ brandId?: string; name: string; logoUrl?: string; description?: string }>
): Promise<{ addedBrandsCount: number; updatedPlan: AiCategoryPlan }> {
  const ref = doc(db, PLANS_COLLECTION, plan.id);
  const freshSnap = await getDoc(ref);
  const sourcePlan = freshSnap.exists()
    ? normalizePlanDoc(freshSnap.id, freshSnap.data() as Record<string, unknown>)
    : plan;

  const currentBrands: CategoryPlanBrand[] = Array.isArray(sourcePlan.brands)
    ? [...sourcePlan.brands]
    : [];

  // Caso o plano seja legado (3 níveis) e já possua progresso/lotes executados,
  // preserva os lotes antigos sob uma marca agrupadora para nunca perder progresso.
  if (currentBrands.length === 0 && (sourcePlan.subcategories || []).length > 0) {
    const legacyHasProgress = resolvePlanSubcategories(sourcePlan.subcategories).some((s) =>
      s.subcollections.some((c) =>
        c.batches.some((b) => b.status !== 'pending' || (b.generatedCount || 0) > 0)
      )
    );
    if (legacyHasProgress) {
      currentBrands.push({
        brandId: 'brand-legado-geral',
        name: 'Estrutura Original (Sem Marca)',
        description: 'Lotes herdados do planejamento anterior à organização por marcas.',
        estimatedTotal: sourcePlan.plannedProductsCount || 0,
        subcategories: sourcePlan.subcategories,
      });
    }
  }

  const existingKeys = new Set(currentBrands.map((b) => normalizeBrandKey(b.name)));
  const uniqueToAdd = newBrandsInput.filter((b) => {
    const key = normalizeBrandKey(b.name);
    if (!key || existingKeys.has(key)) return false;
    existingKeys.add(key);
    return true;
  });

  if (uniqueToAdd.length === 0) {
    return { addedBrandsCount: 0, updatedPlan: sourcePlan };
  }

  const templateSubs = getTemplateSubcategoriesFromPlan(sourcePlan);
  const existingBatchTotal = currentBrands.reduce(
    (acc, br) =>
      acc +
      br.subcategories.reduce(
        (sAcc, s) => sAcc + s.subcollections.reduce((cAcc, c) => cAcc + c.batches.length, 0),
        0
      ),
    0
  );

  const generatedNewBrands = expandTemplateAcrossBrands(
    uniqueToAdd,
    templateSubs,
    existingBatchTotal + Date.now() % 1000
  );

  const nextBrands = [...currentBrands, ...generatedNewBrands];
  const updatedPlan = await persistPlanStructure(sourcePlan, nextBrands, []);

  return { addedBrandsCount: generatedNewBrands.length, updatedPlan };
}

export async function addManualSubcategoryToBrand(
  plan: AiCategoryPlan,
  params: {
    brandId: string;
    name: string;
    description?: string;
    initialSubcollectionName: string;
    batchTitle?: string;
    keywords?: string[];
    targetCount?: number;
  }
): Promise<AiCategoryPlan> {
  const ref = doc(db, PLANS_COLLECTION, plan.id);
  const freshSnap = await getDoc(ref);
  const sourcePlan = freshSnap.exists()
    ? normalizePlanDoc(freshSnap.id, freshSnap.data() as Record<string, unknown>)
    : plan;

  const stamp = Date.now().toString(36);
  const count = Math.min(Math.max(Math.round(params.targetCount || 30), 10), 30);
  const subName = params.name.trim();
  const collName = params.initialSubcollectionName.trim() || `${subName} — Padrão`;
  const targetBatchTitle = params.batchTitle?.trim() || `${collName} (Lote 1)`;

  const makeNewSub = (brandId?: string, brandName?: string): CategoryPlanSubcategory => ({
    subcategoryId: makeScopedId('sub', subName, stamp),
    brandId,
    brandName,
    name: subName,
    description: params.description?.trim() || '',
    estimatedTotal: count,
    subcollections: [
      {
        subcollectionId: makeScopedId('col', collName, stamp),
        name: collName,
        description: '',
        batches: [
          {
            batchId: makeScopedId('lote', targetBatchTitle, stamp),
            brandId,
            brandName,
            title: targetBatchTitle,
            description: '',
            keywords: (params.keywords || []).filter(Boolean),
            targetCount: count,
            generatedCount: 0,
            status: 'pending',
            pipelineIds: [],
          },
        ],
      },
    ],
  });

  if (Array.isArray(sourcePlan.brands) && sourcePlan.brands.length > 0) {
    const nextBrands = sourcePlan.brands.map((brand) =>
      brand.brandId === params.brandId
        ? {
            ...brand,
            subcategories: [...brand.subcategories, makeNewSub(brand.brandId, brand.name)],
          }
        : brand
    );
    return persistPlanStructure(sourcePlan, nextBrands, sourcePlan.subcategories || []);
  }

  const nextSubs = [...sourcePlan.subcategories, makeNewSub()];
  return persistPlanStructure(sourcePlan, undefined, nextSubs);
}

export async function addManualSubcollectionToSubcategory(
  plan: AiCategoryPlan,
  params: {
    brandId?: string;
    subcategoryId: string;
    name: string;
    description?: string;
    batchTitle?: string;
    keywords?: string[];
    targetCount?: number;
  }
): Promise<AiCategoryPlan> {
  const ref = doc(db, PLANS_COLLECTION, plan.id);
  const freshSnap = await getDoc(ref);
  const sourcePlan = freshSnap.exists()
    ? normalizePlanDoc(freshSnap.id, freshSnap.data() as Record<string, unknown>)
    : plan;

  const stamp = Date.now().toString(36);
  const count = Math.min(Math.max(Math.round(params.targetCount || 30), 10), 30);
  const collName = params.name.trim();
  const targetBatchTitle = params.batchTitle?.trim() || `${collName} (Lote 1)`;

  const makeNewColl = (brandId?: string, brandName?: string): CategoryPlanSubcollection => ({
    subcollectionId: makeScopedId('col', collName, stamp),
    name: collName,
    description: params.description?.trim() || '',
    batches: [
      {
        batchId: makeScopedId('lote', targetBatchTitle, stamp),
        brandId,
        brandName,
        title: targetBatchTitle,
        description: '',
        keywords: (params.keywords || []).filter(Boolean),
        targetCount: count,
        generatedCount: 0,
        status: 'pending',
        pipelineIds: [],
      },
    ],
  });

  if (Array.isArray(sourcePlan.brands) && sourcePlan.brands.length > 0) {
    const nextBrands = sourcePlan.brands.map((brand) => {
      if (params.brandId && brand.brandId !== params.brandId) return brand;
      return {
        ...brand,
        subcategories: brand.subcategories.map((sub) =>
          sub.subcategoryId === params.subcategoryId
            ? {
                ...sub,
                subcollections: [...sub.subcollections, makeNewColl(brand.brandId, brand.name)],
              }
            : sub
        ),
      };
    });
    return persistPlanStructure(sourcePlan, nextBrands, sourcePlan.subcategories || []);
  }

  const nextSubs = sourcePlan.subcategories.map((sub) =>
    sub.subcategoryId === params.subcategoryId
      ? {
          ...sub,
          subcollections: [...sub.subcollections, makeNewColl(sub.brandId, sub.brandName)],
        }
      : sub
  );
  return persistPlanStructure(sourcePlan, undefined, nextSubs);
}

export async function updateBatchTargetCount(
  plan: AiCategoryPlan,
  batchId: string,
  nextCount: number
): Promise<AiCategoryPlan> {
  const clamped = Math.min(Math.max(Math.round(nextCount) || 30, 10), 30);
  return mutatePlanBatch(plan, batchId, (b) => ({
    ...b,
    targetCount: clamped,
  }));
}

export async function toggleBatchManualStatus(
  plan: AiCategoryPlan,
  batch: CategoryPlanBatch
): Promise<{ nextStatus: CategoryPlanBatch['status']; updatedPlan: AiCategoryPlan }> {
  const nextStatus: CategoryPlanBatch['status'] =
    batch.status === 'completed'
      ? batch.generatedCount > 0
        ? 'generated'
        : 'pending'
      : 'completed';

  const updatedPlan = await mutatePlanBatch(plan, batch.batchId, (b) => ({
    ...b,
    status: nextStatus,
  }));

  return { nextStatus, updatedPlan };
}

export interface ExecuteBatchParams {
  plan: AiCategoryPlan;
  brandName?: string;
  subcategoryName: string;
  subcollectionName: string;
  batch: CategoryPlanBatch;
  model: string;
  existingMpns: Set<string>;
}

export interface ExecuteBatchResult {
  ok: boolean;
  createdCount: number;
  skippedCount: number;
  createdMpns: string[];
  updatedPlan: AiCategoryPlan;
  errorMessage?: string;
}

export async function executeCategoryPlanBatch({
  plan,
  brandName,
  subcategoryName,
  subcollectionName,
  batch,
  model,
  existingMpns,
}: ExecuteBatchParams): Promise<ExecuteBatchResult> {
  const resolvedBrand = (brandName || batch.brandName || '').trim();

  let workingPlan = await mutatePlanBatch(plan, batch.batchId, (b) => {
    const cleaned = { ...b, status: 'generating' as const };
    delete cleaned.lastError;
    return cleaned;
  });

  try {
    const res = await fetch('/api/catalogo/ai-bulk-generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        departmentName: plan.departmentName,
        categoryName: plan.categoryName,
        brandName: resolvedBrand || undefined,
        subcategoryName,
        subcollectionName,
        batchTitle: batch.title,
        keywords: batch.keywords,
        count: batch.targetCount,
        existingMpns: Array.from(existingMpns).slice(-250),
        model,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Falha ao gerar SKUs do lote via IA');
    }

    const generatedList = Array.isArray(data.products) ? data.products : [];
    const createdIds: string[] = [];
    const createdMpns: string[] = [];
    let skipped = 0;

    for (const item of generatedList) {
      const mpn = String(item.mpn || '').trim();
      const normMpn = mpn.toLowerCase();
      if (!mpn || existingMpns.has(normMpn)) {
        skipped += 1;
        continue;
      }

      const nowMs = Date.now();
      const docRef = await addDoc(collection(db, 'import_pipeline'), {
        title: String(item.title || mpn).trim(),
        mpn,
        manufacturer: String(item.manufacturer || resolvedBrand || 'INCOMTEC').trim(),
        description: String(item.description || '').trim(),
        price: Number(item.price) || 0,
        costPrice: Number(item.costPrice) || 0,
        costPriceUsd: Number(item.costPriceUsd || item.priceUsd) || 0,
        priceUsd: Number(item.costPriceUsd || item.priceUsd) || 0,
        currency: 'BRL',
        imageUrl: String(item.imageUrl || '').trim(),
        isFallbackImage: Boolean(item.isFallbackImage),
        datasheetUrl: String(item.datasheetUrl || '').trim(),
        source: 'gemini',
        engineMode: 'ai',
        // Regra operacional: novos itens gerados por IA sempre entram como rascunho pendente
        pipelineStage: 'captured',
        isAnalyzed: false,
        status: 'draft',
        departmentId: plan.departmentId,
        departmentName: plan.departmentName,
        categoryId: plan.categoryId,
        categoryName: plan.categoryName,
        specs: item.specs && typeof item.specs === 'object' ? item.specs : {},
        planId: plan.id,
        ...(resolvedBrand ? { planBrand: resolvedBrand } : {}),
        planSubcategory: subcategoryName,
        planSubcollection: subcollectionName,
        planBatchId: batch.batchId,
        planBatchTitle: batch.title,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      createdIds.push(docRef.id);
      createdMpns.push(normMpn);
      existingMpns.add(normMpn);
    }

    workingPlan = await mutatePlanBatch(workingPlan, batch.batchId, (b) => {
      const next = {
        ...b,
        status: 'generated' as const,
        generatedCount: (b.generatedCount || 0) + createdIds.length,
        pipelineIds: [...(b.pipelineIds || []), ...createdIds],
        lastGeneratedAt: new Date().toISOString(),
      };
      delete next.lastError;
      return next;
    });

    return {
      ok: true,
      createdCount: createdIds.length,
      skippedCount: skipped,
      createdMpns,
      updatedPlan: workingPlan,
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Erro ao executar lote';
    workingPlan = await mutatePlanBatch(workingPlan, batch.batchId, (b) => ({
      ...b,
      status: 'error',
      lastError: errorMessage,
    }));

    return {
      ok: false,
      createdCount: 0,
      skippedCount: 0,
      createdMpns: [],
      updatedPlan: workingPlan,
      errorMessage,
    };
  }
}

export async function deleteCategoryPlan(planId: string): Promise<void> {
  await deleteDoc(doc(db, PLANS_COLLECTION, planId));
}
