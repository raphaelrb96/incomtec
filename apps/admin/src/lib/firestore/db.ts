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
      ...data,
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
    ...data,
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
