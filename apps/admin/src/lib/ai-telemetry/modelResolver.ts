import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { queryDocs } from '@/lib/firestore/db';
import type { AiModelPricing, AiWorkTopic } from '@/types/ai';

export interface ProviderIntegrationConfig {
  enabled?: boolean;
  apiKey?: string;
  defaultModels?: Record<string, string>;
}

export async function fetchAiIntegrationsConfig(): Promise<
  Record<string, ProviderIntegrationConfig>
> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'integrations'));
    if (!snap.exists()) return {};
    const data = snap.data() as { ai?: Record<string, ProviderIntegrationConfig> };
    return data?.ai ?? {};
  } catch {
    return {};
  }
}

export function resolveDefaultAiModel(
  integrationsConfig: Record<string, ProviderIntegrationConfig>,
  provider: string,
  workArea: string,
  fallbackModel: string
): string {
  const configured = integrationsConfig?.[provider]?.defaultModels?.[workArea]?.trim();
  return configured || fallbackModel;
}

export async function fetchCatalogModelsForWorkType(
  provider: string,
  workType: AiWorkTopic
): Promise<AiModelPricing[]> {
  try {
    const all = await queryDocs<AiModelPricing>(COLLECTIONS.AI_PRICING_CATALOG);
    return all.filter((m) => {
      if (m.provider?.toLowerCase() !== provider.toLowerCase()) return false;
      const types =
        Array.isArray(m.generatableTypes) && m.generatableTypes.length > 0
          ? m.generatableTypes
          : [m.workTopic || 'conversations'];
      return types.includes(workType);
    });
  } catch {
    return [];
  }
}
