import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  collection,
  serverTimestamp,
  QueryConstraint,
  DocumentData,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { CollectionName } from './collections';

export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function getDocById<T = DocumentData>(
  collectionName: CollectionName,
  id: string
): Promise<(T & { id: string }) | null> {
  const ref = doc(db, collectionName, id);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as T) };
}

export async function setDocData<T extends DocumentData>(
  collectionName: CollectionName,
  id: string,
  data: T,
  merge = true
): Promise<void> {
  const ref = doc(db, collectionName, id);
  await setDoc(
    ref,
    {
      ...stripUndefined(data),
      updatedAt: serverTimestamp(),
      ...(merge ? {} : { createdAt: serverTimestamp() }),
    },
    { merge }
  );
}

export async function updateDocData<T extends DocumentData>(
  collectionName: CollectionName,
  id: string,
  data: Partial<T>
): Promise<void> {
  const ref = doc(db, collectionName, id);
  await updateDoc(ref, {
    ...stripUndefined(data),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteDocById(
  collectionName: CollectionName,
  id: string
): Promise<void> {
  const ref = doc(db, collectionName, id);
  await deleteDoc(ref);
}

export async function queryDocs<T = DocumentData>(
  collectionName: CollectionName,
  ...constraints: QueryConstraint[]
): Promise<Array<T & { id: string }>> {
  const q = query(collection(db, collectionName), ...constraints);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) }));
}
