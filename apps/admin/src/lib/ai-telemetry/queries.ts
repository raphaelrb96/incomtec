import { orderBy, limit } from 'firebase/firestore';
import { queryDocs } from '@/lib/firestore/db';
import { COLLECTIONS } from '@/lib/firestore/collections';
import type { AiUsageLog } from '@/types/ai';

export async function fetchAiUsageLogs(maxItems = 500): Promise<AiUsageLog[]> {
  return queryDocs<AiUsageLog>(
    COLLECTIONS.AI_USAGE_LOGS,
    orderBy('timestampIso', 'desc'),
    limit(maxItems)
  );
}

export interface AiAnalyticsSummary {
  totalCalls: number;
  successCalls: number;
  errorCalls: number;
  successRate: number;
  totalCostUsd: number;
  totalCostBrl: number;
  avgCostUsd: number;
  avgCostBrl: number;
  totalTokens: number;
  avgLatencyMs: number;
  byCategory: Array<{
    category: string;
    calls: number;
    costUsd: number;
    costBrl: number;
    tokens: number;
  }>;
  byProvider: Array<{
    provider: string;
    calls: number;
    costUsd: number;
    costBrl: number;
    tokens: number;
  }>;
  byDay: Array<{
    date: string;
    calls: number;
    costUsd: number;
    costBrl: number;
    tokens: number;
    categories: Record<string, number>;
  }>;
  byMonth: Array<{
    month: string;
    calls: number;
    costUsd: number;
    costBrl: number;
    tokens: number;
    avgCostBrl: number;
  }>;
}

export function computeAiAnalytics(logs: AiUsageLog[]): AiAnalyticsSummary {
  const totalCalls = logs.length;
  const successCalls = logs.filter((l) => l.status === 'success').length;
  const errorCalls = totalCalls - successCalls;
  const successRate = totalCalls > 0 ? (successCalls / totalCalls) * 100 : 0;

  let totalCostUsd = 0;
  let totalCostBrl = 0;
  let totalTokens = 0;
  let totalLatency = 0;

  const catMap = new Map<string, { calls: number; costUsd: number; costBrl: number; tokens: number }>();
  const provMap = new Map<string, { calls: number; costUsd: number; costBrl: number; tokens: number }>();
  const dayMap = new Map<
    string,
    {
      calls: number;
      costUsd: number;
      costBrl: number;
      tokens: number;
      categories: Record<string, number>;
    }
  >();
  const monthMap = new Map<string, { calls: number; costUsd: number; costBrl: number; tokens: number }>();

  for (const log of logs) {
    totalCostUsd += log.costUsd || 0;
    totalCostBrl += log.costBrl || 0;
    totalTokens += log.tokens?.total || 0;
    totalLatency += log.latencyMs || 0;

    const cat = log.category || 'other';
    const cEntry = catMap.get(cat) ?? { calls: 0, costUsd: 0, costBrl: 0, tokens: 0 };
    cEntry.calls += 1;
    cEntry.costUsd += log.costUsd || 0;
    cEntry.costBrl += log.costBrl || 0;
    cEntry.tokens += log.tokens?.total || 0;
    catMap.set(cat, cEntry);

    const prov = log.provider || 'other';
    const pEntry = provMap.get(prov) ?? { calls: 0, costUsd: 0, costBrl: 0, tokens: 0 };
    pEntry.calls += 1;
    pEntry.costUsd += log.costUsd || 0;
    pEntry.costBrl += log.costBrl || 0;
    pEntry.tokens += log.tokens?.total || 0;
    provMap.set(prov, pEntry);

    const dateKey = (log.timestampIso || '').slice(0, 10) || 'unknown';
    const dEntry = dayMap.get(dateKey) ?? {
      calls: 0,
      costUsd: 0,
      costBrl: 0,
      tokens: 0,
      categories: {},
    };
    dEntry.calls += 1;
    dEntry.costUsd += log.costUsd || 0;
    dEntry.costBrl += log.costBrl || 0;
    dEntry.tokens += log.tokens?.total || 0;
    dEntry.categories[cat] = (dEntry.categories[cat] || 0) + 1;
    dayMap.set(dateKey, dEntry);

    const monthKey = (log.timestampIso || '').slice(0, 7) || 'unknown';
    const mEntry = monthMap.get(monthKey) ?? { calls: 0, costUsd: 0, costBrl: 0, tokens: 0 };
    mEntry.calls += 1;
    mEntry.costUsd += log.costUsd || 0;
    mEntry.costBrl += log.costBrl || 0;
    mEntry.tokens += log.tokens?.total || 0;
    monthMap.set(monthKey, mEntry);
  }

  return {
    totalCalls,
    successCalls,
    errorCalls,
    successRate,
    totalCostUsd,
    totalCostBrl,
    avgCostUsd: totalCalls > 0 ? totalCostUsd / totalCalls : 0,
    avgCostBrl: totalCalls > 0 ? totalCostBrl / totalCalls : 0,
    totalTokens,
    avgLatencyMs: totalCalls > 0 ? Math.round(totalLatency / totalCalls) : 0,
    byCategory: Array.from(catMap.entries())
      .map(([category, v]) => ({ category, ...v }))
      .sort((a, b) => b.costBrl - a.costBrl),
    byProvider: Array.from(provMap.entries())
      .map(([provider, v]) => ({ provider, ...v }))
      .sort((a, b) => b.costBrl - a.costBrl),
    byDay: Array.from(dayMap.entries())
      .map(([date, v]) => ({ date, ...v }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    byMonth: Array.from(monthMap.entries())
      .map(([month, v]) => ({
        month,
        ...v,
        avgCostBrl: v.calls > 0 ? v.costBrl / v.calls : 0,
      }))
      .sort((a, b) => b.month.localeCompare(a.month)),
  };
}
