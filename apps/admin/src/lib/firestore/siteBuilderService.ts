import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '@/lib/firebase';
import { DEFAULT_SITE_CONFIG, SiteConfig } from '@/types/site-builder';

const CMS_COLLECTION = 'cms';
const DRAFT_DOC_ID = 'site_config_draft';
const PUBLISHED_DOC_ID = 'site_config_published';
const HISTORY_COLLECTION = 'cms/site_config_history/versions';
const AUDIT_LOGS_COLLECTION = 'auditLogs';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function mergeSiteConfig(raw?: Partial<SiteConfig> | null): SiteConfig {
  if (!raw) return structuredClone(DEFAULT_SITE_CONFIG);

  return {
    version: raw.version ?? DEFAULT_SITE_CONFIG.version,
    updatedAt: raw.updatedAt,
    theme: {
      ...DEFAULT_SITE_CONFIG.theme,
      ...(raw.theme || {}),
    },
    topbar: {
      ...DEFAULT_SITE_CONFIG.topbar,
      ...(raw.topbar || {}),
      rightLinks: raw.topbar?.rightLinks ?? DEFAULT_SITE_CONFIG.topbar.rightLinks,
    },
    header: {
      ...DEFAULT_SITE_CONFIG.header,
      ...(raw.header || {}),
    },
    sectionsOrder: (() => {
      if (!Array.isArray(raw.sectionsOrder) || raw.sectionsOrder.length === 0) {
        return DEFAULT_SITE_CONFIG.sectionsOrder;
      }
      const existingKeys = new Set(raw.sectionsOrder.map((s) => s.key));
      const missing = DEFAULT_SITE_CONFIG.sectionsOrder.filter(
        (d) => !existingKeys.has(d.key)
      );
      return [...raw.sectionsOrder, ...missing];
    })(),
    hero: {
      ...DEFAULT_SITE_CONFIG.hero,
      ...(raw.hero || {}),
      badge: {
        ...DEFAULT_SITE_CONFIG.hero.badge,
        ...(raw.hero?.badge || {}),
      },
      primaryCta: {
        ...DEFAULT_SITE_CONFIG.hero.primaryCta,
        ...(raw.hero?.primaryCta || {}),
      },
      secondaryCta: {
        ...DEFAULT_SITE_CONFIG.hero.secondaryCta,
        ...(raw.hero?.secondaryCta || {}),
      },
      metrics:
        Array.isArray(raw.hero?.metrics) && raw.hero.metrics.length > 0
          ? raw.hero.metrics
          : DEFAULT_SITE_CONFIG.hero.metrics,
      bentoCards:
        Array.isArray(raw.hero?.bentoCards) && raw.hero.bentoCards.length > 0
          ? raw.hero.bentoCards
          : DEFAULT_SITE_CONFIG.hero.bentoCards,
      offerSlides:
        Array.isArray(raw.hero?.offerSlides)
          ? raw.hero.offerSlides
          : DEFAULT_SITE_CONFIG.hero.offerSlides,
    },
    trustBar: {
      ...DEFAULT_SITE_CONFIG.trustBar,
      ...(raw.trustBar || {}),
      items:
        Array.isArray(raw.trustBar?.items) && raw.trustBar.items.length > 0
          ? raw.trustBar.items
          : DEFAULT_SITE_CONFIG.trustBar.items,
    },
    visualCategories: {
      ...DEFAULT_SITE_CONFIG.visualCategories,
      ...(raw.visualCategories || {}),
      categories:
        Array.isArray(raw.visualCategories?.categories) &&
        raw.visualCategories.categories.length > 0
          ? raw.visualCategories.categories
          : DEFAULT_SITE_CONFIG.visualCategories.categories,
    },
    featuredProducts: {
      ...DEFAULT_SITE_CONFIG.featuredProducts,
      ...(raw.featuredProducts || {}),
      items:
        Array.isArray(raw.featuredProducts?.items) &&
        raw.featuredProducts.items.length > 0
          ? raw.featuredProducts.items
          : DEFAULT_SITE_CONFIG.featuredProducts.items,
    },
    bomCtaBanner: {
      ...DEFAULT_SITE_CONFIG.bomCtaBanner,
      ...(raw.bomCtaBanner || {}),
      checklistItems:
        Array.isArray(raw.bomCtaBanner?.checklistItems)
          ? raw.bomCtaBanner.checklistItems
          : DEFAULT_SITE_CONFIG.bomCtaBanner.checklistItems,
      primaryButton: {
        ...DEFAULT_SITE_CONFIG.bomCtaBanner.primaryButton,
        ...(raw.bomCtaBanner?.primaryButton || {}),
      },
      secondaryButton: {
        ...DEFAULT_SITE_CONFIG.bomCtaBanner.secondaryButton,
        ...(raw.bomCtaBanner?.secondaryButton || {}),
      },
    },
    howItWorks: {
      ...DEFAULT_SITE_CONFIG.howItWorks,
      ...(raw.howItWorks || {}),
      steps:
        Array.isArray(raw.howItWorks?.steps) && raw.howItWorks.steps.length > 0
          ? raw.howItWorks.steps
          : DEFAULT_SITE_CONFIG.howItWorks.steps,
    },
    guidesSection: {
      ...DEFAULT_SITE_CONFIG.guidesSection,
      ...(raw.guidesSection || {}),
      items: Array.isArray(raw.guidesSection?.items) ? raw.guidesSection.items : [],
    },
    partnerBrands: {
      ...DEFAULT_SITE_CONFIG.partnerBrands,
      ...(raw.partnerBrands || {}),
      brands:
        Array.isArray(raw.partnerBrands?.brands) && raw.partnerBrands.brands.length > 0
          ? raw.partnerBrands.brands
          : DEFAULT_SITE_CONFIG.partnerBrands.brands,
    },
    newsletter: {
      ...DEFAULT_SITE_CONFIG.newsletter,
      ...(raw.newsletter || {}),
    },
    footer: {
      ...DEFAULT_SITE_CONFIG.footer,
      ...(raw.footer || {}),
      columns:
        Array.isArray(raw.footer?.columns) && raw.footer.columns.length > 0
          ? raw.footer.columns
          : DEFAULT_SITE_CONFIG.footer.columns,
    },
  };
}

export async function loadDraft(): Promise<{
  draft: SiteConfig;
  hasPublished: boolean;
}> {
  const draftRef = doc(db, CMS_COLLECTION, DRAFT_DOC_ID);
  const publishedRef = doc(db, CMS_COLLECTION, PUBLISHED_DOC_ID);

  const [draftSnap, publishedSnap] = await Promise.all([
    getDoc(draftRef),
    getDoc(publishedRef),
  ]);

  const hasPublished = publishedSnap.exists();

  if (draftSnap.exists()) {
    return {
      draft: mergeSiteConfig(draftSnap.data() as Partial<SiteConfig>),
      hasPublished,
    };
  }

  // Se ainda não existe rascunho no Firestore, inicializa com o documento completo
  const baseConfig = hasPublished
    ? mergeSiteConfig(publishedSnap.data() as Partial<SiteConfig>)
    : mergeSiteConfig(DEFAULT_SITE_CONFIG);

  const seededConfig: SiteConfig = {
    ...baseConfig,
    updatedAt: new Date().toISOString(),
  };

  await setDoc(draftRef, seededConfig);

  if (!hasPublished) {
    await setDoc(publishedRef, seededConfig);
  }

  return {
    draft: seededConfig,
    hasPublished: true,
  };
}

export async function saveDraft(config: SiteConfig): Promise<void> {
  const draftRef = doc(db, CMS_COLLECTION, DRAFT_DOC_ID);
  await setDoc(
    draftRef,
    {
      ...config,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function publishConfig(
  config: SiteConfig,
  actorEmail = 'admin@incomtec.com.br'
): Promise<void> {
  const publishedRef = doc(db, CMS_COLLECTION, PUBLISHED_DOC_ID);
  const nowIso = new Date().toISOString();
  const payload: SiteConfig = {
    ...config,
    updatedAt: nowIso,
  };

  await setDoc(publishedRef, payload);

  await addDoc(collection(db, HISTORY_COLLECTION), {
    snapshot: payload,
    publishedBy: actorEmail,
    publishedAt: serverTimestamp(),
  });

  await addDoc(collection(db, AUDIT_LOGS_COLLECTION), {
    action: 'SITE_BUILDER_PUBLISH',
    entity: 'cms/site_config_published',
    actorEmail,
    summary: `Publicação do site com ${config.sectionsOrder.filter((s) => s.isVisible).length} seções visíveis`,
    createdAt: serverTimestamp(),
  });
}

export async function rollbackToPublished(): Promise<SiteConfig> {
  const publishedRef = doc(db, CMS_COLLECTION, PUBLISHED_DOC_ID);
  const publishedSnap = await getDoc(publishedRef);

  const restored = publishedSnap.exists()
    ? mergeSiteConfig(publishedSnap.data() as Partial<SiteConfig>)
    : mergeSiteConfig(DEFAULT_SITE_CONFIG);

  await saveDraft(restored);
  return restored;
}

export async function uploadSiteAsset(
  file: File,
  folder = 'site-builder'
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Formato inválido. Use PNG, JPEG ou WebP.');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('Arquivo excede o limite máximo de 5 MB.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageRef = ref(storage, `${folder}/${Date.now()}-${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}
