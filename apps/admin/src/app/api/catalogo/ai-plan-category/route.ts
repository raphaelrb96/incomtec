import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebase-admin';
import { createDocData, queryDocs } from '@/lib/firestore/db';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  fetchAiIntegrationsConfig,
  resolveDefaultAiModel,
} from '@/lib/ai-telemetry/modelResolver';
import { generateBulkProductsWithAi } from '@/lib/catalog/aiBulkGenerateServer';
import {
  computePlanMetrics,
  type AiCategoryPlan,
  type CategoryPlanBatch,
  type CategoryPlanBrand,
  type CategoryPlanSubcategory,
  type CategoryPlanSubcollection,
} from '@/types/ai/categoryPlan';
import {
  expandTemplateAcrossBrands,
  normalizeBrandKey,
} from '@/lib/catalog/categoryPlansService';
import { syncAiBrandsToCatalog } from '@/lib/catalog/syncPlanBrandsServer';
import { normalizeCategoryKey } from '@/lib/catalog/dedupeKeys';

interface InteractionsResponse {
  output_text?: string;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
  outputs?: Array<{
    type?: string;
    text?: string;
    content?: string | Array<{ type?: string; text?: string }>;
  }>;
  usage?: {
    total_input_tokens?: number;
    total_output_tokens?: number;
    total_thought_tokens?: number;
    total_cached_tokens?: number;
    total_tokens?: number;
  };
}

interface RawPlanPayload {
  estimatedTotalProducts?: number;
  marketNotes?: string;
  recommendedBrands?: Array<
    string | { name?: string; description?: string; estimatedTotal?: number }
  >;
  subcategories?: Array<{
    name?: string;
    description?: string;
    estimatedTotal?: number;
    subcollections?: Array<{
      name?: string;
      description?: string;
      batches?: Array<{
        title?: string;
        description?: string;
        keywords?: string[];
        targetCount?: number;
      }>;
    }>;
  }>;
}

function slugId(prefix: string, text: string, idx: number): string {
  const clean = (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `${prefix}-${idx + 1}${clean ? `-${clean}` : ''}`;
}

function extractPlanJson(data: InteractionsResponse): {
  payload: RawPlanPayload | null;
  rawText: string;
} {
  const candidates: string[] = [];

  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    candidates.push(data.output_text.trim());
  }

  if (Array.isArray(data.steps)) {
    for (const s of data.steps) {
      for (const p of s.content || []) {
        if (
          p.type === 'thought' ||
          p.type === 'google_search_call' ||
          p.type === 'google_search_result'
        ) {
          continue;
        }
        if (typeof p.text === 'string' && p.text.trim()) {
          candidates.push(p.text.trim());
        }
      }
    }
  }

  if (Array.isArray(data.outputs)) {
    for (const o of data.outputs) {
      if (
        o.type === 'thought' ||
        o.type === 'google_search_call' ||
        o.type === 'google_search_result'
      ) {
        continue;
      }
      if (typeof o.text === 'string' && o.text.trim()) {
        candidates.push(o.text.trim());
      } else if (typeof o.content === 'string' && o.content.trim()) {
        candidates.push(o.content.trim());
      } else if (Array.isArray(o.content)) {
        for (const c of o.content) {
          if (c.type === 'thought') continue;
          if (typeof c.text === 'string' && c.text.trim()) {
            candidates.push(c.text.trim());
          }
        }
      }
    }
  }

  for (let i = candidates.length - 1; i >= 0; i--) {
    const raw = candidates[i]
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '')
      .trim();

    try {
      const firstBrace = raw.indexOf('{');
      const lastBrace = raw.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        const cleaned = raw
          .slice(firstBrace, lastBrace + 1)
          .replace(/,\s*([}\]])/g, '$1');
        const parsed = JSON.parse(cleaned) as RawPlanPayload;
        if (Array.isArray(parsed?.subcategories) && parsed.subcategories.length > 0) {
          return { payload: parsed, rawText: candidates[i] };
        }
      }
    } catch {
      // tenta próximo candidato
    }
  }

  return { payload: null, rawText: candidates[candidates.length - 1] || '' };
}

function normalizeSubcategories(
  rawSubs: RawPlanPayload['subcategories']
): CategoryPlanSubcategory[] {
  if (!Array.isArray(rawSubs)) return [];

  let globalBatchIndex = 0;

  return rawSubs
    .filter((s) => s && typeof s.name === 'string' && s.name.trim())
    .map((sub, sIdx) => {
      const rawColls = Array.isArray(sub.subcollections) ? sub.subcollections : [];

      const subcollections: CategoryPlanSubcollection[] = rawColls
        .filter((c) => c && typeof c.name === 'string' && c.name.trim())
        .map((coll, cIdx) => {
          const rawBatches = Array.isArray(coll.batches) ? coll.batches : [];
          const batches: CategoryPlanBatch[] = rawBatches
            .filter((b) => b && typeof b.title === 'string' && b.title.trim())
            .map((batch) => {
              const bIdx = globalBatchIndex++;
              const rawCount = Number(batch.targetCount) || 30;
              const clampedCount = Math.min(Math.max(Math.round(rawCount), 10), 30);
              const keywords = Array.isArray(batch.keywords)
                ? batch.keywords
                  .map((k) => String(k || '').trim())
                  .filter(Boolean)
                  .slice(0, 8)
                : [];

              return {
                batchId: slugId('lote', batch.title || 'grupo', bIdx),
                title: batch.title!.trim(),
                description:
                  typeof batch.description === 'string' ? batch.description.trim() : '',
                keywords,
                targetCount: clampedCount,
                generatedCount: 0,
                status: 'pending',
                pipelineIds: [],
              };
            });

          return {
            subcollectionId: slugId('col', coll.name!, cIdx),
            name: coll.name!.trim(),
            description:
              typeof coll.description === 'string' ? coll.description.trim() : '',
            batches,
          };
        })
        .filter((c) => c.batches.length > 0);

      const fallbackEstimated = subcollections.reduce(
        (acc, c) => acc + c.batches.reduce((bAcc, b) => bAcc + b.targetCount, 0),
        0
      );

      return {
        subcategoryId: slugId('sub', sub.name!, sIdx),
        name: sub.name!.trim(),
        description:
          typeof sub.description === 'string' ? sub.description.trim() : '',
        estimatedTotal: Math.max(Number(sub.estimatedTotal) || 0, fallbackEstimated),
        subcollections,
      };
    })
    .filter((s) => s.subcollections.length > 0);
}

export async function POST(req: Request) {
  const startedAt = Date.now();
  let modelName = 'gemini-3.5-flash-lite';
  let capturedTokens:
    | { input: number; output: number; thinking: number; cached: number; total: number }
    | undefined;
  let capturedRawText = '';

  try {
    const body = await req.json();
    const {
      departmentId = '',
      departmentName = 'Automação Industrial',
      categoryId = '',
      categoryName = 'Geral',
      refinementPrompt = '',
      selectedBrands = [],
      model: requestedModel,
      persist = true,
      autoStrategicFill = false,
    } = body as {
      departmentId?: string;
      departmentName?: string;
      categoryId?: string;
      categoryName?: string;
      refinementPrompt?: string;
      selectedBrands?: Array<{ id?: string; name: string }>;
      model?: string;
      persist?: boolean;
      autoStrategicFill?: boolean;
    };

    // Trava global anti-duplicidade: nunca cria dois trabalhos para a mesma categoria (nem gasta tokens de IA)
    if (persist && (categoryId || categoryName)) {
      const adminDb = getAdminDb();
      const targetCatKey = normalizeCategoryKey(categoryName);
      const existingPlansSnap = await adminDb
        .collection(COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans')
        .select('categoryId', 'categoryName')
        .get();

      const duplicateDoc = existingPlansSnap.docs.find((d) => {
        const dCatId = String(d.get('categoryId') || '').trim();
        const dCatKey = normalizeCategoryKey(String(d.get('categoryName') || ''));
        if (categoryId && dCatId && dCatId === categoryId) return true;
        if (targetCatKey && dCatKey && dCatKey === targetCatKey) return true;
        return false;
      });

      if (duplicateDoc) {
        return NextResponse.json(
          {
            error: `Já existe um trabalho criado para a categoria "${categoryName}". Não é permitido duplicar trabalhos da mesma categoria.`,
            existingPlanId: duplicateDoc.id,
          },
          { status: 409 }
        );
      }
    }

    const integrations = await fetchAiIntegrationsConfig();
    modelName =
      requestedModel?.trim() ||
      resolveDefaultAiModel(integrations, 'gemini', 'products', 'gemini-3.5-flash-lite');

    const apiKey =
      integrations?.gemini?.apiKey?.trim() ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENAI_API_KEY ||
      process.env.GOOGLE_API_KEY;

    if (!apiKey) {
      throw new Error('Chave GEMINI_API_KEY não configurada.');
    }

    // Carrega marcas ativas do Firestore para reaproveitar marcas cadastradas da categoria/departamento
    const allCatalogBrands = await queryDocs<{
      name?: string;
      logoUrl?: string;
      departmentIds?: string[];
      departmentNames?: string[];
      categoryIds?: string[];
      isActive?: boolean;
    }>(COLLECTIONS.BRANDS || 'brands').catch(() => []);

    const activeCatalogBrands = allCatalogBrands.filter(
      (b) => b && b.isActive !== false && typeof b.name === 'string' && b.name.trim()
    );
    const linkedCatalogBrands = activeCatalogBrands.filter((b) => {
      const catMatch = categoryId && Array.isArray(b.categoryIds) && b.categoryIds.includes(categoryId);
      const deptMatch =
        departmentId && Array.isArray(b.departmentIds) && b.departmentIds.includes(departmentId);
      return Boolean(catMatch || deptMatch);
    });

    const normalizedUserBrands = Array.isArray(selectedBrands)
      ? selectedBrands
        .map((b) => ({
          brandId: b?.id ? String(b.id) : undefined,
          name: String(b?.name || '').trim(),
          logoUrl:
            typeof (b as { logoUrl?: string })?.logoUrl === 'string' &&
              (b as { logoUrl?: string }).logoUrl!.trim()
              ? (b as { logoUrl?: string }).logoUrl!.trim()
              : undefined,
        }))
        .filter((b) => b.name)
      : [];

    const hasExplicitBrands = normalizedUserBrands.length > 0;
    const referenceBrandNames = hasExplicitBrands
      ? normalizedUserBrands.map((b) => b.name)
      : linkedCatalogBrands.map((b) => String(b.name).trim());

    const refinementBlock = refinementPrompt.trim()
      ? `\nDiretriz/Refinamento específico do usuário:\n"${refinementPrompt.trim()}"\nPriorize este direcionamento ao estruturar as marcas, subcategorias, subcoleções e lotes.\n`
      : '';

    const brandsInstruction = hasExplicitBrands
      ? `Marcas escolhidas pelo operador: ${normalizedUserBrands.map((b) => b.name).join(', ')}. Liste essas marcas em "recommendedBrands" com a URL pública real do logotipo ("logoUrl"), e NÃO repita a árvore por marca no JSON.`
      : linkedCatalogBrands.length > 0
        ? `Marcas já vinculadas no catálogo: ${referenceBrandNames.join(', ')}. Sugira em "recommendedBrands" de 4 a 20 principais fabricantes comerciais (incluindo os relevantes vinculados e líderes de mercado), pesquisando e retornando a URL pública real do logotipo ("logoUrl") de cada marca.`
        : `Sugira em "recommendedBrands" de 4 a 20 principais marcas/fabricantes comerciais B2B líderes nesta categoria, pesquisando e retornando a URL pública real do logotipo ("logoUrl") de cada marca.`;

    // Prompt enxuto: gera APENAS a lista de marcas com logoUrl + 1 árvore-modelo única (replicação ocorre em código!)
    const prompt = `Você é um arquiteto de taxonomia e engenharia de catálogo B2B industrial e eletrônico (INCOMTEC).
Sua missão é gerar a ESTRUTURA-MODELO ENXUTA para um trabalho em lote da categoria abaixo.
IMPORTANTE PARA ECONOMIA DE TOKENS: o sistema replicará automaticamente em código as Subcategorias → Subcoleções → Lotes para dentro de cada Marca pai. Portanto, retorne a árvore-modelo apenas UMA VEZ, sem duplicá-la por fabricante.

- Departamento: ${departmentName}
- Categoria: ${categoryName}
- ${brandsInstruction}${refinementBlock}

REGRAS ESTRITAS:
1. Estime o potencial comercial da categoria ("estimatedTotalProducts", ex: 350, 2500, 12000).
2. Liste de 8 a 20 marcas em "recommendedBrands" (ex: fabricantes líderes reais do segmento: ${departmentName} - ${categoryName}). O maximo de marcas que conseguir mapear. Para CADA marca, pesquise na web e inclua "logoUrl" com uma URL pública HTTPS válida da imagem/logotipo oficial da marca (Wikimedia Commons, site oficial ou CDN pública).
3. Crie de 8 a 26 SUBCATEGORIAS técnicas ("subcategories").
4. Dentro de CADA subcategoria, crie de 2 a 3 SUBCOLEÇÕES específicas ("subcollections").
5. Dentro de CADA subcoleção, crie de 1 a 2 LOTES ("batches"), com "targetCount" entre 10 e 30 SKUs e "keywords" técnicas sem repetir marcas específicas.
6. Todo texto deve estar em português técnico (PT-BR).

CONTRATO OBRIGATÓRIO DE SAÍDA:
Retorne EXCLUSIVAMENTE um objeto JSON puro e válido (sem markdown \`\`\`json, sem texto antes ou depois):
{
  "estimatedTotalProducts": 4500,
  "marketNotes": "Resumo técnico de 1 a 2 frases sobre mercado e fabricantes desta categoria.",
  "recommendedBrands": [
    {
      "name": "Siemens",
      "logoUrl": "https://upload.wikimedia.org/wikipedia/commons/5/5f/Siemens-logo.svg",
      "description": "Linha industrial de alta confiabilidade",
      "estimatedTotal": 900
    }
  ],
  "subcategories": [
    {
      "name": "Nome da Subcategoria",
      "description": "Descrição técnica objetiva",
      "estimatedTotal": 400,
      "subcollections": [
        {
          "name": "Nome da Subcoleção",
          "description": "Recorte técnico",
          "batches": [
            {
              "title": "Título específico do lote (ex: Conectores XLR 3 Pinos Macho Cabo)",
              "description": "Critério técnico de seleção dos SKUs",
              "keywords": ["XLR 3 pinos", "Macho", "Linha Cabo", "IP67"],
              "targetCount": 30
            }
          ]
        }
      ]
    }
  ]
}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelName,
          input: prompt,
          tools: [{ type: 'google_search' }],
        }),
      }
    );

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Gemini Interactions API (${res.status}): ${errBody.slice(0, 260)}`);
    }

    const data = (await res.json()) as InteractionsResponse;
    const usage = data.usage;
    capturedTokens = {
      input: usage?.total_input_tokens ?? 0,
      output: usage?.total_output_tokens ?? 0,
      thinking: usage?.total_thought_tokens ?? 0,
      cached: usage?.total_cached_tokens ?? 0,
      total: usage?.total_tokens ?? 0,
    };

    const { payload, rawText } = extractPlanJson(data);
    capturedRawText = rawText;

    if (!payload) {
      throw new Error(
        `A IA não retornou um JSON de planejamento válido. Trecho: ${rawText.slice(0, 260)}`
      );
    }

    const templateSubcategories = normalizeSubcategories(payload.subcategories);
    if (templateSubcategories.length === 0) {
      throw new Error('O planejamento retornado pela IA não continha subcategorias e lotes válidos.');
    }

    // Consolida a lista final de marcas combinando seleção do operador, catálogo vinculado e sugestões da IA
    const catalogLookupByName = new Map(
      activeCatalogBrands.map((b) => [normalizeBrandKey(String(b.name)), b])
    );

    const aiBrandLogoLookup = new Map<string, string>();
    const aiBrandsRaw = Array.isArray(payload.recommendedBrands) ? payload.recommendedBrands : [];
    for (const item of aiBrandsRaw) {
      if (item && typeof item === 'object' && typeof (item as { name?: string }).name === 'string') {
        const obj = item as { name: string; logoUrl?: string };
        const key = normalizeBrandKey(obj.name);
        const logo = typeof obj.logoUrl === 'string' ? obj.logoUrl.trim() : '';
        if (key && /^https?:\/\//i.test(logo)) {
          aiBrandLogoLookup.set(key, logo);
        }
      }
    }

    const brandsToInstantiate: Array<{
      brandId?: string;
      name: string;
      logoUrl?: string;
      description?: string;
      estimatedTotal?: number;
    }> = [];
    const seenKeys = new Set<string>();

    const pushBrandCandidate = (cand: {
      brandId?: string;
      name: string;
      logoUrl?: string;
      description?: string;
      estimatedTotal?: number;
    }) => {
      const key = normalizeBrandKey(cand.name);
      if (!key || seenKeys.has(key)) return;
      seenKeys.add(key);
      const matchedCatalog = catalogLookupByName.get(key);
      const catalogLogo =
        typeof matchedCatalog?.logoUrl === 'string' && matchedCatalog.logoUrl.trim()
          ? matchedCatalog.logoUrl.trim()
          : undefined;
      brandsToInstantiate.push({
        brandId: cand.brandId || matchedCatalog?.id,
        name: matchedCatalog?.name?.trim() || cand.name.trim(),
        logoUrl: cand.logoUrl || catalogLogo || aiBrandLogoLookup.get(key),
        description: cand.description,
        estimatedTotal: cand.estimatedTotal,
      });
    };

    if (hasExplicitBrands) {
      normalizedUserBrands.forEach((b) => pushBrandCandidate(b));
    } else {
      linkedCatalogBrands.forEach((b) =>
        pushBrandCandidate({
          brandId: b.id,
          name: String(b.name),
          logoUrl: typeof b.logoUrl === 'string' ? b.logoUrl.trim() : undefined,
        })
      );
      aiBrandsRaw.forEach((item) => {
        if (typeof item === 'string') {
          pushBrandCandidate({ name: item });
        } else if (item && typeof (item as { name?: string }).name === 'string') {
          const obj = item as {
            name: string;
            logoUrl?: string;
            description?: string;
            estimatedTotal?: number;
          };
          pushBrandCandidate({
            name: obj.name,
            logoUrl: typeof obj.logoUrl === 'string' ? obj.logoUrl.trim() : undefined,
            description: obj.description,
            estimatedTotal: Number(obj.estimatedTotal) || undefined,
          });
        }
      });
    }

    if (brandsToInstantiate.length === 0) {
      pushBrandCandidate({ name: 'Fabricantes Líderes (Geral)' });
    }

    // Salva automaticamente marcas inéditas (com logoUrl pública) no catálogo COLLECTIONS.BRANDS
    const syncedBrands = await syncAiBrandsToCatalog({
      candidates: brandsToInstantiate,
      departmentId,
      departmentName,
      categoryId,
      preloadedBrands: allCatalogBrands,
    });

    // Replicação estrutural em código: Marca pai → Subcategorias → Subcoleções → Lotes
    const brands = expandTemplateAcrossBrands(syncedBrands, templateSubcategories);
    const metrics = computePlanMetrics([], brands);
    const estimatedTotalProducts = Math.max(
      Number(payload.estimatedTotalProducts) || 0,
      metrics.plannedProductsCount
    );
    const nowIso = new Date().toISOString();

    const planData: Omit<AiCategoryPlan, 'id'> = {
      departmentId,
      departmentName,
      categoryId,
      categoryName,
      ...(refinementPrompt.trim() ? { refinementPrompt: refinementPrompt.trim() } : {}),
      modelUsed: modelName,
      marketNotes: typeof payload.marketNotes === 'string' ? payload.marketNotes.trim() : '',
      estimatedTotalProducts,
      ...metrics,
      brands,
      subcategories: [],
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    let createdId = '';
    if (persist) {
      createdId = await createDocData(
        COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans',
        planData
      );
    }

    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'products',
      feature: 'category_batch_planning',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: capturedTokens,
      inputSummary: `Planejar categoria: ${departmentName} > ${categoryName}`,
      outputSummary: `${metrics.totalBrands} marcas pai, ${metrics.totalSubcategories} subcategorias, ${metrics.totalSubcollections} subcoleções e ${metrics.totalBatches} lotes (${metrics.plannedProductsCount} SKUs planejados; est. mercado ${estimatedTotalProducts}).`,
      inputPayload: { departmentName, categoryName, refinementPrompt, selectedBrands: normalizedUserBrands },
      outputPayload: {
        planId: createdId || null,
        estimatedTotalProducts,
        ...metrics,
      },
    });

    let finalBrands: CategoryPlanBrand[] = brands;
    let finalMetrics = metrics;
    let strategicFillResult:
      | { createdCount: number; fittedSubcollections: string[]; error?: string }
      | undefined;

    // Preenchimento estratégico automático desativado na geração do planejamento
    const disableAutoStrategicFill = true;
    if (!disableAutoStrategicFill && autoStrategicFill && persist && createdId && brands.length > 0) {
      try {
        const adminDb = getAdminDb();
        const planRef = adminDb
          .collection(COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans')
          .doc(createdId);

        const normText = (v?: string) =>
          String(v || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .toLowerCase();

        const candidates: Array<{
          brandName: string;
          subcategoryName: string;
          subcollectionName: string;
          batch: CategoryPlanBatch;
        }> = [];

        for (const br of brands) {
          for (const sub of br.subcategories || []) {
            for (const coll of sub.subcollections || []) {
              for (const bt of coll.batches || []) {
                candidates.push({
                  brandName: br.name,
                  subcategoryName: sub.name,
                  subcollectionName: coll.name,
                  batch: bt,
                });
              }
            }
          }
        }

        const availableSubcollections = Array.from(
          new Set(candidates.map((c) => c.subcollectionName).filter(Boolean))
        ).slice(0, 16);
        const topBrandNames = syncedBrands.map((b) => b.name).filter(Boolean).slice(0, 8);
        const topSubNames = templateSubcategories.map((s) => s.name).filter(Boolean).slice(0, 8);

        const existingMpns = new Set<string>();
        const [prodSnap, pipeSnap] = await Promise.all([
          adminDb.collection('products').select('mpn', 'sku').get(),
          adminDb.collection('import_pipeline').select('mpn').get(),
        ]);
        prodSnap.forEach((d) => {
          const m = String(d.get('mpn') || d.get('sku') || '').trim().toLowerCase();
          if (m) existingMpns.add(m);
        });
        pipeSnap.forEach((d) => {
          const m = String(d.get('mpn') || '').trim().toLowerCase();
          if (m) existingMpns.add(m);
        });

        const products = await generateBulkProductsWithAi({
          departmentName,
          categoryName,
          subcategoryName: topSubNames.join(', '),
          subcollectionName: 'Best Sellers (Preenchimento Estratégico Inicial)',
          batchTitle: `Best Sellers · ${categoryName}`,
          keywords: [
            'best sellers líderes de mercado',
            'alto potencial de venda B2B industrial',
            categoryName,
            ...topSubNames,
            ...topBrandNames,
          ],
          availableSubcollections,
          count: 100,
          requireRealImage: true,
          existingMpns: Array.from(existingMpns).slice(-250),
          model: modelName,
        });

        const writeBatch = adminDb.batch();
        const addedIdsByBatchId = new Map<string, string[]>();
        const fittedSubcollectionsSet = new Set<string>();
        const batchUseCount = new Map<string, number>();
        const createdAtMs = Date.now();
        let createdCount = 0;

        for (const item of products) {
          if (!item.imageUrl || item.isFallbackImage) continue;
          const mpn = String(item.mpn || '').trim();
          const normMpn = mpn.toLowerCase();
          if (!mpn || existingMpns.has(normMpn)) continue;
          existingMpns.add(normMpn);

          const mfgNorm = normText(item.manufacturer);
          const scNorm = normText(item.matchedSubcollection);

          let matched = candidates[0];
          let bestScore = -1;
          for (const cand of candidates) {
            let score = 0;
            const cSc = normText(cand.subcollectionName);
            const cBr = normText(cand.brandName);
            if (scNorm) {
              if (cSc === scNorm) score += 100;
              else if (cSc.includes(scNorm) || scNorm.includes(cSc)) score += 60;
            }
            if (mfgNorm && cBr) {
              if (cBr === mfgNorm || cBr.includes(mfgNorm) || mfgNorm.includes(cBr)) {
                score += 50;
              }
            }
            // Distribui melhor evitando concentrar todos no mesmo lote
            score -= (batchUseCount.get(cand.batch.batchId) || 0) * 15;
            if (score > bestScore) {
              bestScore = score;
              matched = cand;
            }
          }

          if (!matched) continue;
          batchUseCount.set(
            matched.batch.batchId,
            (batchUseCount.get(matched.batch.batchId) || 0) + 1
          );

          const docRef = adminDb.collection('import_pipeline').doc();
          createdCount += 1;
          fittedSubcollectionsSet.add(matched.subcollectionName);

          const list = addedIdsByBatchId.get(matched.batch.batchId) || [];
          list.push(docRef.id);
          addedIdsByBatchId.set(matched.batch.batchId, list);

          writeBatch.set(docRef, {
            title: String(item.title || mpn).trim(),
            mpn,
            manufacturer: String(item.manufacturer || matched.brandName || 'INCOMTEC').trim(),
            description: String(item.description || '').trim(),
            price: Number(item.price) || 0,
            ...(typeof item.costPrice === 'number' ? { costPrice: item.costPrice } : {}),
            ...(typeof item.costPriceUsd === 'number'
              ? { costPriceUsd: item.costPriceUsd }
              : {}),
            priceUsd: Number(item.priceUsd) || 0,
            currency: 'BRL',
            imageUrl: String(item.imageUrl || '').trim(),
            ...(typeof item.isFallbackImage === 'boolean'
              ? { isFallbackImage: item.isFallbackImage }
              : {}),
            datasheetUrl: String(item.datasheetUrl || '').trim(),
            source: 'gemini',
            engineMode: 'ai',
            pipelineStage: 'captured',
            isAnalyzed: false,
            status: 'draft',
            departmentId,
            departmentName,
            categoryId,
            categoryName,
            specs: item.specs && typeof item.specs === 'object' ? item.specs : {},
            planId: createdId,
            planBrand: matched.brandName,
            planSubcategory: matched.subcategoryName,
            planSubcollection: matched.subcollectionName,
            planBatchId: matched.batch.batchId,
            planBatchTitle: matched.batch.title,
            expansionMode: 'initial_strategic_fill',
            createdAtMs,
            updatedAtMs: createdAtMs,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
        }

        if (createdCount > 0) {
          const fillIso = new Date().toISOString();
          finalBrands = brands.map((br) => ({
            ...br,
            subcategories: (br.subcategories || []).map((sub) => ({
              ...sub,
              subcollections: (sub.subcollections || []).map((coll) => ({
                ...coll,
                batches: (coll.batches || []).map((bt) => {
                  const added = addedIdsByBatchId.get(bt.batchId);
                  if (!added || added.length === 0) return bt;
                  const mergedIds = Array.from(new Set([...(bt.pipelineIds || []), ...added]));
                  return {
                    ...bt,
                    pipelineIds: mergedIds,
                    generatedCount: Math.max(bt.generatedCount || 0, mergedIds.length),
                    status: 'generated' as const,
                    lastGeneratedAt: fillIso,
                  };
                }),
              })),
            })),
          }));

          finalMetrics = computePlanMetrics([], finalBrands);
          writeBatch.update(planRef, {
            brands: finalBrands,
            totalSubcategories: finalMetrics.totalSubcategories,
            totalSubcollections: finalMetrics.totalSubcollections,
            totalBatches: finalMetrics.totalBatches,
            completedBatches: finalMetrics.completedBatches,
            plannedProductsCount: finalMetrics.plannedProductsCount,
            totalGeneratedProducts: finalMetrics.totalGeneratedProducts,
            status: finalMetrics.status,
            updatedAt: FieldValue.serverTimestamp(),
          });
          await writeBatch.commit();
        }

        strategicFillResult = {
          createdCount,
          fittedSubcollections: Array.from(fittedSubcollectionsSet),
        };
      } catch (fillErr) {
        strategicFillResult = {
          createdCount: 0,
          fittedSubcollections: [],
          error:
            fillErr instanceof Error
              ? fillErr.message
              : 'Falha parcial no preenchimento estratégico inicial.',
        };
      }
    }

    const fullPlan: AiCategoryPlan = {
      id: createdId,
      ...planData,
      ...finalMetrics,
      brands: finalBrands,
    };

    return NextResponse.json({
      id: createdId,
      plan: fullPlan,
      ...(strategicFillResult ? { strategicFill: strategicFillResult } : {}),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao gerar planejamento de categoria';
    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'products',
      feature: 'category_batch_planning',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      ...(capturedTokens ? { tokens: capturedTokens } : {}),
      inputSummary: 'Planejar categoria em lotes com IA',
      outputSummary: 'Falha ao gerar planejamento granular',
      ...(capturedRawText ? { outputPayload: { rawAiText: capturedRawText } } : {}),
      errorMessage: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
