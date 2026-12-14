import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { applyLedgerDeltaClient } from '@/lib/ledger/ledgerClient';
import type { Lead, LeadNote, Stage } from '@/types/crm';

function leadsCollection(tenantId: string) {
  return collection(db, 'tenants', tenantId, 'leads');
}

function leadDoc(tenantId: string, leadId: string) {
  return doc(db, 'tenants', tenantId, 'leads', leadId);
}

function leadNotesCollection(tenantId: string, leadId: string) {
  return collection(db, 'tenants', tenantId, 'leads', leadId, 'notes');
}

function countersDoc(tenantId: string) {
  return doc(db, 'tenants', tenantId, 'metadata', 'counters');
}

export function subscribeAllLeads(
  tenantId: string,
  onData: (leads: Lead[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(leadsCollection(tenantId), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Lead, 'id'>),
        }))
      );
    },
    (err) => onError?.(err)
  );
}

export function subscribeLeads(
  tenantId: string,
  pipelineId: string,
  onData: (leads: Lead[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(
    leadsCollection(tenantId),
    where('pipelineId', '==', pipelineId),
    orderBy('stageOrder', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Lead, 'id'>),
        }))
      );
    },
    (err) => onError?.(err)
  );
}

export async function addLead(
  tenantId: string,
  input: Omit<Lead, 'id' | 'tenantId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const nowMs = Date.now();
  const normalizedPhone = input.phone ? input.phone.replace(/\D/g, '') : undefined;

  const ref = await addDoc(leadsCollection(tenantId), {
    ...input,
    ...(normalizedPhone ? { phone: normalizedPhone } : {}),
    tenantId,
    globalOrder: nowMs,
    stageOrder: nowMs,
    initialContactAt: serverTimestamp(),
    lastInteraction: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(
    countersDoc(tenantId),
    {
      totalLeads: increment(1),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  try {
    const stageKey = String(input.status || 'new_lead');
    const assignedUid =
      (input as { assignedTo?: string; assignedToId?: string }).assignedTo ||
      (input as { assignedToId?: string }).assignedToId;
    await applyLedgerDeltaClient({
      global: {
        'commercial.leadsTotal': 1,
        [`commercial.leadsByStage.${stageKey}`]: 1,
      },
      period: { deltas: { leadsCreated: 1 } },
      ...(assignedUid
        ? {
            user: {
              uid: String(assignedUid),
              deltas: {
                leadsAssigned: 1,
                [`leadsByStage.${stageKey}`]: 1,
              },
            },
          }
        : {}),
    });
  } catch {
    // não-bloqueante
  }

  return ref.id;
}

export async function updateLead(
  tenantId: string,
  leadId: string,
  data: Partial<Omit<Lead, 'id' | 'tenantId' | 'createdAt'>>
): Promise<void> {
  await updateDoc(leadDoc(tenantId, leadId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteLead(tenantId: string, leadId: string): Promise<void> {
  await deleteDoc(leadDoc(tenantId, leadId));
  await setDoc(
    countersDoc(tenantId),
    {
      totalLeads: increment(-1),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  try {
    await applyLedgerDeltaClient({
      global: { 'commercial.leadsTotal': -1 },
    });
  } catch {
    // não-bloqueante
  }
}

/**
 * Fluxo crítico de transição de etapa:
 * 1. Atualiza status, stageOrder e pipelineId do lead
 * 2. Registra evento de conversão (Meta Ads e/ou Google Ads) configurado na etapa
 * 3. Grava nota de sistema na timeline do lead
 */
export async function updateLeadStatus(
  tenantId: string,
  leadId: string,
  targetStageId: string,
  stageSnapshot?: Stage
): Promise<{
  triggeredEvents: string[];
}> {
  let stage = stageSnapshot;
  if (!stage) {
    const stageSnap = await getDoc(doc(db, 'stages', targetStageId));
    if (stageSnap.exists()) {
      stage = { id: stageSnap.id, ...(stageSnap.data() as Omit<Stage, 'id'>) };
    }
  }

  const triggeredEvents: string[] = [];
  if (stage?.metaConversionEventName) {
    triggeredEvents.push(`Meta:${stage.metaConversionEventName}`);
  }
  if (stage?.googleConversionEventName) {
    triggeredEvents.push(`Google:${stage.googleConversionEventName}`);
  }

  const updatePayload: Record<string, unknown> = {
    status: targetStageId,
    stageOrder: Date.now(),
    lastInteraction: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (stage?.pipelineId) {
    updatePayload.pipelineId = stage.pipelineId;
  }

  if (triggeredEvents.length > 0) {
    updatePayload.lastConversionEvent = triggeredEvents.join(' | ');
    updatePayload.lastConversionEventAt = serverTimestamp();
  }

  await updateDoc(leadDoc(tenantId, leadId), updatePayload);

  if (stage) {
    await addDoc(leadNotesCollection(tenantId, leadId), {
      leadId,
      type: 'system',
      content:
        triggeredEvents.length > 0
          ? `Movido para "${stage.name}". Conversões disparadas: ${triggeredEvents.join(', ')}.`
          : `Movido para a etapa "${stage.name}".`,
      metadata: {
        stageId: stage.id,
        stageName: stage.name,
        triggeredEvents,
      },
      createdAt: serverTimestamp(),
    });
  }

  return { triggeredEvents };
}

export function subscribeLeadNotes(
  tenantId: string,
  leadId: string,
  onData: (notes: LeadNote[]) => void
): Unsubscribe {
  const q = query(leadNotesCollection(tenantId, leadId), orderBy('createdAt', 'desc'));
  return onSnapshot(q, (snap) => {
    onData(
      snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<LeadNote, 'id'>),
      }))
    );
  });
}

export async function addLeadNote(
  tenantId: string,
  leadId: string,
  content: string,
  type: 'user' | 'system' = 'user'
): Promise<string> {
  const ref = await addDoc(leadNotesCollection(tenantId, leadId), {
    leadId,
    content,
    type,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}
