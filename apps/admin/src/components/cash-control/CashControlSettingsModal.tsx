'use client';

import React, { useState } from 'react';
import { Settings, Save, Loader2, DollarSign, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { settingsRepo } from '@/lib/firestore/repository';

export interface CashControlSettings {
  usdExchangeRate: number;
  eurExchangeRate: number;
  minCashReserve: number;
  monthlyRevenueGoal: number;
  maxExpenseRatioPercent: number;
  targetNetMarginPercent: number;
  defaultTaxRatePercent: number;
  includePendingInCommittedView: boolean;
}

export const DEFAULT_CASH_CONTROL_SETTINGS: CashControlSettings = {
  usdExchangeRate: 5.85,
  eurExchangeRate: 6.25,
  minCashReserve: 50000,
  monthlyRevenueGoal: 250000,
  maxExpenseRatioPercent: 40,
  targetNetMarginPercent: 12,
  defaultTaxRatePercent: 18,
  includePendingInCommittedView: true,
};

interface CashControlSettingsModalProps {
  open: boolean;
  settings: CashControlSettings;
  onClose: () => void;
  onSaved: (next: CashControlSettings) => void;
}

export function CashControlSettingsModal(props: CashControlSettingsModalProps) {
  if (!props.open) return null;
  return <CashControlSettingsDrawerInner key={JSON.stringify(props.settings)} {...props} />;
}

function CashControlSettingsDrawerInner({
  open,
  settings,
  onClose,
  onSaved,
}: CashControlSettingsModalProps) {
  const [usdExchangeRate, setUsdExchangeRate] = useState(String(settings.usdExchangeRate));
  const [eurExchangeRate, setEurExchangeRate] = useState(String(settings.eurExchangeRate));
  const [minCashReserve, setMinCashReserve] = useState(String(settings.minCashReserve));
  const [monthlyRevenueGoal, setMonthlyRevenueGoal] = useState(String(settings.monthlyRevenueGoal));
  const [maxExpenseRatioPercent, setMaxExpenseRatioPercent] = useState(
    String(settings.maxExpenseRatioPercent)
  );
  const [targetNetMarginPercent, setTargetNetMarginPercent] = useState(
    String(settings.targetNetMarginPercent)
  );
  const [defaultTaxRatePercent, setDefaultTaxRatePercent] = useState(
    String(settings.defaultTaxRatePercent)
  );
  const [includePendingInCommittedView, setIncludePendingInCommittedView] = useState(
    settings.includePendingInCommittedView
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: CashControlSettings = {
      usdExchangeRate: Math.max(0.01, Number(usdExchangeRate.replace(',', '.')) || 5.85),
      eurExchangeRate: Math.max(0.01, Number(eurExchangeRate.replace(',', '.')) || 6.25),
      minCashReserve: Math.max(0, Number(minCashReserve.replace(',', '.')) || 0),
      monthlyRevenueGoal: Math.max(0, Number(monthlyRevenueGoal.replace(',', '.')) || 0),
      maxExpenseRatioPercent: Math.min(
        100,
        Math.max(1, Number(maxExpenseRatioPercent.replace(',', '.')) || 40)
      ),
      targetNetMarginPercent: Math.min(
        100,
        Math.max(0, Number(targetNetMarginPercent.replace(',', '.')) || 12)
      ),
      defaultTaxRatePercent: Math.min(
        100,
        Math.max(0, Number(defaultTaxRatePercent.replace(',', '.')) || 18)
      ),
      includePendingInCommittedView,
    };

    setSaving(true);
    try {
      await settingsRepo.set('cashControl', next, true);
      onSaved(next);
      toast.success('Configurações do Controle de Caixa salvas!');
      onClose();
    } catch (err) {
      toast.error('Erro ao salvar configurações', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title="Configurações do Controle de Caixa"
      subtitle="Parâmetros globais de câmbio, metas financeiras e regras do semáforo"
      icon={<Settings className="w-4 h-4 text-amber-400" />}
      maxWidthClass="max-w-lg"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="cash-settings-form"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{saving ? 'Salvando...' : 'Salvar Parâmetros'}</span>
          </button>
        </div>
      }
    >
      <form id="cash-settings-form" onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              <span>Dólar (USD → BRL)</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={usdExchangeRate}
              onChange={(e) => setUsdExchangeRate(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-blue-400" />
              <span>Euro (EUR → BRL)</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={eurExchangeRate}
              onChange={(e) => setEurExchangeRate(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Reserva Mínima em Caixa (R$)
            </label>
            <input
              type="number"
              step="100"
              min="0"
              value={minCashReserve}
              onChange={(e) => setMinCashReserve(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Meta Receita Mensal (R$)
            </label>
            <input
              type="number"
              step="1000"
              min="0"
              value={monthlyRevenueGoal}
              onChange={(e) => setMonthlyRevenueGoal(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Alerta Despesas (%)
            </label>
            <input
              type="number"
              step="1"
              min="1"
              max="100"
              value={maxExpenseRatioPercent}
              onChange={(e) => setMaxExpenseRatioPercent(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Margem Alvo (%)
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="100"
              value={targetNetMarginPercent}
              onChange={(e) => setTargetNetMarginPercent(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Tributo Médio (%)
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="100"
              value={defaultTaxRatePercent}
              onChange={(e) => setDefaultTaxRatePercent(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>
        </div>

        <label className="flex items-start gap-3 p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer">
          <input
            type="checkbox"
            checked={includePendingInCommittedView}
            onChange={(e) => setIncludePendingInCommittedView(e.target.checked)}
            className="mt-0.5 accent-amber-500"
          />
          <div className="text-xs">
            <span className="font-semibold text-zinc-200 block">
              Exibir impacto de saídas pendentes na auditoria
            </span>
            <span className="text-[11px] text-zinc-400">
              Mostra o saldo comprometido caso todas as contas pendentes sejam pagas no período.
            </span>
          </div>
        </label>

        <div className="rounded-xl bg-zinc-900/50 border border-zinc-800/80 p-3 flex items-start gap-2.5 text-[11px] text-zinc-400">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            Estes parâmetros são globais para o módulo <strong>Controle de Caixa</strong> e
            ajustam automaticamente o diagnóstico de saúde financeira sem alterar a página{' '}
            <code className="text-zinc-300">/financeiro</code>.
          </span>
        </div>
      </form>
    </SideDrawer>
  );
}
