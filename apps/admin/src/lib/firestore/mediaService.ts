import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  Unsubscribe,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { db, storage } from '@/lib/firebase';
import {
  detectMediaType,
  MediaAsset,
  MediaType,
  MediaVisibility,
  StorageMetrics,
} from '@/types/media';

const MEDIA_COLLECTION = 'media_library';
const MAX_MEDIA_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export function subscribeMediaAssets(
  isSuperAdmin: boolean,
  onChange: (assets: MediaAsset[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, MEDIA_COLLECTION),
    orderBy('createdAtMs', 'desc')
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: MediaAsset[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || data.originalFileName || 'Sem nome'),
            originalFileName: String(data.originalFileName || data.name || ''),
            url: String(data.url || ''),
            storagePath: String(data.storagePath || ''),
            mimeType: String(data.mimeType || 'application/octet-stream'),
            mediaType: (data.mediaType as MediaType) || 'other',
            sizeBytes: Number(data.sizeBytes || 0),
            visibility: (data.visibility as MediaVisibility) || 'public',
            folder: String(data.folder || 'geral'),
            uploadedByEmail: String(data.uploadedByEmail || 'admin@incomtec.com.br'),
            uploadedByRole: data.uploadedByRole ? String(data.uploadedByRole) : undefined,
            createdAtMs: Number(data.createdAtMs || Date.now()),
            updatedAtMs: Number(data.updatedAtMs || Date.now()),
          };
        })
        .filter((asset) => isSuperAdmin || asset.visibility !== 'private');

      onChange(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function uploadMediaAsset(
  file: File,
  options: {
    name?: string;
    visibility?: MediaVisibility;
    folder?: string;
    uploadedByEmail?: string;
    uploadedByRole?: string;
  } = {}
): Promise<MediaAsset> {
  if (file.size > MAX_MEDIA_SIZE_BYTES) {
    throw new Error('Arquivo excede o limite máximo de 50 MB.');
  }

  const visibility: MediaVisibility = options.visibility || 'public';
  const folder = (options.folder || 'geral').replace(/^\/+|\/+$/g, '');
  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `media-library/${visibility}/${folder}/${Date.now()}-${safeFileName}`;
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, file, {
    contentType: file.type || 'application/octet-stream',
  });
  const url = await getDownloadURL(storageRef);

  const now = Date.now();
  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const displayName = options.name?.trim() || baseName || file.name;
  const mediaType = detectMediaType(file.type, file.name);

  const payload = {
    name: displayName,
    originalFileName: file.name,
    url,
    storagePath,
    mimeType: file.type || 'application/octet-stream',
    mediaType,
    sizeBytes: file.size,
    visibility,
    folder,
    uploadedByEmail: options.uploadedByEmail || 'admin@incomtec.com.br',
    uploadedByRole: options.uploadedByRole || 'admin',
    createdAtMs: now,
    updatedAtMs: now,
  };

  const docRef = await addDoc(collection(db, MEDIA_COLLECTION), payload);
  return {
    id: docRef.id,
    ...payload,
  };
}

export async function renameMediaAsset(id: string, newName: string): Promise<void> {
  const cleanName = newName.trim();
  if (!cleanName) throw new Error('O nome da mídia não pode ficar vazio.');
  await updateDoc(doc(db, MEDIA_COLLECTION, id), {
    name: cleanName,
    updatedAtMs: Date.now(),
  });
}

export async function updateMediaVisibility(
  id: string,
  visibility: MediaVisibility
): Promise<void> {
  await updateDoc(doc(db, MEDIA_COLLECTION, id), {
    visibility,
    updatedAtMs: Date.now(),
  });
}

export async function deleteMediaAsset(asset: MediaAsset): Promise<void> {
  if (asset.storagePath) {
    try {
      await deleteObject(ref(storage, asset.storagePath));
    } catch {
      // Ignora caso o objeto já tenha sido removido do Storage
    }
  }
  await deleteDoc(doc(db, MEDIA_COLLECTION, asset.id));
}

export function calculateStorageMetrics(assets: MediaAsset[]): StorageMetrics {
  const byType: Record<MediaType, { count: number; bytes: number }> = {
    image: { count: 0, bytes: 0 },
    video: { count: 0, bytes: 0 },
    pdf: { count: 0, bytes: 0 },
    spreadsheet: { count: 0, bytes: 0 },
    document: { count: 0, bytes: 0 },
    other: { count: 0, bytes: 0 },
  };

  let totalBytes = 0;
  let publicCount = 0;
  let publicBytes = 0;
  let privateCount = 0;
  let privateBytes = 0;

  for (const asset of assets) {
    const size = Number(asset.sizeBytes || 0);
    totalBytes += size;
    byType[asset.mediaType].count += 1;
    byType[asset.mediaType].bytes += size;

    if (asset.visibility === 'private') {
      privateCount += 1;
      privateBytes += size;
    } else {
      publicCount += 1;
      publicBytes += size;
    }
  }

  return {
    totalCount: assets.length,
    totalBytes,
    publicCount,
    publicBytes,
    privateCount,
    privateBytes,
    byType,
  };
}
