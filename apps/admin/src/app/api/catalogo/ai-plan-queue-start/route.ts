import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import { COLLECTIONS } from '@/lib/firestore/collections';
import {
  computePlanMetrics,
  type CategoryPlanBatch,
  type CategoryPlanBrand,
  type CategoryPlanSubcategory,
} from '@/types/ai/categoryPlan';
import {
  dispatchNextQueueStep,
  resolveOriginFromRequest,
} from '@/lib/catalog/queueAuthServer';
import { recordPlanQueueLog } from '@/lib/catalog/queueLogsServer';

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

function resetErrorsInBatches(
  batches: CategoryPlanBatch[],
  shouldReset: boolean
): { nextBatches: CategoryPlanBatch[]; pendingInScope: number } {
  let pendingInScope = 0;
  const nextBatches = batches.map((b) => {
    if (!shouldReset) return b;
    if (b.status === 'error' || b.status === 'generating') {
      pendingInScope += 1;
      const cleaned = { ...b, status: 'pending' as const };
      delete cleaned.lastError;
      return cleaned;
    }
    if (b.status === 'pending') {
      pendingInScope += 1;
    }
    return b;
  });
  return { nextBatches, pendingInScope };
}

export async function POST(req: Request) {
  try {
    const uid = await verifyBearerUser(req);
    if (!uid) {
      return NextResponse.json(
        { error: 'Sessão não autenticada para controlar a fila no servidor.' },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      planId?: string;
      action?: 'start' | 'pause';
      scope?: 'all' | 'brand' | 'subcategory';
      brandId?: string;
      subcategoryId?: string;
      model?: string;
    };

    const planId = String(body.planId || '').trim();
    const action = body.action === 'pause' ? 'pause' : 'start';
    const scope =
      body.scope === 'brand' || body.scope === 'subcategory' ? body.scope : 'all';
    const brandId = scope === 'all' ? 'all' : String(body.brandId || 'all').trim() || 'all';
    const subcategoryId =
      scope === 'subcategory' ? String(body.subcategoryId || 'all').trim() || 'all' : 'all';
    const model = String(body.model || 'gemini-3.5-flash-lite').trim();

    if (!planId) {
      return NextResponse.json({ error: 'planId é obrigatório.' }, { status: 400 });
    }

    const adminDb = getAdminDb();
    const planRef = adminDb.collection(PLANS_COLLECTION).doc(planId);

    if (action === 'pause') {
      const snap = await planRef.get();
      const currentRunId = String(snap.data()?.queueRunId || '');
      await planRef.update({
        queueState: 'paused',
        queueUpdatedAtMs: Date.now(),
      });
      await recordPlanQueueLog({
        planId,
        runId: currentRunId || 'manual-pause',
        eventType: 'paused',
        message: 'Pausa solicitada pelo operador. A fila será interrompida após o lote atual.',
      });
      return NextResponse.json({ ok: true, queueState: 'paused' });
    }

    const runId = crypto.randomUUID();
    const now = Date.now();

    const startResult = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(planRef);
      if (!snap.exists) {
        return { error: 'Planejamento não encontrado.', status: 404 as const };
      }

      const data = snap.data() as Record<string, unknown>;
      const currentState = String(data.queueState || 'idle');
      const lockUntil = Number(data.queueLockUntilMs) || 0;

      if (currentState === 'running' && lockUntil > now) {
        return {
          error: 'Já existe uma fila em execução ativa para este planejamento.',
          status: 409 as const,
        };
      }

      const rawBrands = Array.isArray(data.brands)
        ? (data.brands as CategoryPlanBrand[])
        : [];
      const rawSubs = Array.isArray(data.subcategories)
        ? (data.subcategories as CategoryPlanSubcategory[])
        : [];

      let totalPending = 0;

      if (rawBrands.length > 0) {
        const nextBrands = rawBrands.map((br) => {
          const brandMatches = brandId === 'all' || br.brandId === brandId;
          return {
            ...br,
            subcategories: (br.subcategories || []).map((sub) => {
              const subMatches =
                brandMatches &&
                (subcategoryId === 'all' || sub.subcategoryId === subcategoryId);
              return {
                ...sub,
                subcollections: (sub.subcollections || []).map((coll) => {
                  const { nextBatches, pendingInScope } = resetErrorsInBatches(
                    coll.batches || [],
                    subMatches
                  );
                  totalPending += pendingInScope;
                  return { ...coll, batches: nextBatches };
                }),
              };
            }),
          };
        });

        if (totalPending === 0) {
          return {
            error: 'Nenhum lote pendente encontrado no escopo selecionado.',
            status: 400 as const,
          };
        }

        const metrics = computePlanMetrics(rawSubs, nextBrands);
        tx.update(planRef, {
          brands: nextBrands,
          ...metrics,
          queueState: 'running',
          queueScope: scope,
          queueRunId: runId,
          queueModel: model,
          queueBrandId: brandId,
          queueSubcategoryId: subcategoryId,
          queueCurrentBatchId: '',
          queueCurrentBatchTitle: 'Iniciando fila no servidor...',
          queueProcessedCount: 0,
          queueTotalCount: totalPending,
          queueCreatedSkus: 0,
          queueConsecutiveErrors: 0,
          queueLastError: '',
          queueLockUntilMs: 0,
          queueStartedAtMs: now,
          queueLastBatchDurationMs: 0,
          queueAvgBatchDurationMs: 0,
          queueUpdatedAtMs: now,
          updatedAtIso: new Date(now).toISOString(),
        });
      } else {
        const nextSubs = rawSubs.map((sub) => {
          const subMatches =
            subcategoryId === 'all' || sub.subcategoryId === subcategoryId;
          return {
            ...sub,
            subcollections: (sub.subcollections || []).map((coll) => {
              const { nextBatches, pendingInScope } = resetErrorsInBatches(
                coll.batches || [],
                subMatches
              );
              totalPending += pendingInScope;
              return { ...coll, batches: nextBatches };
            }),
          };
        });

        if (totalPending === 0) {
          return {
            error: 'Nenhum lote pendente encontrado neste planejamento.',
            status: 400 as const,
          };
        }

        const metrics = computePlanMetrics(nextSubs);
        tx.update(planRef, {
          subcategories: nextSubs,
          ...metrics,
          queueState: 'running',
          queueScope: scope,
          queueRunId: runId,
          queueModel: model,
          queueBrandId: brandId,
          queueSubcategoryId: subcategoryId,
          queueCurrentBatchId: '',
          queueCurrentBatchTitle: 'Iniciando fila no servidor...',
          queueProcessedCount: 0,
          queueTotalCount: totalPending,
          queueCreatedSkus: 0,
          queueConsecutiveErrors: 0,
          queueLastError: '',
          queueLockUntilMs: 0,
          queueStartedAtMs: now,
          queueLastBatchDurationMs: 0,
          queueAvgBatchDurationMs: 0,
          queueUpdatedAtMs: now,
          updatedAtIso: new Date(now).toISOString(),
        });
      }

      return { ok: true as const, totalPending };
    });

    if ('error' in startResult) {
      return NextResponse.json({ error: startResult.error }, { status: startResult.status });
    }

    await recordPlanQueueLog({
      planId,
      runId,
      eventType: 'started',
      model,
      message: `Fila iniciada no servidor com ${startResult.totalPending} lote(s) pendente(s)${
        scope === 'subcategory'
          ? ' (filtrada por subcategoria)'
          : scope === 'brand'
            ? ' (filtrada por marca)'
            : ''
      }.`,
    });

    const origin = resolveOriginFromRequest(req);
    await dispatchNextQueueStep({
      origin,
      planId,
      runId,
      stepIndex: 0,
    });

    return NextResponse.json(
      { ok: true, runId, totalCount: startResult.totalPending },
      { status: 202 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao iniciar fila no servidor';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
