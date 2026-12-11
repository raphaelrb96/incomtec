import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import { COLLECTIONS } from '@/lib/firestore/collections';
import type { PlanQueueLogEventType } from '@/types/ai/categoryPlan';

const PLANS_COLLECTION = COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans';

export async function recordPlanQueueLog(params: {
  planId: string;
  runId: string;
  eventType: PlanQueueLogEventType;
  stepIndex?: number;
  batchId?: string;
  batchTitle?: string;
  brandName?: string;
  subcategoryName?: string;
  subcollectionName?: string;
  model?: string;
  targetCount?: number;
  createdCount?: number;
  durationMs?: number;
  message: string;
  errorDetails?: string;
}): Promise<void> {
  const { planId, ...rest } = params;
  if (!planId) return;

  try {
    const adminDb = getAdminDb();
    const nowMs = Date.now();
    await adminDb
      .collection(PLANS_COLLECTION)
      .doc(planId)
      .collection('queue_logs')
      .add({
        planId,
        ...rest,
        createdAtMs: nowMs,
        createdAt: FieldValue.serverTimestamp(),
      });
  } catch (err) {
    console.error('[queueLogsServer] Falha não-bloqueante ao gravar log da fila:', err);
  }
}
