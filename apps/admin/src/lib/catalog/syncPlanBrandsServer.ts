import { COLLECTIONS } from '@/lib/firestore/collections';
import { createDocData, queryDocs, updateDocData } from '@/lib/firestore/db';
import {
  normalizeBrandCode,
  normalizeBrandSlug,
} from '@/lib/firestore/brandService';
import { normalizeBrandKey } from '@/lib/catalog/categoryPlansService';

export interface SyncBrandCandidate {
  brandId?: string;
  name: string;
  logoUrl?: string;
  description?: string;
  estimatedTotal?: number;
}

interface ExistingBrandDoc {
  id: string;
  name?: string;
  logoUrl?: string;
  departmentIds?: string[];
  departmentNames?: string[];
  categoryIds?: string[];
  isActive?: boolean;
}

export async function syncAiBrandsToCatalog(params: {
  candidates: SyncBrandCandidate[];
  departmentId?: string;
  departmentName?: string;
  categoryId?: string;
  preloadedBrands?: ExistingBrandDoc[];
}): Promise<SyncBrandCandidate[]> {
  const {
    candidates,
    departmentId = '',
    departmentName = '',
    categoryId = '',
    preloadedBrands,
  } = params;

  const existingList =
    preloadedBrands ||
    (await queryDocs<ExistingBrandDoc>(COLLECTIONS.BRANDS || 'brands').catch(() => []));

  const byKey = new Map<string, ExistingBrandDoc>();
  for (const doc of existingList) {
    const key = normalizeBrandKey(String(doc.name || ''));
    if (key) byKey.set(key, doc);
  }

  const resolved: SyncBrandCandidate[] = [];

  for (const cand of candidates) {
    const cleanName = cand.name.trim();
    const key = normalizeBrandKey(cleanName);
    if (!key) continue;

    const validLogoUrl =
      typeof cand.logoUrl === 'string' && /^https?:\/\//i.test(cand.logoUrl.trim())
        ? cand.logoUrl.trim()
        : undefined;

    if (cleanName === 'Fabricantes Líderes (Geral)') {
      resolved.push(cand);
      continue;
    }

    const existing = byKey.get(key);
    if (existing) {
      const existingLogo =
        typeof existing.logoUrl === 'string' && existing.logoUrl.trim()
          ? existing.logoUrl.trim()
          : undefined;
      const finalLogo = existingLogo || validLogoUrl;

      const patch: Record<string, unknown> = {};
      if (!existingLogo && validLogoUrl) {
        patch.logoUrl = validLogoUrl;
        patch.logoSource = 'external';
        patch.logoIsExternal = true;
      }

      const prevDepts = Array.isArray(existing.departmentIds) ? existing.departmentIds : [];
      if (departmentId && !prevDepts.includes(departmentId)) {
        patch.departmentIds = [...prevDepts, departmentId];
        const prevDeptNames = Array.isArray(existing.departmentNames)
          ? existing.departmentNames
          : [];
        if (departmentName && !prevDeptNames.includes(departmentName)) {
          patch.departmentNames = [...prevDeptNames, departmentName];
        }
      }

      const prevCats = Array.isArray(existing.categoryIds) ? existing.categoryIds : [];
      if (categoryId && !prevCats.includes(categoryId)) {
        patch.categoryIds = [...prevCats, categoryId];
      }

      if (Object.keys(patch).length > 0) {
        patch.updatedAtMs = Date.now();
        await updateDocData(COLLECTIONS.BRANDS || 'brands', existing.id, patch).catch(
          () => undefined
        );
      }

      resolved.push({
        ...cand,
        brandId: existing.id,
        name: String(existing.name || cleanName).trim(),
        logoUrl: finalLogo,
      });
      continue;
    }

    // Cria nova marca automaticamente no catálogo (COLLECTIONS.BRANDS)
    const now = Date.now();
    try {
      const createdId = await createDocData(COLLECTIONS.BRANDS || 'brands', {
        name: cleanName,
        slug: normalizeBrandSlug(cleanName),
        code: normalizeBrandCode(cleanName),
        logoUrl: validLogoUrl || '',
        logoSource: validLogoUrl ? 'external' : 'none',
        logoIsExternal: Boolean(validLogoUrl),
        websiteUrl: '',
        country: '',
        description: cand.description?.trim() || '',
        sectionTypes: [],
        departmentIds: departmentId ? [departmentId] : [],
        departmentNames: departmentName ? [departmentName] : [],
        categoryIds: categoryId ? [categoryId] : [],
        isAuthorizedDistributor: false,
        isFeatured: false,
        isActive: true,
        productCount: 0,
        createdByAi: true,
        createdAtMs: now,
        updatedAtMs: now,
      });

      byKey.set(key, {
        id: createdId,
        name: cleanName,
        logoUrl: validLogoUrl,
        departmentIds: departmentId ? [departmentId] : [],
        categoryIds: categoryId ? [categoryId] : [],
      });

      resolved.push({
        ...cand,
        brandId: createdId,
        logoUrl: validLogoUrl,
      });
    } catch {
      resolved.push(cand);
    }
  }

  return resolved;
}
