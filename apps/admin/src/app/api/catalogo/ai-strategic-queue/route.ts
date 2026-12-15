import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import { COLLECTIONS } from '@/lib/firestore/collections';
import {
  dispatchSignedQueueStep,
  resolveOriginFromRequest,
} from '@/lib/catalog/queueAuthServer';
import type { CategoryPlanBrand, CategoryPlanSubcategory } from '@/types/ai/categoryPlan';

const STRATEGIC_QUEUES_COLLECTION = 'ai_strategic_queues';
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

function extractSubcategoryNamesFromDoc(data: Record<string, unknown>): string[] {
  const names = new Set<string>();
  const brands = Array.isArray(data.brands) ? (data.brands as CategoryPlanBrand[]) : [];
  for (const br of brands) {
    for (const sub of br.subcategories || []) {
      const n = String(sub.name || '').trim();
      if (n) names.add(n);
    }
  }
  const subs = Array.isArray(data.subcategories)
    ? (data.subcategories as CategoryPlanSubcategory[])
    : [];
  for (const sub of subs) {
    const n = String(sub.name || '').trim();
    if (n) names.add(n);
  }
  return Array.from(names);
}

export async function POST(req: Request) {
  try {
    const uid = await verifyBearerUser(req);
    if (!uid) {
      return NextResponse.json(
        { error: 'Sessão não autenticada para iniciar a fila automática.' },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      planIds?: string[];
      model?: string;
    };

    const planIds = Array.isArray(body.planIds)
      ? Array.from(new Set(body.planIds.map((id) => String(id || '').trim()).filter(Boolean)))
      : [];
    const model = String(body.model || 'gemini-3.5-flash-lite').trim();

    if (planIds.length === 0) {
      return NextResponse.json(
        { error: 'Selecione ao menos um trabalho para enfileirar.' },
        { status: 400 }
      );
    }

    const adminDb = getAdminDb();

    // Coleta trabalhos já em execução ou aguardando em alguma fila ativa para não duplicar execução
    const busyPlanIds = new Set<string>();
    const activeQueuesSnap = await adminDb
      .collection(STRATEGIC_QUEUES_COLLECTION)
      .where('status', '==', 'running')
      .get();
    activeQueuesSnap.forEach((qDoc) => {
      const qItems = Array.isArray(qDoc.get('items')) ? qDoc.get('items') : [];
      for (const it of qItems) {
        if (it?.planId && (it.status === 'running' || it.status === 'queued')) {
          busyPlanIds.add(String(it.planId));
        }
      }
    });

    const items: Array<{
      planId: string;
      categoryName: string;
      departmentName: string;
      subcategoryNames: string[];
      status: 'queued' | 'running' | 'done' | 'error';
      createdCount: number;
      errorMessage?: string;
    }> = [];

    for (const pid of planIds) {
      if (busyPlanIds.has(pid)) continue;
      const snap = await adminDb.collection(PLANS_COLLECTION).doc(pid).get();
      if (!snap.exists) continue;
      const data = (snap.data() || {}) as Record<string, unknown>;
      items.push({
        planId: pid,
        categoryName: String(data.categoryName || 'Categoria'),
        departmentName: String(data.departmentName || 'Departamento'),
        subcategoryNames: extractSubcategoryNamesFromDoc(data),
        status: 'queued',
        createdCount: 0,
      });
    }

    if (items.length === 0) {
      return NextResponse.json(
        { error: 'Os trabalhos selecionados já estão em execução ou aguardando em outra fila ativa.' },
        { status: 409 }
      );
    }

    const queueRef = adminDb.collection(STRATEGIC_QUEUES_COLLECTION).doc();
    const runId = crypto.randomUUID();
    const now = Date.now();

    await queueRef.set({
      runId,
      model,
      status: 'running',
      totalCount: items.length,
      completedCount: 0,
      failedCount: 0,
      createdSkusTotal: 0,
      currentCategoryName: items[0]?.categoryName || '',
      items,
      createdBy: uid,
      startedAtMs: now,
      updatedAtMs: now,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const origin = resolveOriginFromRequest(req);
    await dispatchSignedQueueStep({
      origin,
      path: '/api/catalogo/ai-strategic-queue/step',
      resourceId: queueRef.id,
      runId,
      payload: { queueId: queueRef.id, runId },
    });

    return NextResponse.json({
      ok: true,
      queueId: queueRef.id,
      totalCount: items.length,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao iniciar fila estratégica.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const uid = await verifyBearerUser(req);
    if (!uid) {
      return NextResponse.json(
        { error: 'Sessão não autenticada para gerenciar a fila estratégica.' },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      queueId?: string;
      action?: 'pause' | 'resume' | 'dismiss';
    };

    const queueId = String(body.queueId || '').trim();
    if (!queueId) {
      return NextResponse.json({ error: 'queueId obrigatório.' }, { status: 400 });
    }

    const adminDb = getAdminDb();
    const ref = adminDb.collection(STRATEGIC_QUEUES_COLLECTION).doc(queueId);

    if (body.action === 'dismiss') {
      await ref.delete();
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'pause') {
      await ref.update({
        status: 'paused',
        updatedAtMs: Date.now(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'resume') {
      const snap = await ref.get();
      if (!snap.exists) {
        return NextResponse.json({ error: 'Fila não encontrada.' }, { status: 404 });
      }
      const data = snap.data() || {};
      const newRunId = crypto.randomUUID();
      const rawItems = Array.isArray(data.items) ? data.items : [];
      const nextItems = rawItems.map((it: Record<string, unknown>) =>
        it.status === 'error' || it.status === 'running'
          ? { ...it, status: 'queued', errorMessage: '' }
          : it
      );

      await ref.update({
        runId: newRunId,
        status: 'running',
        items: nextItems,
        updatedAtMs: Date.now(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      const origin = resolveOriginFromRequest(req);
      await dispatchSignedQueueStep({
        origin,
        path: '/api/catalogo/ai-strategic-queue/step',
        resourceId: queueId,
        runId: newRunId,
        payload: { queueId, runId: newRunId },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao atualizar fila estratégica.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
