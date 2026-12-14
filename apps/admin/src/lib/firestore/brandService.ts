import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  Unsubscribe,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from './collections';
import { applyLedgerDeltaClient } from '@/lib/ledger/ledgerClient';
import { BrandInput, BrandLogoSource, BrandRecord } from '@/types/brands';

export function normalizeBrandSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeBrandCode(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 16);
}

export function subscribeBrands(
  onChange: (brands: BrandRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, COLLECTIONS.BRANDS), orderBy('name', 'asc'));

  return onSnapshot(
    q,
    (snap) => {
      const items: BrandRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const logoUrl = String(data.logoUrl || '');
        const inferredExternal = Boolean(
          logoUrl && !logoUrl.includes('firebasestorage.googleapis.com')
        );
        const logoIsExternal =
          typeof data.logoIsExternal === 'boolean'
            ? data.logoIsExternal
            : inferredExternal;
        const logoSource: BrandLogoSource =
          (data.logoSource as BrandLogoSource) ||
          (logoUrl ? (logoIsExternal ? 'external' : 'storage') : 'none');

        return {
          id: d.id,
          name: String(data.name || ''),
          slug: String(data.slug || d.id),
          code: String(data.code || ''),
          logoUrl,
          logoSource,
          logoIsExternal,
          websiteUrl: String(data.websiteUrl || ''),
          country: String(data.country || ''),
          description: String(data.description || ''),
          sectionTypes: Array.isArray(data.sectionTypes)
            ? data.sectionTypes.map(String)
            : [],
          departmentIds: Array.isArray(data.departmentIds)
            ? data.departmentIds.map(String)
            : [],
          departmentNames: Array.isArray(data.departmentNames)
            ? data.departmentNames.map(String)
            : [],
          categoryIds: Array.isArray(data.categoryIds)
            ? data.categoryIds.map(String)
            : [],
          isAuthorizedDistributor: Boolean(data.isAuthorizedDistributor),
          isFeatured: Boolean(data.isFeatured),
          isActive: data.isActive !== false,
          productCount: Number(data.productCount || 0),
          createdAtMs: Number(data.createdAtMs || Date.now()),
          updatedAtMs: Number(data.updatedAtMs || Date.now()),
        };
      });
      onChange(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function createBrand(input: BrandInput): Promise<string> {
  const name = input.name.trim();
  if (!name) throw new Error('Nome da marca é obrigatório.');

  const now = Date.now();
  const payload = {
    ...input,
    name,
    slug: normalizeBrandSlug(input.slug || name),
    code: normalizeBrandCode(input.code || name),
    createdAtMs: now,
    updatedAtMs: now,
  };

  const ref = await addDoc(collection(db, COLLECTIONS.BRANDS), payload);
  try {
    const deptIds = Array.isArray(input.departmentIds) ? input.departmentIds : [];
    await applyLedgerDeltaClient({
      global: {
        'catalog.brandsTotal': 1,
        ...(input.isActive !== false ? { 'catalog.brandsActive': 1 } : {}),
      },
      entities: [
        {
          entityType: 'brand',
          entityId: ref.id,
          entityName: name,
          deltas: {
            categoriesCount: Array.isArray(input.categoryIds) ? input.categoryIds.length : 0,
          },
        },
        ...deptIds.map((deptId) => ({
          entityType: 'department' as const,
          entityId: String(deptId),
          deltas: { brandsCount: 1 },
        })),
      ],
    });
  } catch {
    // não-bloqueante
  }
  return ref.id;
}

export async function updateBrand(
  id: string,
  input: Partial<BrandInput>
): Promise<void> {
  const patch: Record<string, unknown> = {
    ...input,
    updatedAtMs: Date.now(),
  };

  if (typeof input.name === 'string') {
    patch.name = input.name.trim();
  }
  if (typeof input.slug === 'string') {
    patch.slug = normalizeBrandSlug(input.slug || String(input.name || ''));
  }
  if (typeof input.code === 'string') {
    patch.code = normalizeBrandCode(input.code || String(input.name || ''));
  }

  await updateDoc(doc(db, COLLECTIONS.BRANDS, id), patch);
}

export async function deleteBrand(id: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTIONS.BRANDS, id));
  try {
    await applyLedgerDeltaClient({
      global: {
        'catalog.brandsTotal': -1,
        'catalog.brandsActive': -1,
      },
    });
  } catch {
    // não-bloqueante
  }
}
