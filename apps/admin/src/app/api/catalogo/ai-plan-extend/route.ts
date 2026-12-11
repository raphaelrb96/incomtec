import { NextResponse } from 'next/server';
import { getDocById, updateDocData } from '@/lib/firestore/db';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  fetchAiIntegrationsConfig,
  resolveDefaultAiModel,
} from '@/lib/ai-telemetry/modelResolver';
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
  getTemplateSubcategoriesFromPlan,
  makeScopedId,
  normalizeBrandKey,
  normalizePlanDoc,
} from '@/lib/catalog/categoryPlansService';
import { syncAiBrandsToCatalog } from '@/lib/catalog/syncPlanBrandsServer';

type ExtendScope = 'brands' | 'subcategories' | 'subcollections';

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

interface RawExtendPayload {
  brands?: Array<{ name?: string; logoUrl?: string; description?: string; estimatedTotal?: number }>;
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
}

function extractExtendJson(data: InteractionsResponse): {
  payload: RawExtendPayload | null;
  rawText: string;
} {
  const candidates: string[] = [];
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    candidates.push(data.output_text.trim());
  }
  if (Array.isArray(data.steps)) {
    for (const s of data.steps) {
      for (const p of s.content || []) {
        if (p.type === 'thought' || p.type === 'google_search_call' || p.type === 'google_search_result') {
          continue;
        }
        if (typeof p.text === 'string' && p.text.trim()) candidates.push(p.text.trim());
      }
    }
  }
  if (Array.isArray(data.outputs)) {
    for (const o of data.outputs) {
      if (o.type === 'thought' || o.type === 'google_search_call' || o.type === 'google_search_result') {
        continue;
      }
      if (typeof o.text === 'string' && o.text.trim()) candidates.push(o.text.trim());
      else if (typeof o.content === 'string' && o.content.trim()) candidates.push(o.content.trim());
      else if (Array.isArray(o.content)) {
        for (const c of o.content) {
          if (c.type !== 'thought' && typeof c.text === 'string' && c.text.trim()) {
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
        const cleaned = raw.slice(firstBrace, lastBrace + 1).replace(/,\s*([}\]])/g, '$1');
        const parsed = JSON.parse(cleaned) as RawExtendPayload;
        if (parsed && typeof parsed === 'object') {
          return { payload: parsed, rawText: candidates[i] };
        }
      }
    } catch {
      // tenta próximo
    }
  }
  return { payload: null, rawText: candidates[candidates.length - 1] || '' };
}

function buildBatchList(
  rawBatches: Array<{
    title?: string;
    description?: string;
    keywords?: string[];
    targetCount?: number;
  }>,
  brandId?: string,
  brandName?: string
): CategoryPlanBatch[] {
  const stamp = Date.now().toString(36);
  return (Array.isArray(rawBatches) ? rawBatches : [])
    .filter((b) => b && typeof b.title === 'string' && b.title.trim())
    .map((b, idx) => ({
      batchId: makeScopedId('lote', `${brandName || ''}-${b.title}`, `${stamp}-${idx + 1}`),
      brandId,
      brandName,
      title: b.title!.trim(),
      description: typeof b.description === 'string' ? b.description.trim() : '',
      keywords: Array.isArray(b.keywords)
        ? b.keywords.map((k) => String(k || '').trim()).filter(Boolean).slice(0, 8)
        : [],
      targetCount: Math.min(Math.max(Math.round(Number(b.targetCount) || 20), 10), 30),
      generatedCount: 0,
      status: 'pending' as const,
      pipelineIds: [],
    }));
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
      planId,
      scope,
      targetBrandId,
      targetSubcategoryId,
      promptHint = '',
      count = 3,
      model: requestedModel,
    } = body as {
      planId: string;
      scope: ExtendScope;
      targetBrandId?: string;
      targetSubcategoryId?: string;
      promptHint?: string;
      count?: number;
      model?: string;
    };

    if (!planId || !scope) {
      return NextResponse.json(
        { error: 'Parâmetros obrigatórios ausentes (planId e scope).' },
        { status: 400 }
      );
    }

    const colName = (COLLECTIONS.AI_CATEGORY_PLANS || 'ai_category_plans') as
      | typeof COLLECTIONS.AI_CATEGORY_PLANS;
    const rawDoc = await getDocById<Record<string, unknown>>(colName, planId);
    if (!rawDoc) {
      return NextResponse.json({ error: 'Planejamento não encontrado.' }, { status: 404 });
    }

    const plan = normalizePlanDoc(rawDoc.id, rawDoc);
    const safeCount = Math.min(Math.max(Math.round(Number(count) || 3), 1), 6);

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

    const targetBrand = plan.brands?.find((b) => b.brandId === targetBrandId) || null;
    const targetSub =
      targetBrand?.subcategories.find((s) => s.subcategoryId === targetSubcategoryId) ||
      plan.subcategories.find((s) => s.subcategoryId === targetSubcategoryId) ||
      null;

    let prompt = '';
    if (scope === 'brands') {
      const existingBrandNames = (plan.brands || []).map((b) => b.name).join(', ') || 'nenhuma';
      prompt = `Você é um arquiteto de catálogo B2B industrial/eletrônico (INCOMTEC).
Sugira ${safeCount} NOVAS MARCAS comerciais reais que complementem o trabalho em lote e pesquise a URL pública real da imagem/logotipo ("logoUrl") de cada uma:
- Departamento: ${plan.departmentName}
- Categoria: ${plan.categoryName}
- Marcas já presentes (NÃO repetir): ${existingBrandNames}
${promptHint.trim() ? `- Diretriz adicional: ${promptHint.trim()}\n` : ''}
Retorne EXCLUSIVAMENTE JSON puro:
{
  "brands": [
    { "name": "Nome da Marca", "logoUrl": "https://...", "description": "Foco comercial da marca na categoria", "estimatedTotal": 300 }
  ]
}`;
    } else if (scope === 'subcategories') {
      const existingSubs = (
        targetBrand ? targetBrand.subcategories : plan.subcategories
      )
        .map((s) => s.name)
        .join(', ');
      prompt = `Você é um arquiteto de catálogo B2B industrial/eletrônico (INCOMTEC).
Gere ${safeCount} NOVAS SUBCATEGORIAS com suas subcoleções e lotes (10 a 30 SKUs cada) para estender este plano:
- Departamento: ${plan.departmentName}
- Categoria: ${plan.categoryName}
${targetBrand ? `- Marca Pai: ${targetBrand.name}\n` : ''}- Subcategorias já existentes (NÃO repetir): ${existingSubs || 'nenhuma'}
${promptHint.trim() ? `- Diretriz adicional: ${promptHint.trim()}\n` : ''}
Retorne EXCLUSIVAMENTE JSON puro:
{
  "subcategories": [
    {
      "name": "Nova Subcategoria",
      "description": "Descrição técnica",
      "estimatedTotal": 120,
      "subcollections": [
        {
          "name": "Nome da Subcoleção",
          "description": "Critério técnico",
          "batches": [
            { "title": "Título do Lote", "description": "Critério", "keywords": ["kw1", "kw2"], "targetCount": 20 }
          ]
        }
      ]
    }
  ]
}`;
    } else {
      if (!targetSub) {
        return NextResponse.json(
          { error: 'Selecione uma Subcategoria alvo para adicionar novas subcoleções.' },
          { status: 400 }
        );
      }
      const existingColls = targetSub.subcollections.map((c) => c.name).join(', ');
      prompt = `Você é um arquiteto de catálogo B2B industrial/eletrônico (INCOMTEC).
Gere ${safeCount} NOVAS SUBCOLEÇÕES e lotes (10 a 30 SKUs cada) para:
- Departamento: ${plan.departmentName}
- Categoria: ${plan.categoryName}
${targetBrand ? `- Marca Pai: ${targetBrand.name}\n` : ''}- Subcategoria Pai: ${targetSub.name}
- Subcoleções já existentes (NÃO repetir): ${existingColls || 'nenhuma'}
${promptHint.trim() ? `- Diretriz adicional: ${promptHint.trim()}\n` : ''}
Retorne EXCLUSIVAMENTE JSON puro:
{
  "subcollections": [
    {
      "name": "Nova Subcoleção",
      "description": "Recorte técnico",
      "batches": [
        { "title": "Título do Lote", "description": "Critério", "keywords": ["kw1", "kw2"], "targetCount": 20 }
      ]
    }
  ]
}`;
    }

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
          ...(scope === 'brands' ? { tools: [{ type: 'google_search' }] } : {}),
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

    const { payload, rawText } = extractExtendJson(data);
    capturedRawText = rawText;

    if (!payload) {
      throw new Error('A IA não retornou JSON válido para a extensão do plano.');
    }

    let nextBrands: CategoryPlanBrand[] | undefined = plan.brands ? [...plan.brands] : undefined;
    let nextSubcategories: CategoryPlanSubcategory[] = [...(plan.subcategories || [])];
    let addedCount = 0;

    if (scope === 'brands') {
      const rawBrands = Array.isArray(payload.brands) ? payload.brands : [];
      const currentBrands = nextBrands ? [...nextBrands] : [];
      const existingKeys = new Set(currentBrands.map((b) => normalizeBrandKey(b.name)));

      const freshBrandInputs = rawBrands
        .filter((b) => b && typeof b.name === 'string' && b.name.trim())
        .filter((b) => {
          const k = normalizeBrandKey(b.name!);
          if (!k || existingKeys.has(k)) return false;
          existingKeys.add(k);
          return true;
        })
        .map((b) => ({
          name: b.name!.trim(),
          logoUrl:
            typeof b.logoUrl === 'string' && /^https?:\/\//i.test(b.logoUrl.trim())
              ? b.logoUrl.trim()
              : undefined,
          description: b.description?.trim(),
          estimatedTotal: Number(b.estimatedTotal) || undefined,
        }));

      if (freshBrandInputs.length > 0) {
        const synced = await syncAiBrandsToCatalog({
          candidates: freshBrandInputs,
          departmentId: plan.departmentId,
          departmentName: plan.departmentName,
          categoryId: plan.categoryId,
        });
        const template = getTemplateSubcategoriesFromPlan(plan);
        const instantiated = expandTemplateAcrossBrands(
          synced,
          template,
          Date.now() % 10000
        );
        nextBrands = [...currentBrands, ...instantiated];
        addedCount = instantiated.length;
      }
    } else if (scope === 'subcategories') {
      const rawSubs = Array.isArray(payload.subcategories) ? payload.subcategories : [];
      const stamp = Date.now().toString(36);
      const brandId = targetBrand?.brandId;
      const brandName = targetBrand?.name;

      const builtSubs: CategoryPlanSubcategory[] = rawSubs
        .filter((s) => s && typeof s.name === 'string' && s.name.trim())
        .map((s, sIdx) => {
          const colls: CategoryPlanSubcollection[] = (
            Array.isArray(s.subcollections) ? s.subcollections : []
          )
            .filter((c) => c && typeof c.name === 'string' && c.name.trim())
            .map((c, cIdx) => ({
              subcollectionId: makeScopedId('col', c.name!, `${stamp}-${sIdx}-${cIdx}`),
              name: c.name!.trim(),
              description: typeof c.description === 'string' ? c.description.trim() : '',
              batches: buildBatchList(c.batches || [], brandId, brandName),
            }))
            .filter((c) => c.batches.length > 0);

          const est = colls.reduce(
            (acc, c) => acc + c.batches.reduce((bAcc, b) => bAcc + b.targetCount, 0),
            0
          );

          return {
            subcategoryId: makeScopedId('sub', s.name!, `${stamp}-${sIdx}`),
            brandId,
            brandName,
            name: s.name!.trim(),
            description: typeof s.description === 'string' ? s.description.trim() : '',
            estimatedTotal: Math.max(Number(s.estimatedTotal) || 0, est),
            subcollections: colls,
          };
        })
        .filter((s) => s.subcollections.length > 0);

      addedCount = builtSubs.length;
      if (targetBrand && nextBrands) {
        nextBrands = nextBrands.map((br) =>
          br.brandId === targetBrand.brandId
            ? { ...br, subcategories: [...br.subcategories, ...builtSubs] }
            : br
        );
      } else {
        nextSubcategories = [...nextSubcategories, ...builtSubs];
      }
    } else if (scope === 'subcollections' && targetSub) {
      const rawColls = Array.isArray(payload.subcollections) ? payload.subcollections : [];
      const stamp = Date.now().toString(36);
      const brandId = targetBrand?.brandId;
      const brandName = targetBrand?.name;

      const builtColls: CategoryPlanSubcollection[] = rawColls
        .filter((c) => c && typeof c.name === 'string' && c.name.trim())
        .map((c, cIdx) => ({
          subcollectionId: makeScopedId('col', c.name!, `${stamp}-${cIdx}`),
          name: c.name!.trim(),
          description: typeof c.description === 'string' ? c.description.trim() : '',
          batches: buildBatchList(c.batches || [], brandId, brandName),
        }))
        .filter((c) => c.batches.length > 0);

      addedCount = builtColls.length;
      if (targetBrand && nextBrands) {
        nextBrands = nextBrands.map((br) =>
          br.brandId === targetBrand.brandId
            ? {
                ...br,
                subcategories: br.subcategories.map((sub) =>
                  sub.subcategoryId === targetSub.subcategoryId
                    ? { ...sub, subcollections: [...sub.subcollections, ...builtColls] }
                    : sub
                ),
              }
            : br
        );
      } else {
        nextSubcategories = nextSubcategories.map((sub) =>
          sub.subcategoryId === targetSub.subcategoryId
            ? { ...sub, subcollections: [...sub.subcollections, ...builtColls] }
            : sub
        );
      }
    }

    if (addedCount === 0) {
      throw new Error('Nenhum item inédito válido foi retornado pela IA para adicionar ao plano.');
    }

    const metrics = computePlanMetrics(nextSubcategories, nextBrands);
    const updatedAtIso = new Date().toISOString();

    await updateDocData(colName, plan.id, {
      ...(nextBrands ? { brands: nextBrands } : {}),
      subcategories: nextBrands && nextBrands.length > 0 ? [] : nextSubcategories,
      ...metrics,
      updatedAtIso,
    });

    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'products',
      feature: 'category_batch_planning_extend',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: capturedTokens,
      inputSummary: `Estender plano (${scope}): ${plan.categoryName}`,
      outputSummary: `${addedCount} novo(s) registro(s) adicionados em ${scope}.`,
      inputPayload: { planId, scope, targetBrandId, targetSubcategoryId, promptHint },
      outputPayload: { addedCount, ...metrics },
    });

    const updatedPlan: AiCategoryPlan = {
      ...plan,
      ...(nextBrands ? { brands: nextBrands } : {}),
      subcategories: nextBrands && nextBrands.length > 0 ? [] : nextSubcategories,
      ...metrics,
      updatedAtIso,
    };

    return NextResponse.json({
      addedCount,
      plan: updatedPlan,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao estender planejamento com IA';
    await recordAiUsage({
      provider: 'gemini',
      model: modelName,
      category: 'products',
      feature: 'category_batch_planning_extend',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      ...(capturedTokens ? { tokens: capturedTokens } : {}),
      inputSummary: 'Estender planejamento com IA',
      outputSummary: 'Falha ao gerar extensão',
      ...(capturedRawText ? { outputPayload: { rawAiText: capturedRawText } } : {}),
      errorMessage: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
