import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import { COLLECTIONS } from '@/lib/firestore/collections';
import {
  dispatchSignedQueueStep,
  resolveOriginFromRequest,
} from '@/lib/catalog/queueAuthServer';
import { normalizeCategoryKey } from '@/lib/catalog/dedupeKeys';

const PLAN_QUEUE_ITEMS_COLLECTION = 'ai_plan_queue_items';
const PLANS_COLLECTION = COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans';

interface QueueCatItem {
  id: string;
  name: string;
}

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

export async function POST(req: Request) {
  try {
    const uid = await verifyBearerUser(req);
    if (!uid) {
      return NextResponse.json(
        { error: 'Sessão não autenticada para iniciar a fila de planejamento.' },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      departmentId?: string;
      departmentName?: string;
      categoryId?: string;
      categoryName?: string;
      model?: string;
      refinementPrompt?: string;
      categories?: QueueCatItem[];
      skipExisting?: boolean;
    };

    const departmentId = String(body.departmentId || '').trim();
    const departmentName = String(body.departmentName || '').trim();
    const singleCategoryId = String(body.categoryId || '').trim();
    const singleCategoryName = String(body.categoryName || '').trim();
    const model = String(body.model || 'gemini-3.5-flash-lite').trim();
    const refinementPrompt = String(body.refinementPrompt || '').trim();
    const skipExisting = body.skipExisting !== false;

    if (!departmentId || !departmentName) {
      return NextResponse.json(
        { error: 'Departamento é obrigatório para criar o planejamento.' },
        { status: 400 }
      );
    }

    const adminDb = getAdminDb();

    let requestedCategories: QueueCatItem[] = [];
    if (singleCategoryId && singleCategoryName) {
      requestedCategories = [{ id: singleCategoryId, name: singleCategoryName }];
    } else if (Array.isArray(body.categories) && body.categories.length > 0) {
      requestedCategories = body.categories
        .map((c) => ({ id: String(c?.id || '').trim(), name: String(c?.name || '').trim() }))
        .filter((c) => c.id && c.name);
    } else {
      const catSnap = await adminDb
        .collection(COLLECTIONS.CATEGORIES || 'categories')
        .where('departmentId', '==', departmentId)
        .get();
      requestedCategories = catSnap.docs
        .map((d) => ({
          id: d.id,
          name: String(d.get('name') || '').trim(),
          nodeType: String(d.get('nodeType') || ''),
        }))
        .filter((c) => c.name && c.nodeType === 'category')
        .map(({ id, name }) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }

    if (requestedCategories.length === 0) {
      return NextResponse.json(
        { error: 'Nenhuma categoria encontrada neste departamento para enfileirar.' },
        { status: 400 }
      );
    }

    // Trava global anti-duplicidade: verifica TODOS os trabalhos e itens ativos em fila por categoryId ou categoryName normalizado
    const existingCategoryIds = new Set<string>();
    const existingCategoryKeys = new Set<string>();

    const [existingPlansSnap, activeQueueSnap] = await Promise.all([
      adminDb.collection(PLANS_COLLECTION).select('categoryId', 'categoryName').get(),
      adminDb
        .collection(PLAN_QUEUE_ITEMS_COLLECTION)
        .select('categoryId', 'categoryName', 'status')
        .get(),
    ]);

    existingPlansSnap.forEach((d) => {
      const cid = String(d.get('categoryId') || '').trim();
      const ckey = normalizeCategoryKey(String(d.get('categoryName') || ''));
      if (cid) existingCategoryIds.add(cid);
      if (ckey) existingCategoryKeys.add(ckey);
    });

    activeQueueSnap.forEach((d) => {
      const st = String(d.get('status') || '');
      if (st === 'queued' || st === 'running') {
        const cid = String(d.get('categoryId') || '').trim();
        const ckey = normalizeCategoryKey(String(d.get('categoryName') || ''));
        if (cid) existingCategoryIds.add(cid);
        if (ckey) existingCategoryKeys.add(ckey);
      }
    });

    // Vale tanto para categoria única quanto para fila de departamento inteiro (nunca permite duplicar)
    const categoriesToQueue = requestedCategories.filter(
      (c) =>
        !existingCategoryIds.has(c.id) &&
        !existingCategoryKeys.has(normalizeCategoryKey(c.name))
    );

    const skippedCount = requestedCategories.length - categoriesToQueue.length;

    if (categoriesToQueue.length === 0) {
      return NextResponse.json(
        {
          error:
            requestedCategories.length === 1
              ? `A categoria "${requestedCategories[0].name}" já possui um trabalho criado ou está em fila.`
              : `Todas as ${requestedCategories.length} categoria(s) de "${departmentName}" já possuem trabalho criado ou estão em fila.`,
          skippedCount,
        },
        { status: 409 }
      );
    }

    const queueGroupId = crypto.randomUUID();
    const runId = crypto.randomUUID();
    const now = Date.now();
    const batch = adminDb.batch();
    const itemIds: string[] = [];

    categoriesToQueue.forEach((cat, idx) => {
      const docRef = adminDb.collection(PLAN_QUEUE_ITEMS_COLLECTION).doc();
      itemIds.push(docRef.id);
      batch.set(docRef, {
        queueGroupId,
        runId,
        order: idx,
        departmentId,
        departmentName,
        categoryId: cat.id,
        categoryName: cat.name,
        model,
        refinementPrompt,
        status: 'queued',
        createdBy: uid,
        createdAtMs: now + idx,
        updatedAtMs: now + idx,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    await batch.commit();

    const origin = resolveOriginFromRequest(req);
    await dispatchSignedQueueStep({
      origin,
      path: '/api/catalogo/ai-plan-department-queue/step',
      resourceId: queueGroupId,
      runId,
      payload: { queueGroupId, runId },
    });

    return NextResponse.json({
      ok: true,
      queueGroupId,
      totalCount: categoriesToQueue.length,
      skippedCount,
      itemIds,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao iniciar fila de planejamento.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const uid = await verifyBearerUser(req);
    if (!uid) {
      return NextResponse.json(
        { error: 'Sessão não autenticada para gerenciar a fila.' },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      itemId?: string;
      queueGroupId?: string;
      action?: 'pause' | 'resume' | 'retry' | 'dismiss' | 'clear_finished';
    };

    const action = body.action || 'pause';
    const adminDb = getAdminDb();
    const col = adminDb.collection(PLAN_QUEUE_ITEMS_COLLECTION);

    if (action === 'dismiss' && body.itemId) {
      await col.doc(body.itemId).delete();
      return NextResponse.json({ ok: true });
    }

    if (action === 'clear_finished') {
      const snap = await col.get();
      const batch = adminDb.batch();
      let deleted = 0;
      snap.forEach((d) => {
        const st = String(d.get('status') || '');
        if (st === 'completed' || st === 'error' || st === 'paused') {
          batch.delete(d.ref);
          deleted += 1;
        }
      });
      if (deleted > 0) await batch.commit();
      return NextResponse.json({ ok: true, deleted });
    }

    if (action === 'pause') {
      const batch = adminDb.batch();
      if (body.itemId) {
        batch.update(col.doc(body.itemId), {
          status: 'paused',
          updatedAtMs: Date.now(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else if (body.queueGroupId) {
        const snap = await col.where('queueGroupId', '==', body.queueGroupId).get();
        snap.forEach((d) => {
          if (d.get('status') === 'queued') {
            batch.update(d.ref, {
              status: 'paused',
              updatedAtMs: Date.now(),
              updatedAt: FieldValue.serverTimestamp(),
            });
          }
        });
      }
      await batch.commit();
      return NextResponse.json({ ok: true });
    }

    if (action === 'retry' && body.itemId) {
      const docRef = col.doc(body.itemId);
      const snap = await docRef.get();
      if (!snap.exists) {
        return NextResponse.json({ error: 'Item de fila não encontrado.' }, { status: 404 });
      }
      const data = snap.data() || {};
      const queueGroupId = String(data.queueGroupId || crypto.randomUUID());
      const newRunId = crypto.randomUUID();

      await docRef.update({
        queueGroupId,
        runId: newRunId,
        status: 'queued',
        errorMessage: '',
        updatedAtMs: Date.now(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      const origin = resolveOriginFromRequest(req);
      await dispatchSignedQueueStep({
        origin,
        path: '/api/catalogo/ai-plan-department-queue/step',
        resourceId: queueGroupId,
        runId: newRunId,
        payload: { queueGroupId, runId: newRunId },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === 'resume' && body.queueGroupId) {
      const snap = await col.where('queueGroupId', '==', body.queueGroupId).get();
      const newRunId = crypto.randomUUID();
      const batch = adminDb.batch();
      let resumed = 0;
      snap.forEach((d) => {
        const st = String(d.get('status') || '');
        if (st === 'paused' || st === 'error' || st === 'queued') {
          batch.update(d.ref, {
            runId: newRunId,
            status: 'queued',
            errorMessage: '',
            updatedAtMs: Date.now(),
            updatedAt: FieldValue.serverTimestamp(),
          });
          resumed += 1;
        }
      });
      if (resumed > 0) {
        await batch.commit();
        const origin = resolveOriginFromRequest(req);
        await dispatchSignedQueueStep({
          origin,
          path: '/api/catalogo/ai-plan-department-queue/step',
          resourceId: body.queueGroupId,
          runId: newRunId,
          payload: { queueGroupId: body.queueGroupId, runId: newRunId },
        });
      }
      return NextResponse.json({ ok: true, resumed });
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao atualizar fila de planejamento.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
