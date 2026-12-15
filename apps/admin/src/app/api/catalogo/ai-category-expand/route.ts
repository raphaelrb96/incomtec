import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { generateBulkProductsWithAi } from '@/lib/catalog/aiBulkGenerateServer';
import { verifyQueueStepToken } from '@/lib/catalog/queueAuthServer';
import { normalizeMpnKey } from '@/lib/catalog/dedupeKeys';
import {
  computePlanMetrics,
  type CategoryPlanBatch,
  type CategoryPlanBrand,
  type CategoryPlanSubcategory,
} from '@/types/ai/categoryPlan';

const PLANS_COLLECTION = COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans';

async function verifyBearerUser(req: Request): Promise<string | null> {
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;

  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    return decoded.uid;
  } catch {
    return null;
  }
}

interface BatchTargetCandidate {
  brandName?: string;
  subcategoryName: string;
  subcollectionName: string;
  batch: CategoryPlanBatch;
}

function norm(value?: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function collectSubcategoryCandidates(
  brands: CategoryPlanBrand[],
  subcategories: CategoryPlanSubcategory[],
  targetSubcategoryName: string,
  brandFilter: string
): BatchTargetCandidate[] {
  const targetNorm = norm(targetSubcategoryName);
  const brandNorm = norm(brandFilter);
  const candidates: BatchTargetCandidate[] = [];

  if (brands.length > 0) {
    for (const br of brands) {
      if (brandNorm && norm(br.name) !== brandNorm) continue;
      for (const sub of br.subcategories || []) {
        if (norm(sub.name) !== targetNorm) continue;
        for (const coll of sub.subcollections || []) {
          for (const bt of coll.batches || []) {
            candidates.push({
              brandName: br.name,
              subcategoryName: sub.name,
              subcollectionName: coll.name,
              batch: bt,
            });
          }
        }
      }
    }
    return candidates;
  }

  for (const sub of subcategories) {
    if (norm(sub.name) !== targetNorm) continue;
    for (const coll of sub.subcollections || []) {
      for (const bt of coll.batches || []) {
        candidates.push({
          subcategoryName: sub.name,
          subcollectionName: coll.name,
          batch: bt,
        });
      }
    }
  }
  return candidates;
}

function findBestCandidate(
  candidates: BatchTargetCandidate[],
  manufacturer: string,
  matchedSubcollection?: string
): BatchTargetCandidate | null {
  if (candidates.length === 0) return null;

  const mfgNorm = norm(manufacturer);
  const subcollNorm = norm(matchedSubcollection);

  const scoreCandidate = (c: BatchTargetCandidate): number => {
    let score = 0;
    const cSub = norm(c.subcollectionName);
    const cBrand = norm(c.brandName);

    if (subcollNorm) {
      if (cSub === subcollNorm) score += 100;
      else if (cSub.includes(subcollNorm) || subcollNorm.includes(cSub)) score += 60;
    }

    if (mfgNorm && cBrand) {
      if (cBrand === mfgNorm || cBrand.includes(mfgNorm) || mfgNorm.includes(cBrand)) {
        score += 40;
      }
    }

    if (c.batch.status === 'pending') score += 10;
    return score;
  };

  let best = candidates[0];
  let bestScore = scoreCandidate(best);
  for (let i = 1; i < candidates.length; i++) {
    const sc = scoreCandidate(candidates[i]);
    if (sc > bestScore) {
      bestScore = sc;
      best = candidates[i];
    }
  }
  return best;
}

export async function POST(req: Request) {
  let strategicPlanRef: FirebaseFirestore.DocumentReference | null = null;
  try {
    const uid = await verifyBearerUser(req);
    const body = (await req.json()) as {
      planId?: string;
      mode?: 'single' | 'strategic_category';
      subcategoryName?: string;
      subcategoryNames?: string[];
      brandName?: string;
      count?: number;
      model?: string;
      internalRunId?: string;
    };

    const planId = String(body.planId || '').trim();
    const internalRunId = String(body.internalRunId || '').trim();
    const internalToken = req.headers.get('x-queue-token');
    const isInternalAuthorized =
      Boolean(planId && internalRunId) &&
      verifyQueueStepToken(planId, internalRunId, internalToken);

    if (!uid && !isInternalAuthorized) {
      return NextResponse.json(
        { error: 'Sessão não autenticada para executar a expansão de categoria.' },
        { status: 401 }
      );
    }
    const isStrategicCategory =
      body.mode === 'strategic_category' ||
      (Array.isArray(body.subcategoryNames) && body.subcategoryNames.length > 0);
    const subcategoryNamesList = Array.isArray(body.subcategoryNames)
      ? body.subcategoryNames.map((s) => String(s || '').trim()).filter(Boolean)
      : [];
    const subcategoryName = String(body.subcategoryName || subcategoryNamesList[0] || '').trim();
    const brandName = String(body.brandName || '').trim();
    const count = isStrategicCategory
      ? 40
      : Math.min(Math.max(Number(body.count) || 3, 1), 10);
    const model = String(body.model || 'gemini-3.5-flash-lite').trim();

    if (!planId || (!subcategoryName && subcategoryNamesList.length === 0)) {
      return NextResponse.json(
        { error: 'planId e subcategoryName são obrigatórios.' },
        { status: 400 }
      );
    }

    const adminDb = getAdminDb();
    const planRef = adminDb.collection(PLANS_COLLECTION).doc(planId);
    const planSnap = await planRef.get();

    if (!planSnap.exists) {
      return NextResponse.json(
        { error: 'Planejamento não encontrado.' },
        { status: 404 }
      );
    }

    const planData = (planSnap.data() || {}) as Record<string, unknown>;
    const departmentId = String(planData.departmentId || '');
    const departmentName = String(planData.departmentName || 'Departamento');
    const categoryId = String(planData.categoryId || '');
    const categoryName = String(planData.categoryName || 'Categoria');
    const planBrandNames = Array.isArray(planData.brandNames)
      ? planData.brandNames.map((b) => String(b || '').trim()).filter(Boolean)
      : [];

    const rawBrands = Array.isArray(planData.brands)
      ? (planData.brands as CategoryPlanBrand[])
      : [];
    const rawSubcategories = Array.isArray(planData.subcategories)
      ? (planData.subcategories as CategoryPlanSubcategory[])
      : [];

    const targetSubs =
      subcategoryNamesList.length > 0 ? subcategoryNamesList : [subcategoryName];
    const candidates = targetSubs.flatMap((sub) =>
      collectSubcategoryCandidates(rawBrands, rawSubcategories, sub, brandName)
    );
    const availableSubcollections = Array.from(
      new Set(candidates.map((c) => c.subcollectionName).filter(Boolean))
    );

    // Coleta MPNs canônicos existentes para impedir duplicidade no catálogo e na esteira
    const existingMpns = new Set<string>();
    const [prodSnap, pipeSnap] = await Promise.all([
      adminDb.collection('products').select('mpn', 'sku').get(),
      adminDb.collection('import_pipeline').select('mpn').get(),
    ]);
    prodSnap.forEach((d) => {
      const m1 = normalizeMpnKey(String(d.get('mpn') || ''));
      const m2 = normalizeMpnKey(String(d.get('sku') || ''));
      if (m1) existingMpns.add(m1);
      if (m2) existingMpns.add(m2);
    });
    pipeSnap.forEach((d) => {
      const m = normalizeMpnKey(String(d.get('mpn') || ''));
      if (m) existingMpns.add(m);
    });

    if (isStrategicCategory) {
      strategicPlanRef = planRef;
      await planRef.update({
        strategicExpansionState: 'running',
        strategicExpansionModel: model,
        strategicExpansionStartedAtMs: Date.now(),
        strategicExpansionError: '',
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    const keywords = [
      categoryName,
      'best sellers líderes de mercado',
      'maior giro B2B industrial',
      ...(brandName ? [brandName] : planBrandNames.slice(0, 8)),
    ].filter(Boolean);

    const products = await generateBulkProductsWithAi({
      departmentName,
      categoryName,
      brandName: brandName || undefined,
      subcategoryName: isStrategicCategory
        ? `Qualquer uma das subcategorias da categoria ${categoryName}: ${targetSubs.slice(0, 12).join(', ')}`
        : targetSubs.join(', '),
      subcollectionName: isStrategicCategory
        ? 'Best Sellers (Importação Estratégica · 20 a 40 produtos com imagem real)'
        : availableSubcollections.length > 0
          ? `Encaixe Raso (${availableSubcollections.slice(0, 5).join(', ')})`
          : 'Top Produtos (Expansão em Largura)',
      batchTitle: isStrategicCategory
        ? `Best Sellers · ${categoryName}`
        : `Top ${count} · ${subcategoryName}`,
      keywords,
      availableSubcollections: availableSubcollections.slice(0, 20),
      count,
      requireRealImage: true,
      existingMpns: Array.from(existingMpns).slice(-250),
      model,
    });

    const writeBatch = adminDb.batch();
    const createdIds: string[] = [];
    const fittedSubcollectionsSet = new Set<string>();
    const createdAtMs = Date.now();
    let skippedDuplicates = 0;

    // Agrupa IDs criados por batchId para atualizar os lotes mapeados no planejamento
    const addedIdsByBatchId = new Map<string, string[]>();

    for (const item of products) {
      const mpn = String(item.mpn || '').trim();
      const normMpn = normalizeMpnKey(mpn);
      if (!mpn || !normMpn || existingMpns.has(normMpn)) {
        skippedDuplicates += 1;
        continue;
      }

      existingMpns.add(normMpn);
      // ID determinístico por MPN canônico impede duplicação mesmo sob concorrência
      const docRef = adminDb.collection('import_pipeline').doc(`pipe_${normMpn.slice(0, 80)}`);
      createdIds.push(docRef.id);

      const matched = findBestCandidate(
        candidates,
        String(item.manufacturer || brandName || ''),
        item.matchedSubcollection
      );

      const resolvedSubcategory = matched?.subcategoryName || targetSubs[0] || subcategoryName;
      const resolvedSubcollection =
        matched?.subcollectionName ||
        item.matchedSubcollection?.trim() ||
        'Encaixe Raso (Subcategoria)';
      const resolvedBrand =
        matched?.brandName || brandName || String(item.manufacturer || '').trim() || undefined;
      const resolvedBatchId = matched?.batch.batchId;
      const resolvedBatchTitle =
        matched?.batch.title ||
        (isStrategicCategory
          ? `Best Sellers · ${categoryName}`
          : `Top ${count} · ${resolvedSubcategory}`);

      fittedSubcollectionsSet.add(resolvedSubcollection);

      if (resolvedBatchId) {
        const list = addedIdsByBatchId.get(resolvedBatchId) || [];
        list.push(docRef.id);
        addedIdsByBatchId.set(resolvedBatchId, list);
      }

      writeBatch.set(docRef, {
        title: String(item.title || mpn).trim(),
        mpn,
        manufacturer: String(item.manufacturer || resolvedBrand || 'INCOMTEC').trim(),
        description: String(item.description || '').trim(),
        price: Number(item.price) || 0,
        ...(typeof item.costPrice === 'number' ? { costPrice: item.costPrice } : {}),
        ...(typeof item.costPriceUsd === 'number'
          ? { costPriceUsd: item.costPriceUsd }
          : {}),
        priceUsd: Number(item.priceUsd) || 0,
        currency: 'BRL',
        imageUrl: String(item.imageUrl || '').trim(),
        ...(typeof item.isFallbackImage === 'boolean'
          ? { isFallbackImage: item.isFallbackImage }
          : {}),
        datasheetUrl: String(item.datasheetUrl || '').trim(),
        source: 'gemini',
        engineMode: 'ai',
        // Regra operacional: novos itens gerados por IA sempre entram como rascunho pendente
        pipelineStage: 'captured',
        isAnalyzed: false,
        status: 'draft',
        departmentId,
        departmentName,
        categoryId,
        categoryName,
        specs: item.specs && typeof item.specs === 'object' ? item.specs : {},
        planId,
        ...(resolvedBrand ? { planBrand: resolvedBrand } : {}),
        planSubcategory: resolvedSubcategory,
        planSubcollection: resolvedSubcollection,
        ...(resolvedBatchId ? { planBatchId: resolvedBatchId } : {}),
        planBatchTitle: resolvedBatchTitle,
        expansionMode: 'shallow_fit',
        createdAtMs,
        updatedAtMs: createdAtMs,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    if (createdIds.length > 0) {
      const nowIso = new Date().toISOString();
      const applyBatchPatch = (bt: CategoryPlanBatch): CategoryPlanBatch => {
        const added = addedIdsByBatchId.get(bt.batchId);
        if (!added || added.length === 0) return bt;
        const mergedIds = Array.from(new Set([...(bt.pipelineIds || []), ...added]));
        return {
          ...bt,
          pipelineIds: mergedIds,
          generatedCount: Math.max(bt.generatedCount || 0, mergedIds.length),
          status: bt.status === 'completed' ? 'completed' : 'generated',
          lastGeneratedAt: nowIso,
        };
      };

      const nextBrands: CategoryPlanBrand[] =
        rawBrands.length > 0
          ? rawBrands.map((br) => ({
              ...br,
              subcategories: (br.subcategories || []).map((sub) => ({
                ...sub,
                subcollections: (sub.subcollections || []).map((coll) => ({
                  ...coll,
                  batches: (coll.batches || []).map(applyBatchPatch),
                })),
              })),
            }))
          : [];

      const nextSubcategories: CategoryPlanSubcategory[] =
        rawBrands.length === 0
          ? rawSubcategories.map((sub) => ({
              ...sub,
              subcollections: (sub.subcollections || []).map((coll) => ({
                ...coll,
                batches: (coll.batches || []).map(applyBatchPatch),
              })),
            }))
          : rawSubcategories;

      const metrics = computePlanMetrics(nextSubcategories, nextBrands);

      writeBatch.update(planRef, {
        ...(nextBrands.length > 0 ? { brands: nextBrands } : {}),
        ...(rawBrands.length === 0 ? { subcategories: nextSubcategories } : {}),
        totalSubcategories: metrics.totalSubcategories,
        totalSubcollections: metrics.totalSubcollections,
        totalBatches: metrics.totalBatches,
        completedBatches: metrics.completedBatches,
        plannedProductsCount: metrics.plannedProductsCount,
        totalGeneratedProducts: metrics.totalGeneratedProducts,
        status: metrics.status,
        ...(isStrategicCategory
          ? {
              strategicExpansionState: 'done',
              strategicExpansionFinishedAtMs: Date.now(),
              strategicExpansionLastCount: createdIds.length,
            }
          : {}),
        updatedAt: FieldValue.serverTimestamp(),
      });

      await writeBatch.commit();
    } else if (strategicPlanRef) {
      await strategicPlanRef.update({
        strategicExpansionState: 'done',
        strategicExpansionFinishedAtMs: Date.now(),
        strategicExpansionLastCount: createdIds.length,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return NextResponse.json({
      ok: true,
      subcategoryName,
      createdCount: createdIds.length,
      createdIds,
      fittedSubcollections: Array.from(fittedSubcollectionsSet),
      skippedDuplicates,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erro ao executar expansão da categoria';
    if (strategicPlanRef) {
      await strategicPlanRef
        .update({
          strategicExpansionState: 'error',
          strategicExpansionError: message,
          strategicExpansionFinishedAtMs: Date.now(),
          updatedAt: FieldValue.serverTimestamp(),
        })
        .catch(() => {});
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
