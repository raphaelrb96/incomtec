import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { applyLedgerDeltaServer } from '@/lib/ledger/ledgerServer';
import { generateBulkProductsWithAi } from '@/lib/catalog/aiBulkGenerateServer';
import { normalizeMpnKey } from '@/lib/catalog/dedupeKeys';
import {
  dispatchNextQueueStep,
  resolveOriginFromRequest,
  verifyQueueStepToken,
} from '@/lib/catalog/queueAuthServer';
import { recordPlanQueueLog } from '@/lib/catalog/queueLogsServer';
import {
  computePlanMetrics,
  type CategoryPlanBatch,
  type CategoryPlanBrand,
  type CategoryPlanSubcategory,
} from '@/types/ai/categoryPlan';

const PLANS_COLLECTION = COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans';
const MAX_STEPS_PER_RUN = 150;
const MAX_CONSECUTIVE_ERRORS = 3;
const LOCK_LEASE_MS = 90_000;

function isCriticalQueueError(message: string | null): boolean {
  if (!message) return false;
  return /401|403|429|RESOURCE_EXHAUSTED|QUOTA|GEMINI_API_KEY|PERMISSION_DENIED|UNAUTHENTICATED|API key|billing|ECONNREFUSED|ENOTFOUND/i.test(
    message
  );
}

interface PickedBatchContext {
  departmentId: string;
  departmentName: string;
  categoryId: string;
  categoryName: string;
  brandId?: string;
  brandName?: string;
  subcategoryName: string;
  subcollectionName: string;
  batch: CategoryPlanBatch;
  model: string;
  brandFilter: string;
  subcategoryFilter: string;
}

function findAndMarkFirstPending(
  data: Record<string, unknown>,
  brandFilter: string,
  subcategoryFilter: string
): {
  picked: PickedBatchContext | null;
  nextBrands?: CategoryPlanBrand[];
  nextSubcategories?: CategoryPlanSubcategory[];
} {
  const rawBrands = Array.isArray(data.brands)
    ? (data.brands as CategoryPlanBrand[])
    : [];
  const rawSubs = Array.isArray(data.subcategories)
    ? (data.subcategories as CategoryPlanSubcategory[])
    : [];
  const model = String(data.queueModel || data.modelUsed || 'gemini-3.5-flash-lite');

  if (rawBrands.length > 0) {
    let picked: PickedBatchContext | null = null;
    const nextBrands = rawBrands.map((br) => {
      const inScope = brandFilter === 'all' || br.brandId === brandFilter;
      if (!inScope || picked) return br;

      return {
        ...br,
        subcategories: (br.subcategories || []).map((sub) => {
          const subInScope =
            subcategoryFilter === 'all' || sub.subcategoryId === subcategoryFilter;
          if (!subInScope || picked) return sub;
          return {
            ...sub,
            subcollections: (sub.subcollections || []).map((coll) => {
              if (picked) return coll;
              return {
                ...coll,
                batches: (coll.batches || []).map((bt) => {
                  if (!picked && bt.status === 'pending') {
                    const generatingBatch: CategoryPlanBatch = {
                      ...bt,
                      status: 'generating',
                    };
                    delete generatingBatch.lastError;
                    picked = {
                      departmentId: String(data.departmentId || ''),
                      departmentName: String(data.departmentName || 'Departamento'),
                      categoryId: String(data.categoryId || ''),
                      categoryName: String(data.categoryName || 'Categoria'),
                      brandId: br.brandId,
                      brandName: br.name,
                      subcategoryName: sub.name,
                      subcollectionName: coll.name,
                      batch: generatingBatch,
                      model,
                      brandFilter,
                      subcategoryFilter,
                    };
                    return generatingBatch;
                  }
                  return bt;
                }),
              };
            }),
          };
        }),
      };
    });

    return { picked, nextBrands };
  }

  let picked: PickedBatchContext | null = null;
  const nextSubcategories = rawSubs.map((sub) => {
    const subInScope =
      subcategoryFilter === 'all' || sub.subcategoryId === subcategoryFilter;
    if (!subInScope || picked) return sub;
    return {
      ...sub,
      subcollections: (sub.subcollections || []).map((coll) => {
        if (picked) return coll;
        return {
          ...coll,
          batches: (coll.batches || []).map((bt) => {
            if (!picked && bt.status === 'pending') {
              const generatingBatch: CategoryPlanBatch = {
                ...bt,
                status: 'generating',
              };
              delete generatingBatch.lastError;
              picked = {
                departmentId: String(data.departmentId || ''),
                departmentName: String(data.departmentName || 'Departamento'),
                categoryId: String(data.categoryId || ''),
                categoryName: String(data.categoryName || 'Categoria'),
                brandId: sub.brandId || bt.brandId,
                brandName: sub.brandName || bt.brandName,
                subcategoryName: sub.name,
                subcollectionName: coll.name,
                batch: generatingBatch,
                model,
                brandFilter,
                subcategoryFilter,
              };
              return generatingBatch;
            }
            return bt;
          }),
        };
      }),
    };
  });

  return { picked, nextSubcategories };
}

function hasRemainingPendingBatches(
  data: Record<string, unknown>,
  brandFilter: string,
  subcategoryFilter: string
): boolean {
  const rawBrands = Array.isArray(data.brands)
    ? (data.brands as CategoryPlanBrand[])
    : [];
  if (rawBrands.length > 0) {
    return rawBrands.some((br) => {
      if (brandFilter !== 'all' && br.brandId !== brandFilter) return false;
      return (br.subcategories || []).some((s) => {
        if (subcategoryFilter !== 'all' && s.subcategoryId !== subcategoryFilter) return false;
        return (s.subcollections || []).some((c) =>
          (c.batches || []).some((b) => b.status === 'pending')
        );
      });
    });
  }

  const rawSubs = Array.isArray(data.subcategories)
    ? (data.subcategories as CategoryPlanSubcategory[])
    : [];
  return rawSubs.some((s) => {
    if (subcategoryFilter !== 'all' && s.subcategoryId !== subcategoryFilter) return false;
    return (s.subcollections || []).some((c) =>
      (c.batches || []).some((b) => b.status === 'pending')
    );
  });
}

function updateBatchByIdInData(
  data: Record<string, unknown>,
  batchId: string,
  updater: (b: CategoryPlanBatch) => CategoryPlanBatch
): {
  nextBrands?: CategoryPlanBrand[];
  nextSubcategories: CategoryPlanSubcategory[];
} {
  const rawBrands = Array.isArray(data.brands)
    ? (data.brands as CategoryPlanBrand[])
    : [];
  const rawSubs = Array.isArray(data.subcategories)
    ? (data.subcategories as CategoryPlanSubcategory[])
    : [];

  if (rawBrands.length > 0) {
    const nextBrands = rawBrands.map((br) => ({
      ...br,
      subcategories: (br.subcategories || []).map((sub) => ({
        ...sub,
        subcollections: (sub.subcollections || []).map((coll) => ({
          ...coll,
          batches: (coll.batches || []).map((bt) =>
            bt.batchId === batchId ? updater(bt) : bt
          ),
        })),
      })),
    }));
    return { nextBrands, nextSubcategories: rawSubs };
  }

  const nextSubcategories = rawSubs.map((sub) => ({
    ...sub,
    subcollections: (sub.subcollections || []).map((coll) => ({
      ...coll,
      batches: (coll.batches || []).map((bt) =>
        bt.batchId === batchId ? updater(bt) : bt
      ),
    })),
  }));
  return { nextSubcategories };
}

export async function POST(req: Request) {
  let activePlanIdForCatch = '';
  try {
    const body = (await req.json()) as {
      planId?: string;
      runId?: string;
      stepIndex?: number;
    };

    const planId = String(body.planId || '').trim();
    const runId = String(body.runId || '').trim();
    const stepIndex = Number(body.stepIndex) || 0;
    const token = req.headers.get('x-queue-token');

    if (!verifyQueueStepToken(planId, runId, token)) {
      return NextResponse.json({ error: 'Token interno inválido.' }, { status: 401 });
    }
    activePlanIdForCatch = planId;

    const adminDb = getAdminDb();
    const planRef = adminDb.collection(PLANS_COLLECTION).doc(planId);

    // Trava anti-loop: limite máximo absoluto de iterações por execução
    if (stepIndex >= MAX_STEPS_PER_RUN) {
      await planRef.update({
        queueState: 'paused',
        queueLastError: `Fila pausada por segurança ao atingir ${MAX_STEPS_PER_RUN} passos.`,
        queueLockUntilMs: 0,
        queueUpdatedAtMs: Date.now(),
      });
      return NextResponse.json({ ok: true, halted: 'max_steps' });
    }

    const now = Date.now();

    // 1. Transação atômica para adquirir lock e selecionar o próximo lote pendente
    const acquireResult = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(planRef);
      if (!snap.exists) return { status: 'not_found' as const };

      const data = snap.data() as Record<string, unknown>;
      if (data.queueState !== 'running' || data.queueRunId !== runId) {
        return { status: 'stopped' as const };
      }

      const lockUntil = Number(data.queueLockUntilMs) || 0;
      if (lockUntil > now) {
        return { status: 'locked' as const };
      }

      const brandFilter = String(data.queueBrandId || 'all');
      const subcategoryFilter = String(data.queueSubcategoryId || 'all');
      const { picked, nextBrands, nextSubcategories } = findAndMarkFirstPending(
        data,
        brandFilter,
        subcategoryFilter
      );

      if (!picked) {
        tx.update(planRef, {
          queueState: 'idle',
          queueCurrentBatchId: '',
          queueCurrentBatchTitle: '',
          queueLockUntilMs: 0,
          queueUpdatedAtMs: now,
        });
        return { status: 'completed' as const };
      }

      tx.update(planRef, {
        ...(nextBrands ? { brands: nextBrands } : {}),
        ...(nextSubcategories ? { subcategories: nextSubcategories } : {}),
        queueLockUntilMs: now + LOCK_LEASE_MS,
        queueCurrentBatchId: picked.batch.batchId,
        queueCurrentBatchTitle: picked.brandName
          ? `${picked.brandName} › ${picked.batch.title}`
          : picked.batch.title,
        queueUpdatedAtMs: now,
      });

      return { status: 'acquired' as const, picked };
    });

    if (acquireResult.status !== 'acquired') {
      return NextResponse.json({ ok: true, status: acquireResult.status });
    }

    const stepStartedAtMs = Date.now();
    const { picked } = acquireResult;

    // 2. Coleta MPNs canônicos existentes para deduplicação estrita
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

    // 3. Executa geração via IA + grava rascunhos pendentes em import_pipeline
    let createdIds: string[] = [];
    let batchError: string | null = null;

    try {
      const products = await generateBulkProductsWithAi({
        departmentName: picked.departmentName,
        categoryName: picked.categoryName,
        brandName: picked.brandName,
        subcategoryName: picked.subcategoryName,
        subcollectionName: picked.subcollectionName,
        batchTitle: picked.batch.title,
        keywords: picked.batch.keywords,
        count: picked.batch.targetCount,
        existingMpns: Array.from(existingMpns).slice(-250),
        model: picked.model,
      });

      const writeBatch = adminDb.batch();
      const createdAtMs = Date.now();

      for (const item of products) {
        const mpn = String(item.mpn || '').trim();
        const normMpn = normalizeMpnKey(mpn);
        if (!mpn || !normMpn || existingMpns.has(normMpn)) continue;

        existingMpns.add(normMpn);
        const docRef = adminDb.collection('import_pipeline').doc(`pipe_${normMpn.slice(0, 80)}`);
        createdIds.push(docRef.id);

        writeBatch.set(docRef, {
          title: String(item.title || mpn).trim(),
          mpn,
          manufacturer: String(item.manufacturer || picked.brandName || 'INCOMTEC').trim(),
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
          departmentId: picked.departmentId,
          departmentName: picked.departmentName,
          categoryId: picked.categoryId,
          categoryName: picked.categoryName,
          specs: item.specs && typeof item.specs === 'object' ? item.specs : {},
          planId,
          ...(picked.brandName ? { planBrand: picked.brandName } : {}),
          planSubcategory: picked.subcategoryName,
          planSubcollection: picked.subcollectionName,
          planBatchId: picked.batch.batchId,
          planBatchTitle: picked.batch.title,
          createdAtMs,
          updatedAtMs: createdAtMs,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      if (createdIds.length > 0) {
        await writeBatch.commit();
        try {
          await applyLedgerDeltaServer({
            eventKey: `queue_step_${planId}_${runId}_${stepIndex}`,
            global: {
              'importQueue.pipelinePending': createdIds.length,
            },
            period: {
              deltas: {
                productsImported: createdIds.length,
              },
            },
            entities: [
              ...(picked.categoryId
                ? [{
                    entityType: 'category' as const,
                    entityId: picked.categoryId,
                    entityName: picked.categoryName,
                    deltas: { pipelineQueueCount: createdIds.length },
                  }]
                : []),
              ...(picked.brandId
                ? [{
                    entityType: 'brand' as const,
                    entityId: picked.brandId,
                    entityName: picked.brandName,
                    deltas: { pipelineQueueCount: createdIds.length },
                  }]
                : []),
              {
                entityType: 'batch' as const,
                entityId: picked.batch.batchId,
                entityName: picked.batch.title,
                deltas: { queuedCount: createdIds.length },
              },
            ],
          });
        } catch (ledgerErr) {
          console.warn('[ai-plan-queue-step] Falha não-bloqueante ao atualizar ledger:', ledgerErr);
        }
      }
    } catch (err) {
      batchError = err instanceof Error ? err.message : 'Erro ao executar lote via IA';
    }

    // 4. Transação atômica para gravar resultado do lote, liberar lock e decidir próximo passo
    const finalizeResult = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(planRef);
      if (!snap.exists) return { shouldContinue: false };

      const data = snap.data() as Record<string, unknown>;
      const hasPersistedItems = createdIds.length > 0;
      const updated = updateBatchByIdInData(data, picked.batch.batchId, (b) => {
        // Se qualquer produto foi salvo em import_pipeline, preserva contagem/IDs e trata como registrado ('generated')
        if (hasPersistedItems) {
          const next: CategoryPlanBatch = {
            ...b,
            status: 'generated',
            generatedCount: (b.generatedCount || 0) + createdIds.length,
            pipelineIds: [...(b.pipelineIds || []), ...createdIds],
            lastGeneratedAt: new Date().toISOString(),
          };
          if (batchError) {
            next.lastError = `Salvo parcialmente (${createdIds.length} SKUs): ${batchError}`;
          } else {
            delete next.lastError;
          }
          return next;
        }

        return {
          ...b,
          status: 'error',
          lastError: batchError || 'Nenhum SKU inédito salvo neste lote.',
        };
      });

      const metrics = computePlanMetrics(updated.nextSubcategories, updated.nextBrands);
      const nextProcessed = (Number(data.queueProcessedCount) || 0) + 1;
      const nextCreatedSkus = (Number(data.queueCreatedSkus) || 0) + createdIds.length;
      const isHardFailure = !hasPersistedItems && Boolean(batchError);
      const nextConsecutiveErrors = isHardFailure
        ? (Number(data.queueConsecutiveErrors) || 0) + 1
        : 0;

      const updatedDataView: Record<string, unknown> = {
        ...data,
        ...(updated.nextBrands ? { brands: updated.nextBrands } : {}),
        subcategories: updated.nextSubcategories,
      };
      const hasMore = hasRemainingPendingBatches(
        updatedDataView,
        picked.brandFilter,
        picked.subcategoryFilter
      );

      const isSameActiveRun = data.queueState === 'running' && data.queueRunId === runId;
      const isCritical = isCriticalQueueError(batchError);
      let nextQueueState = String(data.queueState || 'idle');
      let nextLastError = batchError || '';

      if (isSameActiveRun && isCritical) {
        nextQueueState = 'paused';
        nextLastError = `Fila pausada automaticamente por erro crítico: ${batchError}`;
      } else if (isSameActiveRun && nextConsecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
        nextQueueState = 'paused';
        nextLastError = `Fila pausada automaticamente após ${MAX_CONSECUTIVE_ERRORS} erros seguidos. Último erro: ${batchError}`;
      } else if (isSameActiveRun && !hasMore) {
        nextQueueState = 'idle';
      }

      const doneNow = Date.now();
      const stepDurationMs = Math.max(500, doneNow - stepStartedAtMs);
      const prevProcessed = Number(data.queueProcessedCount) || 0;
      const prevAvgMs = Number(data.queueAvgBatchDurationMs) || 0;
      const nextAvgMs =
        prevProcessed > 0 && prevAvgMs > 0
          ? Math.round((prevAvgMs * prevProcessed + stepDurationMs) / nextProcessed)
          : stepDurationMs;

      tx.update(planRef, {
        ...(updated.nextBrands ? { brands: updated.nextBrands } : {}),
        subcategories: updated.nextSubcategories,
        ...metrics,
        queueState: nextQueueState,
        queueProcessedCount: nextProcessed,
        queueCreatedSkus: nextCreatedSkus,
        queueConsecutiveErrors: nextConsecutiveErrors,
        queueLastError: nextLastError,
        queueLockUntilMs: 0,
        queueLastBatchDurationMs: stepDurationMs,
        queueAvgBatchDurationMs: nextAvgMs,
        ...(nextQueueState !== 'running'
          ? { queueCurrentBatchId: '', queueCurrentBatchTitle: '' }
          : {}),
        queueUpdatedAtMs: doneNow,
        updatedAtIso: new Date(doneNow).toISOString(),
      });

      return {
        shouldContinue:
          isSameActiveRun &&
          hasMore &&
          nextConsecutiveErrors < MAX_CONSECUTIVE_ERRORS &&
          nextQueueState === 'running',
        isCritical,
        nextQueueState,
        nextLastError,
        stepDurationMs,
        hasMore,
        nextConsecutiveErrors,
      };
    });

    const logEventType =
      finalizeResult.isCritical ||
      (finalizeResult.nextQueueState === 'paused' &&
        finalizeResult.nextConsecutiveErrors >= MAX_CONSECUTIVE_ERRORS)
        ? 'critical_pause'
        : createdIds.length > 0 && batchError
          ? 'step_partial'
          : createdIds.length > 0
            ? 'step_success'
            : 'step_error';

    await recordPlanQueueLog({
      planId,
      runId,
      eventType: logEventType,
      stepIndex,
      batchId: picked.batch.batchId,
      batchTitle: picked.batch.title,
      brandName: picked.brandName,
      subcategoryName: picked.subcategoryName,
      subcollectionName: picked.subcollectionName,
      model: picked.model,
      targetCount: picked.batch.targetCount,
      createdCount: createdIds.length,
      durationMs: finalizeResult.stepDurationMs,
      message:
        logEventType === 'step_success'
          ? `Lote processado com sucesso: ${createdIds.length} SKU(s) salvos como rascunho pendente.`
          : logEventType === 'step_partial'
            ? `Lote salvo parcialmente (${createdIds.length} SKUs) com alerta.`
            : finalizeResult.nextLastError || batchError || 'Falha ao processar lote.',
      ...(batchError ? { errorDetails: batchError } : {}),
    });

    if (finalizeResult.nextQueueState === 'idle' && !finalizeResult.hasMore) {
      await recordPlanQueueLog({
        planId,
        runId,
        eventType: 'completed',
        message: 'Fila concluída com sucesso: todos os lotes pendentes do escopo foram processados.',
      });
    }

    if (finalizeResult.shouldContinue) {
      const origin = resolveOriginFromRequest(req);
      await dispatchNextQueueStep({
        origin,
        planId,
        runId,
        stepIndex: stepIndex + 1,
      });
    }

    return NextResponse.json({
      ok: true,
      batchId: picked.batch.batchId,
      createdCount: createdIds.length,
      error: batchError,
      continuing: finalizeResult.shouldContinue,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro no passo da fila';
    if (activePlanIdForCatch) {
      await recordPlanQueueLog({
        planId: activePlanIdForCatch,
        runId: 'server-exception',
        eventType: 'critical_pause',
        message: 'Fila pausada por erro crítico inesperado no servidor.',
        errorDetails: message,
      });
      await getAdminDb()
        .collection(PLANS_COLLECTION)
        .doc(activePlanIdForCatch)
        .update({
          queueState: 'paused',
          queueLockUntilMs: 0,
          queueCurrentBatchId: '',
          queueCurrentBatchTitle: '',
          queueLastError: `Fila pausada por erro crítico no servidor: ${message}`,
          queueUpdatedAtMs: Date.now(),
        })
        .catch(() => undefined);
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
