import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import {
  createQueueStepToken,
  dispatchSignedQueueStep,
  resolveOriginFromRequest,
  verifyQueueStepToken,
} from '@/lib/catalog/queueAuthServer';

const STRATEGIC_QUEUES_COLLECTION = 'ai_strategic_queues';

interface StrategicQueueItem {
  planId: string;
  categoryName: string;
  departmentName: string;
  subcategoryNames: string[];
  status: 'queued' | 'running' | 'done' | 'error';
  createdCount: number;
  errorMessage?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      queueId?: string;
      runId?: string;
    };
    const queueId = String(body.queueId || '').trim();
    const runId = String(body.runId || '').trim();
    const providedToken = req.headers.get('x-queue-token');

    if (!verifyQueueStepToken(queueId, runId, providedToken)) {
      return NextResponse.json(
        { error: 'Token interno de fila estratégica inválido.' },
        { status: 401 }
      );
    }

    const adminDb = getAdminDb();
    const queueRef = adminDb.collection(STRATEGIC_QUEUES_COLLECTION).doc(queueId);
    const snap = await queueRef.get();

    if (!snap.exists) {
      return NextResponse.json({ ok: true, done: true });
    }

    const data = snap.data() || {};
    if (data.status !== 'running' || data.runId !== runId) {
      return NextResponse.json({ ok: true, stopped: true });
    }

    const items: StrategicQueueItem[] = Array.isArray(data.items)
      ? (data.items as StrategicQueueItem[])
      : [];
    const nextIdx = items.findIndex((it) => it.status === 'queued');

    if (nextIdx === -1) {
      await queueRef.update({
        status: 'done',
        currentCategoryName: '',
        finishedAtMs: Date.now(),
        updatedAtMs: Date.now(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return NextResponse.json({ ok: true, done: true });
    }

    const target = items[nextIdx];
    const model = String(data.model || 'gemini-3.5-flash-lite');

    items[nextIdx] = { ...target, status: 'running', errorMessage: '' };
    await queueRef.update({
      items,
      currentCategoryName: target.categoryName,
      updatedAtMs: Date.now(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const origin = resolveOriginFromRequest(req);
    let createdCount = 0;
    let criticalStop = false;

    try {
      if (!target.subcategoryNames || target.subcategoryNames.length === 0) {
        throw new Error('Categoria sem subcategorias cadastradas no plano.');
      }

      const internalToken = createQueueStepToken(target.planId, runId);
      const res = await fetch(`${origin}/api/catalogo/ai-category-expand`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-queue-token': internalToken,
        },
        body: JSON.stringify({
          planId: target.planId,
          mode: 'strategic_category',
          subcategoryNames: target.subcategoryNames,
          model,
          internalRunId: runId,
        }),
      });

      const resData = (await res.json().catch(() => ({}))) as {
        error?: string;
        createdCount?: number;
        created?: number;
      };

      if (!res.ok) {
        throw new Error(resData.error || `Falha HTTP ${res.status}`);
      }

      createdCount = Number(resData.createdCount ?? resData.created) || 0;
      items[nextIdx] = {
        ...target,
        status: 'done',
        createdCount,
        errorMessage: '',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro na importação estratégica.';
      items[nextIdx] = {
        ...target,
        status: 'error',
        createdCount: 0,
        errorMessage: msg,
      };
      if (/401|403|429|RESOURCE_EXHAUSTED|QUOTA|API key/i.test(msg)) {
        criticalStop = true;
      }
    }

    // Re-lê status atual caso usuário tenha pausado durante a chamada
    const freshSnap = await queueRef.get();
    const freshStatus = freshSnap.data()?.status;
    const completedCount = items.filter((it) => it.status === 'done').length;
    const failedCount = items.filter((it) => it.status === 'error').length;
    const createdSkusTotal = items.reduce((acc, it) => acc + (it.createdCount || 0), 0);
    const hasMore = items.some((it) => it.status === 'queued');

    const nextQueueStatus =
      freshStatus === 'paused' || criticalStop
        ? 'paused'
        : hasMore
          ? 'running'
          : 'done';

    await queueRef.update({
      items,
      completedCount,
      failedCount,
      createdSkusTotal,
      status: nextQueueStatus,
      currentCategoryName: nextQueueStatus === 'running' ? target.categoryName : '',
      ...(nextQueueStatus === 'done' ? { finishedAtMs: Date.now() } : {}),
      updatedAtMs: Date.now(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (nextQueueStatus === 'running' && hasMore) {
      await dispatchSignedQueueStep({
        origin,
        path: '/api/catalogo/ai-strategic-queue/step',
        resourceId: queueId,
        runId,
        payload: { queueId, runId },
      });
    }

    return NextResponse.json({
      ok: true,
      processedPlanId: target.planId,
      createdCount,
      nextQueueStatus,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro no step da fila estratégica.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
