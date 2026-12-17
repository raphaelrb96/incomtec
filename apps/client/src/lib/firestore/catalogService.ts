import { collection, getDocs, limit, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from './collections';
import { getEntityLedgerMap } from './ledgerClient';

export interface CategoryAttributeSpec {
  code: string;
  name: string;
  unit?: string;
  isFilterable: boolean;
  showInParametricTable: boolean;
}

export interface RealDepartmentItem {
  id: string;
  code?: string;
  name: string;
  slug: string;
  sectionType?: string;
  description?: string;
  coverImageUrl?: string;
  imageUrl?: string;
  categoryCount: number;
  productCount: number;
  isFeatured?: boolean;
  sortTimestamp: number;
}

export interface RealCategoryItem {
  id: string;
  code?: string;
  name: string;
  slug: string;
  description?: string;
  departmentId?: string;
  departmentName?: string;
  departmentSlug?: string;
  parentId?: string;
  coverImageUrl?: string;
  imageUrl?: string;
  productCount?: number;
  attributeTemplates: CategoryAttributeSpec[];
  isFeatured?: boolean;
  sortTimestamp: number;
}

export interface RealBrandItem {
  id: string;
  name: string;
  slug: string;
  code?: string;
  logoUrl?: string;
  country?: string;
  sectionTypes?: string[];
  isFeatured?: boolean;
  isAuthorizedDistributor?: boolean;
  productCount?: number;
}

export interface RealProductItem {
  id: string;
  sku: string;
  partNumber: string;
  name: string;
  slug: string;
  description?: string;
  manufacturerName: string;
  categoryId?: string;
  categorySlug?: string;
  categoryName?: string;
  departmentId?: string;
  departmentSlug?: string;
  departmentName?: string;
  subcategoryId?: string;
  subcategorySlug?: string;
  subcategoryName?: string;
  basePrice: number;
  promotionalPrice?: number;
  moq: number;
  tierPrices?: Array<{ minQuantity: number; unitPrice: number }>;
  imageUrl?: string;
  gallery?: string[];
  specifications?: Array<{ name: string; value: string; code?: string; unit?: string }>;
  documents?: Array<{ title: string; url: string; type?: string }>;
  stockQuantity?: number;
  condition?: string;
  status: string;
}

let taxonomyPromise: Promise<{
  departments: RealDepartmentItem[];
  categories: RealCategoryItem[];
}> | null = null;

export function getRealTaxonomy(forceRefresh = false): Promise<{
  departments: RealDepartmentItem[];
  categories: RealCategoryItem[];
}> {
  if (!forceRefresh && taxonomyPromise) {
    return taxonomyPromise;
  }

  taxonomyPromise = (async () => {
    try {
      const [snap, deptLedgerMap, catLedgerMap] = await Promise.all([
        getDocs(collection(db, COLLECTIONS.CATEGORIES)),
        getEntityLedgerMap('department'),
        getEntityLedgerMap('category'),
      ]);
      const departments: RealDepartmentItem[] = [];
      const categories: RealCategoryItem[] = [];

      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        if (data.isActive === false) return;

        const cover = String(
          data.coverImageUrl || data.bannerUrl || data.imageUrl || ''
        ).trim();

        const toMs = (val: unknown): number => {
          if (typeof val === 'number') return val;
          if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
            return (val as { toMillis: () => number }).toMillis();
          }
          if (val && typeof val === 'object' && 'seconds' in val) {
            return Number((val as { seconds: number }).seconds) * 1000;
          }
          return 0;
        };

        const sortTimestamp = Math.max(
          toMs(data.updatedAt),
          toMs(data.updatedAtMs),
          toMs(data.createdAt),
          toMs(data.createdAtMs)
        );

        const isDept =
          data.nodeType === 'department' ||
          data.type === 'department' ||
          data.kind === 'department' ||
          (!data.departmentId && !data.parentId && !data.categoryId);

        if (isDept) {
          departments.push({
            id: d.id,
            code: data.code ? String(data.code) : undefined,
            name: String(data.name || data.title || 'Departamento'),
            slug: String(data.slug || d.id),
            sectionType: data.sectionType ? String(data.sectionType) : undefined,
            description: data.description ? String(data.description) : undefined,
            coverImageUrl: cover || undefined,
            imageUrl: cover || undefined,
            categoryCount: Number(data.categoryCount ?? 0),
            productCount: Number(data.productCount ?? 0),
            isFeatured: Boolean(data.isFeatured ?? false),
            sortTimestamp,
          });
        } else {
          const templates = Array.isArray(data.attributeTemplates)
            ? (data.attributeTemplates as Array<Record<string, unknown>>).map((t) => ({
                code: String(t.code || t.name || ''),
                name: String(t.name || t.code || 'Atributo'),
                unit: t.unit ? String(t.unit) : undefined,
                isFilterable: t.isFilterable !== false,
                showInParametricTable: t.showInParametricTable !== false,
              }))
            : [];

          categories.push({
            id: d.id,
            code: data.code ? String(data.code) : undefined,
            name: String(data.name || data.title || 'Categoria'),
            slug: String(data.slug || d.id),
            description: data.description ? String(data.description) : undefined,
            departmentId: data.departmentId ? String(data.departmentId) : undefined,
            departmentName: data.departmentName ? String(data.departmentName) : undefined,
            departmentSlug: data.departmentSlug ? String(data.departmentSlug) : undefined,
            parentId: data.parentId ? String(data.parentId) : undefined,
            coverImageUrl: cover || undefined,
            imageUrl: cover || undefined,
            productCount: typeof data.productCount === 'number' ? data.productCount : undefined,
            attributeTemplates: templates,
            isFeatured: Boolean(data.isFeatured ?? false),
            sortTimestamp,
          });
        }
      });

      const deptMap = new Map<string, RealDepartmentItem>();
      departments.forEach((dept) => deptMap.set(dept.id, dept));

      const countByDept = new Map<string, number>();
      categories.forEach((cat) => {
        if (cat.departmentId) {
          countByDept.set(cat.departmentId, (countByDept.get(cat.departmentId) ?? 0) + 1);
          const parent = deptMap.get(cat.departmentId);
          if (parent) {
            if (!cat.departmentName) cat.departmentName = parent.name;
            if (!cat.departmentSlug) cat.departmentSlug = parent.slug;
          }
        }
      });

      departments.forEach((dept) => {
        const ledger = deptLedgerMap.get(dept.id);
        const realCount = countByDept.get(dept.id) ?? 0;
        if (ledger) {
          dept.productCount = Number(ledger.productsPublished ?? ledger.productsTotal ?? dept.productCount);
          const ledgerCatCount = Number(ledger.categoriesCount ?? 0) + Number(ledger.subcategoriesCount ?? 0);
          if (ledgerCatCount > 0) dept.categoryCount = ledgerCatCount;
          else if (realCount > 0) dept.categoryCount = realCount;
        } else if (realCount > 0) {
          dept.categoryCount = realCount;
        }
      });

      categories.forEach((cat) => {
        const ledger = catLedgerMap.get(cat.id);
        if (ledger) {
          cat.productCount = Number(ledger.productsPublished ?? ledger.productsTotal ?? cat.productCount ?? 0);
        }
      });

      departments.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      categories.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

      return { departments, categories };
    } catch {
      return { departments: [], categories: [] };
    }
  })();

  return taxonomyPromise;
}

export async function getCategoryBySlugOrId(
  slugOrId: string
): Promise<{ category: RealCategoryItem | null; department: RealDepartmentItem | null }> {
  const { departments, categories } = await getRealTaxonomy();
  const decoded = decodeURIComponent(slugOrId).toLowerCase();
  const category =
    categories.find(
      (c) => c.slug.toLowerCase() === decoded || c.id.toLowerCase() === decoded
    ) ?? null;
  const department = category?.departmentId
    ? departments.find((d) => d.id === category.departmentId) ?? null
    : null;
  return { category, department };
}

export function normalizeSectionLabel(sectionType?: string): string {
  if (!sectionType) return 'Outros Setores';
  const raw = sectionType.trim();
  const lower = raw.toLowerCase();
  if (
    lower === 'electronic components' ||
    lower === 'componentes eletronicos' ||
    lower === 'componentes eletrônicos'
  ) {
    return 'Componentes Eletrônicos';
  }
  if (
    lower === 'automacao industrial' ||
    lower === 'automação industrial' ||
    lower === 'industrial automation'
  ) {
    return 'Automação Industrial';
  }
  if (lower === 'general' || lower === 'geral') {
    return 'Geral / Outros';
  }
  return raw;
}

let brandsPromise: Promise<RealBrandItem[]> | null = null;

export function getRealBrands(forceRefresh = false): Promise<RealBrandItem[]> {
  if (!forceRefresh && brandsPromise) return brandsPromise;

  brandsPromise = (async () => {
    const brandLedgerMap = await getEntityLedgerMap('brand');
    const candidateCollections = [COLLECTIONS.BRANDS, 'manufacturers'];
    for (const colName of candidateCollections) {
      try {
        const snap = await getDocs(collection(db, colName));
        if (!snap.empty) {
          return snap.docs
            .map((d) => {
              const data = d.data() as Record<string, unknown>;
              if (data.isActive === false) return null;
              const rawLogo = String(
                data.logoUrl || data.logo || data.imageUrl || ''
              ).trim();
              const ledger = brandLedgerMap.get(d.id);
              return {
                id: d.id,
                name: String(data.name || data.title || d.id),
                slug: String(data.slug || d.id),
                code: data.code ? String(data.code) : undefined,
                logoUrl: rawLogo || undefined,
                country: data.country ? String(data.country) : undefined,
                sectionTypes: Array.isArray(data.sectionTypes)
                  ? data.sectionTypes.map(String)
                  : [],
                isFeatured: Boolean(data.isFeatured ?? false),
                isAuthorizedDistributor: Boolean(data.isAuthorizedDistributor ?? false),
                productCount: ledger
                  ? Number(ledger.productsPublished ?? ledger.productsTotal ?? 0)
                  : Number(data.productCount ?? 0),
              } as RealBrandItem;
            })
            .filter((b): b is RealBrandItem => b !== null)
            .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        }
      } catch {
        // tenta próxima coleção
      }
    }
    return [];
  })();

  return brandsPromise;
}

function mapProductDoc(id: string, data: Record<string, unknown>): RealProductItem {
  const media = Array.isArray(data.media)
    ? (data.media as Array<{ url?: string; isPrimary?: boolean }>)
    : [];
  const gallery = media.map((m) => m.url).filter((u): u is string => Boolean(u));
  const primaryImg =
    media.find((m) => m.isPrimary)?.url ||
    gallery[0] ||
    (data.imageUrl ? String(data.imageUrl) : undefined);

  const specifications = Array.isArray(data.specifications)
    ? (data.specifications as Array<Record<string, unknown>>).map((s) => ({
        name: String(s.name || ''),
        value: String(s.value || ''),
        code: s.code ? String(s.code) : undefined,
        unit: s.unit ? String(s.unit) : undefined,
      }))
    : [];

  const documents = Array.isArray(data.documents)
    ? (data.documents as Array<Record<string, unknown>>).map((docItem) => ({
        title: String(docItem.title || 'Documento Técnico'),
        url: String(docItem.url || '#'),
        type: docItem.type ? String(docItem.type) : undefined,
      }))
    : [];

  return {
    id,
    sku: String(data.sku || id),
    partNumber: String(data.partNumber || data.mpn || data.sku || id),
    name: String(data.name || data.title || 'Produto Industrial'),
    slug: String(data.slug || id),
    description: data.description ? String(data.description) : undefined,
    manufacturerName: String(data.manufacturerName || data.brand || 'INCOMTEC'),
    categoryId: data.categoryId ? String(data.categoryId) : undefined,
    categorySlug: data.categorySlug ? String(data.categorySlug) : undefined,
    categoryName: data.categoryName ? String(data.categoryName) : undefined,
    departmentId: data.departmentId ? String(data.departmentId) : undefined,
    departmentSlug: data.departmentSlug ? String(data.departmentSlug) : undefined,
    departmentName: data.departmentName ? String(data.departmentName) : undefined,
    subcategoryId: data.subcategoryId ? String(data.subcategoryId) : undefined,
    subcategorySlug: data.subcategorySlug ? String(data.subcategorySlug) : undefined,
    subcategoryName: data.subcategoryName ? String(data.subcategoryName) : undefined,
    basePrice: Number(data.basePrice ?? data.price ?? 0),
    promotionalPrice: data.promotionalPrice ? Number(data.promotionalPrice) : undefined,
    moq: Math.max(1, Number(data.moq ?? 1)),
    tierPrices: Array.isArray(data.tierPrices)
      ? (data.tierPrices as Array<{ minQuantity: number; unitPrice: number }>)
      : undefined,
    imageUrl: primaryImg,
    gallery: gallery.length > 0 ? gallery : primaryImg ? [primaryImg] : [],
    specifications,
    documents,
    stockQuantity:
      typeof data.stockQuantity === 'number'
        ? data.stockQuantity
        : typeof data.stock === 'number'
          ? data.stock
          : undefined,
    condition: data.condition ? String(data.condition) : 'new',
    status: String(data.status || 'published'),
  };
}

export async function getRealProducts(maxItems = 500): Promise<RealProductItem[]> {
  try {
    const q = query(collection(db, COLLECTIONS.PRODUCTS), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>))
      .filter((p) => p.status !== 'archived');
  } catch {
    return [];
  }
}

export async function getProductBySlugOrId(slugOrId: string): Promise<RealProductItem | null> {
  const all = await getRealProducts(500);
  const decoded = decodeURIComponent(slugOrId).toLowerCase();
  return (
    all.find(
      (p) =>
        p.slug.toLowerCase() === decoded ||
        p.id.toLowerCase() === decoded ||
        p.sku.toLowerCase() === decoded ||
        `${p.slug}-${p.sku}`.toLowerCase() === decoded
    ) ?? null
  );
}

export async function getProductsByCategory(
  categoryId?: string,
  categorySlug?: string
): Promise<RealProductItem[]> {
  const all = await getRealProducts(500);
  return all.filter((p) => {
    if (categoryId && p.categoryId === categoryId) return true;
    if (categorySlug && p.categorySlug?.toLowerCase() === categorySlug.toLowerCase()) return true;
    return false;
  });
}

function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export async function searchAllCatalog(rawTerm: string): Promise<{
  products: RealProductItem[];
  categories: RealCategoryItem[];
  departments: RealDepartmentItem[];
  brands: RealBrandItem[];
}> {
  const normalized = normalizeSearchText(rawTerm.trim());
  const tokens = normalized.split(/\s+/).filter(Boolean);
  const [products, taxonomy, brands] = await Promise.all([
    getRealProducts(500),
    getRealTaxonomy(),
    getRealBrands(),
  ]);

  if (tokens.length === 0) {
    return {
      products,
      categories: taxonomy.categories.slice(0, 24),
      departments: taxonomy.departments,
      brands,
    };
  }

  const matchesAllTokens = (haystack: string) => {
    const normHaystack = normalizeSearchText(haystack);
    return tokens.every((t) => normHaystack.includes(t));
  };

  const catMap = new Map<string, RealCategoryItem>();
  taxonomy.categories.forEach((c) => {
    catMap.set(c.id.toLowerCase(), c);
    catMap.set(c.slug.toLowerCase(), c);
  });

  const matchedProducts = products
    .filter((p) => {
      const cat =
        (p.categoryId ? catMap.get(p.categoryId.toLowerCase()) : undefined) ||
        (p.categorySlug ? catMap.get(p.categorySlug.toLowerCase()) : undefined);
      const specsText = (p.specifications ?? [])
        .map((s) => `${s.name} ${s.value}`)
        .join(' ');
      const haystack = `${p.name} ${p.partNumber} ${p.sku} ${p.manufacturerName} ${p.categoryName || cat?.name || ''} ${p.departmentName || cat?.departmentName || ''} ${p.description || ''} ${specsText}`;
      return matchesAllTokens(haystack);
    })
    .sort((a, b) => {
      const aExact =
        normalizeSearchText(a.partNumber) === normalized ||
        normalizeSearchText(a.sku) === normalized
          ? 2
          : normalizeSearchText(a.name).includes(normalized)
            ? 1
            : 0;
      const bExact =
        normalizeSearchText(b.partNumber) === normalized ||
        normalizeSearchText(b.sku) === normalized
          ? 2
          : normalizeSearchText(b.name).includes(normalized)
            ? 1
            : 0;
      return bExact - aExact;
    });

  return {
    products: matchedProducts,
    categories: taxonomy.categories.filter((c) =>
      matchesAllTokens(
        `${c.name} ${c.code || ''} ${c.departmentName || ''} ${c.description || ''}`
      )
    ),
    departments: taxonomy.departments.filter((d) =>
      matchesAllTokens(
        `${d.name} ${d.code || ''} ${normalizeSectionLabel(d.sectionType)}`
      )
    ),
    brands: brands.filter((b) =>
      matchesAllTokens(`${b.name} ${b.code || ''} ${b.country || ''}`)
    ),
  };
}
