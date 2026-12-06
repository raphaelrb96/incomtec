'use client';

import React from 'react';
import { X, Calculator, Info } from 'lucide-react';
import {
  formatSignedCurrency,
  OUTFLOW_CATEGORY_META,
  type CashControlMetrics,
} from '@/lib/cash-control/engine';
import { formatCurrency, cn } from '@/lib/utils';

export type AuditCardKey =
  | 'receita_vendas'
  | 'entradas_manuais'
  | 'lucro_liquido'
  | 'fluxo_caixa'
  | 'lucro_bruto'
  | 'despesa_total'
  | 'investimentos';

interface CalculationAuditModalProps {
  cardKey: AuditCardKey | null;
  metrics: CashControlMetrics;
  onClose: () => void;
}

const MODAL_TITLES: Record<AuditCardKey, { title: string; subtitle: string }> = {
  receita_vendas: {
    title: 'Memória de Cálculo — Receita em Vendas (Caixa)',
    subtitle: 'Soma apenas vendas e boletos efetivamente liquidados no período',
  },
  entradas_manuais: {
    title: 'Memória de Cálculo — Movimentação de Entrada em Caixa',
    subtitle: 'Total consolidado de entradas: Receita em Vendas + Entradas Manuais Recebidas',
  },
  lucro_liquido: {
    title: 'Memória de Cálculo — Lucro Líquido Real (DRE)',
    subtitle: 'Resultado operacional líquido sem inflar por aportes de sócios ou capital de giro',
  },
  fluxo_caixa: {
    title: 'Memória de Cálculo — Saldo Fluxo de Caixa Real',
    subtitle: 'Dinheiro que efetivamente entrou no caixa menos dinheiro que efetivamente saiu',
  },
  lucro_bruto: {
    title: 'Memória de Cálculo — Lucro Bruto Realizado',
    subtitle: 'Vendas liquidadas menos tributos destacados (NF-e) e CMV dos itens',
  },
  despesa_total: {
    title: 'Memória de Cálculo — Despesa Operacional Total',
    subtitle: 'Saídas manuais estruturais registradas no livro-caixa (exclui investimentos)',
  },
  investimentos: {
    title: 'Memória de Cálculo — Investimentos',
    subtitle: 'Compras de mercadorias/OCs de fornecedores e Marketing B2B',
  },
};

function AuditRow({
  label,
  value,
  signed = false,
  highlight = false,
  muted = false,
}: {
  label: string;
  value: number;
  signed?: boolean;
  highlight?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-4 py-2 px-3 rounded-lg text-xs',
        highlight
          ? 'bg-zinc-900 border border-zinc-800 font-bold text-white'
          : muted
            ? 'text-zinc-400'
            : 'text-zinc-200 border-b border-zinc-800/60'
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          'font-mono shrink-0',
          signed && value > 0 && 'text-emerald-400',
          signed && value < 0 && 'text-rose-400',
          !signed && 'text-zinc-100'
        )}
      >
        {signed ? formatSignedCurrency(value) : formatCurrency(value)}
      </span>
    </div>
  );
}

export function CalculationAuditModal({
  cardKey,
  metrics,
  onClose,
}: CalculationAuditModalProps) {
  if (!cardKey) return null;

  const meta = MODAL_TITLES[cardKey];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-xl bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-zinc-800 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">{meta.title}</h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">{meta.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2 max-h-[70vh] overflow-y-auto">
          {cardKey === 'receita_vendas' && (
            <>
              <AuditRow
                label={`(+) Vendas e Boletos Liquidados (${metrics.salesCount} recebimentos)`}
                value={metrics.salesCashInflows}
                signed
                highlight
              />
              <div className="pt-2 space-y-1">
                <AuditRow
                  label="Ticket Médio das Vendas Liquidadas"
                  value={metrics.avgTicketPaid}
                  muted
                />
                <AuditRow
                  label="(-) Tributos Destacados nas NF-e"
                  value={-metrics.ordersTaxesSum}
                  signed
                  muted
                />
                <AuditRow
                  label="(-) CMV dos Itens Vendidos"
                  value={-metrics.ordersItemsCmvSum}
                  signed
                  muted
                />
              </div>
            </>
          )}

          {cardKey === 'entradas_manuais' && (
            <>
              <AuditRow
                label={`(+) Receita em Vendas Liquidadas (${metrics.salesCount} recebimentos)`}
                value={metrics.salesCashInflows}
                signed
              />
              <AuditRow
                label="(+) Entradas Operacionais Avulsas (Reembolsos / Rendimentos / Serviços)"
                value={metrics.operatingManualInflowsPaid}
                signed
              />
              <AuditRow
                label="(+) Aportes de Sócios & Capital de Giro Recebidos"
                value={metrics.nonOperatingInflowsPaid}
                signed
              />
              <AuditRow
                label="(=) Movimentação Total de Entrada em Caixa"
                value={metrics.totalCashInflows}
                signed
                highlight
              />
              <div className="pt-2 space-y-1">
                <AuditRow
                  label="Entradas Manuais ainda Pendentes (não entraram no caixa)"
                  value={metrics.manualInflowsPending}
                  muted
                />
              </div>
            </>
          )}

          {cardKey === 'lucro_bruto' && (
            <>
              <AuditRow
                label="(+) Vendas Liquidadas no Período"
                value={metrics.salesCashInflows}
                signed
              />
              <AuditRow
                label="(-) Tributos Destacados nas NF-e (ICMS / ST / IPI)"
                value={-metrics.ordersTaxesSum}
                signed
              />
              <AuditRow
                label="(-) CMV dos Itens Vendidos (unitCost × qtd)"
                value={-metrics.ordersItemsCmvSum}
                signed
              />
              <AuditRow
                label={`(=) Lucro Bruto Realizado (${metrics.grossMargin.toFixed(1)}%)`}
                value={metrics.grossProfit}
                signed
                highlight
              />
              {metrics.salesMissingCostCount > 0 && (
                <div className="mt-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <span>
                    {metrics.salesMissingCostCount} recebimento(s) no período não possuem{' '}
                    <code className="font-mono">unitCost</code> preenchido nos itens; o CMV
                    desses pedidos foi considerado como R$ 0,00.
                  </span>
                </div>
              )}
            </>
          )}

          {cardKey === 'lucro_liquido' && (
            <>
              <AuditRow label="(+) Lucro Bruto Realizado" value={metrics.grossProfit} signed />
              <AuditRow
                label="(+) Entradas Operacionais Avulsas (Reembolsos / Rendimentos)"
                value={metrics.operatingManualInflowsPaid}
                signed
              />
              <AuditRow
                label="(-) Investimentos (OCs Fornecedores + Marketing B2B)"
                value={-metrics.totalInvestments}
                signed
              />
              <AuditRow
                label="(-) Despesa Operacional Total (9 categorias estruturais)"
                value={-metrics.totalDespesas}
                signed
              />
              <AuditRow
                label={`(=) Lucro Líquido Real (${metrics.netMargin.toFixed(1)}%)`}
                value={metrics.netProfit}
                signed
                highlight
              />
              {metrics.nonOperatingInflowsPaid > 0 && (
                <div className="mt-2 p-3 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-400 flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                  <span>
                    Aportes de sócios e capital de giro (
                    <strong className="text-zinc-200">
                      {formatCurrency(metrics.nonOperatingInflowsPaid)}
                    </strong>
                    ) somam no <strong>Saldo Fluxo de Caixa Real</strong>, mas ficam fora do Lucro
                    Líquido para não distorcer a rentabilidade operacional.
                  </span>
                </div>
              )}
            </>
          )}

          {cardKey === 'fluxo_caixa' && (
            <>
              <AuditRow
                label="(+) Vendas Liquidadas no Caixa"
                value={metrics.salesCashInflows}
                signed
              />
              <AuditRow
                label="(+) Entradas Manuais Recebidas (Aportes + Giro + Reembolsos)"
                value={metrics.manualInflowsPaid}
                signed
              />
              <AuditRow
                label="(-) Saídas Efetivamente Pagas (status = paid)"
                value={-metrics.paidOutflows}
                signed
              />
              <AuditRow
                label={`(=) Saldo Fluxo de Caixa Real (${metrics.cashFlowMargin.toFixed(1)}%)`}
                value={metrics.cashFlowBalance}
                signed
                highlight
              />
              <div className="pt-2 space-y-1">
                <AuditRow
                  label="(-) Saídas Pendentes / A Pagar no Período (status = pending)"
                  value={-metrics.pendingOutflows}
                  signed
                  muted
                />
                <AuditRow
                  label="(=) Saldo Comprometido (se todas as pendências forem pagas)"
                  value={metrics.cashFlowCommitted}
                  signed
                  muted
                />
              </div>
            </>
          )}

          {cardKey === 'despesa_total' && (
            <>
              <AuditRow
                label="(+) Total de Saídas Registradas (Pagas + Pendentes)"
                value={metrics.totalRegisteredOutflows}
              />
              <AuditRow
                label="(-) Investimentos (OCs Fornecedores + Marketing)"
                value={-metrics.totalInvestments}
                signed
              />
              <AuditRow
                label="(=) Despesa Operacional Total"
                value={metrics.totalDespesas}
                highlight
              />
              <div className="pt-3 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-1">
                  Detalhamento por Categoria Estrutural
                </p>
                {Object.values(OUTFLOW_CATEGORY_META)
                  .filter((c) => c.nature === 'expense')
                  .map((cat) => {
                    const val = metrics.categoryTotals[cat.key] || 0;
                    if (val <= 0) return null;
                    return <AuditRow key={cat.key} label={cat.label} value={val} muted />;
                  })}
              </div>
            </>
          )}

          {cardKey === 'investimentos' && (
            <>
              <AuditRow
                label="(+) Mercadorias, Reposição CD & OCs Fornecedores"
                value={metrics.cmvFornecedoresManual}
                signed
              />
              <AuditRow
                label="(+) Marketing B2B, Google Ads & Prospecção"
                value={metrics.marketingManual}
                signed
              />
              <AuditRow
                label="(=) Total em Investimentos"
                value={metrics.totalInvestments}
                signed
                highlight
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
