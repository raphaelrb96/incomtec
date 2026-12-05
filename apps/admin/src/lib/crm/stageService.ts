import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import type { Stage } from '@/types/crm';

export const META_CONVERSION_EVENTS = [
  { value: '', label: 'Nenhum evento Meta' },
  { value: 'Lead', label: 'Meta: Lead' },
  { value: 'Contact', label: 'Meta: Contact' },
  { value: 'InitiateCheckout', label: 'Meta: InitiateCheckout' },
  { value: 'Subscribe', label: 'Meta: Subscribe' },
  { value: 'Purchase', label: 'Meta: Purchase' },
] as const;

export const GOOGLE_CONVERSION_EVENTS = [
  { value: '', label: 'Nenhum evento Google' },
  { value: 'generate_lead', label: 'Google: generate_lead' },
  { value: 'contact', label: 'Google: contact' },
  { value: 'qualify_lead', label: 'Google: qualify_lead' },
  { value: 'begin_checkout', label: 'Google: begin_checkout' },
  { value: 'purchase', label: 'Google: purchase' },
] as const;

export function subscribeStages(
  tenantId: string,
  pipelineId: string,
  onData: (stages: Stage[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, COLLECTIONS.STAGES),
    where('tenantId', '==', tenantId),
    where('pipelineId', '==', pipelineId),
    orderBy('order', 'asc')
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Stage, 'id'>),
        }))
      );
    },
    (err) => onError?.(err)
  );
}

export async function addStage(
  input: Omit<Stage, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const ref = await addDoc(collection(db, COLLECTIONS.STAGES), {
    ...input,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateStage(
  stageId: string,
  data: Partial<Omit<Stage, 'id' | 'tenantId' | 'pipelineId'>>
): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.STAGES, stageId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteStage(stageId: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTIONS.STAGES, stageId));
}

export async function batchUpdateStageOrder(
  updates: Array<{ id: string; order: number }>
): Promise<void> {
  const batch = writeBatch(db);
  updates.forEach(({ id, order }) => {
    batch.update(doc(db, COLLECTIONS.STAGES, id), {
      order,
      updatedAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

export async function initializeDefaultStages(
  tenantId: string,
  pipelineId: string
): Promise<Stage[]> {
  const q = query(
    collection(db, COLLECTIONS.STAGES),
    where('tenantId', '==', tenantId),
    where('pipelineId', '==', pipelineId),
    orderBy('order', 'asc')
  );
  const snap = await getDocs(q);
  if (!snap.empty) {
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Stage, 'id'>) }));
  }

  const defaults: Array<Omit<Stage, 'id' | 'tenantId' | 'pipelineId'>> = [
    {
      name: 'Novo Lead',
      color: '#9ca3af',
      order: 0,
      metaConversionEventName: 'Lead',
      googleConversionEventName: 'generate_lead',
    },
    {
      name: 'Contato Comercial',
      color: '#3b82f6',
      order: 1,
      metaConversionEventName: 'Contact',
      googleConversionEventName: 'contact',
    },
    {
      name: 'Apresentação / Cotação',
      color: '#f59e0b',
      order: 2,
      metaConversionEventName: 'InitiateCheckout',
      googleConversionEventName: 'qualify_lead',
    },
    {
      name: 'Cliente Ativo / VIP',
      color: '#22c55e',
      order: 3,
      metaConversionEventName: 'Purchase',
      googleConversionEventName: 'purchase',
    },
  ];

  const batch = writeBatch(db);
  const created: Stage[] = [];
  defaults.forEach((st) => {
    const ref = doc(collection(db, COLLECTIONS.STAGES));
    batch.set(ref, {
      ...st,
      tenantId,
      pipelineId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    created.push({ id: ref.id, tenantId, pipelineId, ...st });
  });
  await batch.commit();
  return created;
}
