import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import {
  dispatchSignedQueueStep,
  resolveOriginFromRequest,
  verifyQueueStepToken,
} from '@/lib/catalog/queueAuthServer';

const PLAN_QUEUE_ITEMS_COLLECTION = 'ai_plan_queue_items';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      queueGroupId?: string;
      runId?: string;
    };
    const queueGroupId = String(body.queueGroupId || '').trim();
    const runId = String(body.runId || '').trim();
    const providedToken = req.headers.get('x-queue-token');

    if (!verifyQueueStepToken(queueGroupId, runId, providedToken)) {
      return NextResponse.json(
        { error: 'Token interno de fila inválido.' },
        { status: 401 }
      );
    }

    const adminDb = getAdminDb();
    const col = adminDb.collection(PLAN_QUEUE_ITEMS_COLLECTION);
    const snap = await col.where('queueGroupId', '==', queueGroupId).get();

    const queuedDocs = snap.docs
      .filter((d) => d.get('status') === 'queued' && d.get('runId') === runId)
      .sort((a, b) => (Number(a.get('order')) || 0) - (Number(b.get('order')) || 0));

    if (queuedDocs.length === 0) {
      return NextResponse.json({ ok: true, done: true });
    }

    const targetDoc = queuedDocs[0];
    const data = targetDoc.data() || {};
    const departmentId = String(data.departmentId || '');
    const departmentName = String(data.departmentName || '');
    const categoryId = String(data.categoryId || '');
    const categoryName = String(data.categoryName || '');
    const model = String(data.model || 'gemini-3.5-flash-lite');
    const refinementPrompt = String(data.refinementPrompt || '');

    await targetDoc.ref.update({
      status: 'running',
      startedAtMs: Date.now(),
      updatedAtMs: Date.now(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const origin = resolveOriginFromRequest(req);
    try {
      const res = await fetch(`${origin}/api/catalogo/ai-plan-category`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          departmentId,
          departmentName,
          categoryId,
          categoryName,
          refinementPrompt,
          model,
          persist: true,
          autoStrategicFill: false,
        }),
      });

      const resData = (await res.json().catch(() => ({}))) as {
        id?: string;
        error?: string;
        plan?: {
          totalBrands?: number;
          totalSubcategories?: number;
          totalSubcollections?: number;
          totalBatches?: number;
        };
      };

      if (!res.ok) {
        throw new Error(resData.error || `HTTP ${res.status}`);
      }

      await targetDoc.ref.update({
        status: 'completed',
        planId: resData.id || '',
        summary: {
          totalBrands: Number(resData.plan?.totalBrands) || 0,
          totalSubcategories: Number(resData.plan?.totalSubcategories) || 0,
          totalSubcollections: Number(resData.plan?.totalSubcollections) || 0,
          totalBatches: Number(resData.plan?.totalBatches) || 0,
        },
        errorMessage: '',
        finishedAtMs: Date.now(),
        updatedAtMs: Date.now(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao gerar planejamento.';
      await targetDoc.ref.update({
        status: 'error',
        errorMessage: msg,
        finishedAtMs: Date.now(),
        updatedAtMs: Date.now(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    // Verifica se ainda há itens 'queued' para este queueGroupId e runId
    const nextSnap = await col.where('queueGroupId', '==', queueGroupId).get();
    const hasMore = nextSnap.docs.some(
      (d) => d.get('status') === 'queued' && d.get('runId') === runId
    );

    if (hasMore) {
      await dispatchSignedQueueStep({
        origin,
        path: '/api/catalogo/ai-plan-department-queue/step',
        resourceId: queueGroupId,
        runId,
        payload: { queueGroupId, runId },
      });
    }

    return NextResponse.json({ ok: true, processedId: targetDoc.id, hasMore });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro no step da fila de planejamento.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
