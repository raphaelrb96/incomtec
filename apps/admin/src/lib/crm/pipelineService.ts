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
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import type { Pipeline } from '@/types/crm';

export const DEFAULT_TENANT_ID = 'incomtec';

export function subscribePipelines(
  tenantId: string,
  onData: (pipelines: Pipeline[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, COLLECTIONS.PIPELINES),
    where('tenantId', '==', tenantId),
    orderBy('order', 'asc')
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Pipeline, 'id'>),
        }))
      );
    },
    (err) => onError?.(err)
  );
}

export async function createPipeline(
  tenantId: string,
  input: Pick<Pipeline, 'name' | 'description' | 'isDefault' | 'order' | 'config'>
): Promise<string> {
  const ref = await addDoc(collection(db, COLLECTIONS.PIPELINES), {
    tenantId,
    name: input.name,
    description: input.description ?? '',
    isDefault: Boolean(input.isDefault),
    order: input.order ?? 0,
    config: input.config ?? {
      sorting: { field: 'updatedAt', direction: 'desc' },
      display: {
        showEmail: true,
        showPhone: true,
        showTags: true,
        showValue: true,
        showDocument: true,
      },
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updatePipeline(
  pipelineId: string,
  data: Partial<Omit<Pipeline, 'id' | 'tenantId'>>
): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.PIPELINES, pipelineId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deletePipeline(pipelineId: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTIONS.PIPELINES, pipelineId));
}

export async function ensureDefaultPipeline(tenantId: string): Promise<Pipeline> {
  const q = query(
    collection(db, COLLECTIONS.PIPELINES),
    where('tenantId', '==', tenantId),
    orderBy('order', 'asc')
  );
  const snap = await getDocs(q);
  if (!snap.empty) {
    const first = snap.docs[0];
    return { id: first.id, ...(first.data() as Omit<Pipeline, 'id'>) };
  }

  const id = await createPipeline(tenantId, {
    name: 'Funil de Vendas B2B',
    description: 'Prospecção comercial, apresentação e conversão em cotações',
    isDefault: true,
    order: 0,
  });

  return {
    id,
    tenantId,
    name: 'Funil de Vendas B2B',
    description: 'Prospecção comercial, apresentação e conversão em cotações',
    isDefault: true,
    order: 0,
  };
}
