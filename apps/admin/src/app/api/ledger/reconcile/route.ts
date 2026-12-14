import { NextRequest, NextResponse } from 'next/server';
import { reconcileLedgersServer } from '@/lib/ledger/ledgerServer';
import type { LedgerScope } from '@/types/ledger';

const VALID_SCOPES = new Set<LedgerScope>([
  'catalog',
  'import_queue',
  'commercial',
  'inventory',
  'finance',
  'ai_media',
  'operations',
]);

function parseScopes(raw: unknown): LedgerScope[] | undefined {
  if (typeof raw === 'string' && raw.trim()) {
    const list = raw
      .split(',')
      .map((s) => s.trim() as LedgerScope)
      .filter((s) => VALID_SCOPES.has(s));
    return list.length > 0 ? list : undefined;
  }
  if (Array.isArray(raw)) {
    const list = raw
      .map((s) => String(s).trim() as LedgerScope)
      .filter((s) => VALID_SCOPES.has(s));
    return list.length > 0 ? list : undefined;
  }
  return undefined;
}

/**
 * GET /api/ledger/reconcile
 * Shadow Audit (dryRun = true): compara os documentos atuais do Ledger com
 * o estado real das coleções no Firestore sem alterar nenhum dado.
 */
export async function GET(req: NextRequest) {
  try {
    const scopes = parseScopes(req.nextUrl.searchParams.get('scopes'));
    const report = await reconcileLedgersServer({ scopes, dryRun: true });
    return NextResponse.json({ ok: true, report });
  } catch (error) {
    console.error('[api/ledger/reconcile][GET] Erro na auditoria:', error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'Erro interno ao auditar ledger' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/ledger/reconcile
 * Executa Backfill / Reconciliação idempotente dos documentos de Metrics Ledger.
 * Body opcional: { scopes?: LedgerScope[], dryRun?: boolean }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const scopes = parseScopes(body?.scopes);
    const dryRun = Boolean(body?.dryRun);

    const report = await reconcileLedgersServer({ scopes, dryRun });
    return NextResponse.json({ ok: true, report });
  } catch (error) {
    console.error('[api/ledger/reconcile][POST] Erro na reconciliação:', error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'Erro interno ao reconciliar ledger' },
      { status: 500 }
    );
  }
}
