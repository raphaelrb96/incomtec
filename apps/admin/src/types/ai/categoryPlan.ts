export type CategoryPlanBatchStatus =
  | 'pending'
  | 'generating'
  | 'generated'
  | 'completed'
  | 'error';

export interface CategoryPlanBatch {
  batchId: string;
  title: string;
  description?: string;
  keywords: string[];
  targetCount: number; // 10 a 30 SKUs por lote
  generatedCount: number;
  status: CategoryPlanBatchStatus;
  pipelineIds: string[];
  brandId?: string;
  brandName?: string;
  lastError?: string;
  lastGeneratedAt?: string;
}

export interface CategoryPlanSubcollection {
  subcollectionId: string;
  name: string;
  description: string;
  batches: CategoryPlanBatch[];
}

export interface CategoryPlanSubcategory {
  subcategoryId: string;
  name: string;
  description: string;
  estimatedTotal: number;
  brandId?: string;
  brandName?: string;
  subcollections: CategoryPlanSubcollection[];
}

export interface CategoryPlanBrand {
  brandId: string;
  name: string;
  description: string;
  estimatedTotal: number;
  subcategories: CategoryPlanSubcategory[];
}

export interface AiCategoryPlan {
  id: string;
  departmentId: string;
  departmentName: string;
  categoryId: string;
  categoryName: string;
  refinementPrompt?: string;
  modelUsed?: string;
  marketNotes?: string;
  estimatedTotalProducts: number;
  totalBrands?: number;
  brandNames?: string[];
  totalSubcategories: number;
  totalSubcollections: number;
  totalBatches: number;
  completedBatches: number;
  plannedProductsCount: number;
  totalGeneratedProducts: number;
  status: 'active' | 'completed';
  brands?: CategoryPlanBrand[];
  subcategories: CategoryPlanSubcategory[];
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface PlanBatchBreakdown {
  totalBatches: number;
  pendingBatches: number;
  generatingBatches: number;
  generatedBatches: number;
  completedBatches: number;
  errorBatches: number;
}

export function resolvePlanSubcategories(
  subcategories: CategoryPlanSubcategory[],
  brands?: CategoryPlanBrand[]
): CategoryPlanSubcategory[] {
  if (Array.isArray(brands) && brands.length > 0) {
    return brands.flatMap((brand) =>
      (Array.isArray(brand.subcategories) ? brand.subcategories : []).map((sub) => ({
        ...sub,
        brandId: sub.brandId || brand.brandId,
        brandName: sub.brandName || brand.name,
      }))
    );
  }
  return Array.isArray(subcategories) ? subcategories : [];
}

export function computeBatchBreakdown(
  subcategories: CategoryPlanSubcategory[],
  brands?: CategoryPlanBrand[]
): PlanBatchBreakdown {
  const effectiveSubcategories = resolvePlanSubcategories(subcategories, brands);
  let totalBatches = 0;
  let pendingBatches = 0;
  let generatingBatches = 0;
  let generatedBatches = 0;
  let completedBatches = 0;
  let errorBatches = 0;

  for (const sub of effectiveSubcategories) {
    const colls = Array.isArray(sub.subcollections) ? sub.subcollections : [];
    for (const coll of colls) {
      const batches = Array.isArray(coll.batches) ? coll.batches : [];
      totalBatches += batches.length;
      for (const batch of batches) {
        if (batch.status === 'pending') pendingBatches += 1;
        else if (batch.status === 'generating') generatingBatches += 1;
        else if (batch.status === 'generated') generatedBatches += 1;
        else if (batch.status === 'completed') completedBatches += 1;
        else if (batch.status === 'error') errorBatches += 1;
      }
    }
  }

  return {
    totalBatches,
    pendingBatches,
    generatingBatches,
    generatedBatches,
    completedBatches,
    errorBatches,
  };
}

export function computePlanMetrics(
  subcategories: CategoryPlanSubcategory[],
  brands?: CategoryPlanBrand[]
) {
  const effectiveBrands = Array.isArray(brands) ? brands : [];
  const effectiveSubcategories = resolvePlanSubcategories(subcategories, effectiveBrands);
  let totalSubcollections = 0;
  let totalBatches = 0;
  let completedBatches = 0;
  let plannedProductsCount = 0;
  let totalGeneratedProducts = 0;

  for (const sub of effectiveSubcategories) {
    const colls = Array.isArray(sub.subcollections) ? sub.subcollections : [];
    totalSubcollections += colls.length;
    for (const coll of colls) {
      const batches = Array.isArray(coll.batches) ? coll.batches : [];
      totalBatches += batches.length;
      for (const batch of batches) {
        plannedProductsCount += Number(batch.targetCount) || 0;
        totalGeneratedProducts += Number(batch.generatedCount) || 0;
        if (batch.status === 'generated' || batch.status === 'completed') {
          completedBatches += 1;
        }
      }
    }
  }

  return {
    totalBrands: effectiveBrands.length,
    brandNames: effectiveBrands.map((b) => b.name).filter(Boolean),
    totalSubcategories: effectiveSubcategories.length,
    totalSubcollections,
    totalBatches,
    completedBatches,
    plannedProductsCount,
    totalGeneratedProducts,
    status:
      totalBatches > 0 && completedBatches >= totalBatches
        ? ('completed' as const)
        : ('active' as const),
  };
}
