'use client';

import React, { useState } from 'react';
import { Settings, X, Save, Loader2, DollarSign } from 'lucide-react';
import { toast } from 'sonner';
import { settingsRepo } from '@/lib/firestore/repository';

export interface CashControlSettings {
  usdExchangeRate: number;
  minCashReserve: number;
  maxExpenseRatioPercent: number;
  targetNetMarginPercent: number;
}

export const DEFAULT_CASH_CONTROL_SETTINGS: CashControlSettings = {
  usdExchangeRate: 5.85,
  minCashReserve: 50000,
  maxExpenseRatioPercent: 40,
  targetNetMarginPercent: 12,
};

interface CashControlSettingsModalProps {
  open: boolean;
  settings: CashControlSettings;
  onClose: () => void;
  onSaved: (next: CashControlSettings) => void;
}

export function CashControlSettingsModal(props: CashControlSettingsModalProps) {
  if (!props.open) return null;
  return <CashControlSettingsModalInner key={JSON.stringify(props.settings)} {...props} />;
}

function CashControlSettingsModalInner({
  settings,
  onClose,
  onSaved,
}: CashControlSettingsModalProps) {
  const [usdExchangeRate, setUsdExchangeRate] = useState(String(settings.usdExchangeRate));
  const [minCashReserve, setMinCashReserve] = useState(String(settings.minCashReserve));
  const [maxExpenseRatioPercent, setMaxExpenseRatioPercent] = useState(
    String(settings.maxExpenseRatioPercent)
  );
  const [targetNetMarginPercent, setTargetNetMarginPercent] = useState(
    String(settings.targetNetMarginPercent)
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: CashControlSettings = {
      usdExchangeRate: Math.max(0.01, Number(usdExchangeRate.replace(',', '.')) || 5.85),
      minCashReserve: Math.max(0, Number(minCashReserve.replace(',', '.')) || 0),
      maxExpenseRatioPercent: Math.min(
        100,
        Math.max(1, Number(maxExpenseRatioPercent.replace(',', '.')) || 40)
      ),
      targetNetMarginPercent: Math.min(
        100,
        Math.max(0, Number(targetNetMarginPercent.replace(',', '.')) || 12)
      ),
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
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Configurações de Caixa</h3>
              <p className="text-[11px] text-zinc-400">
                Variáveis globais e parâmetros do semáforo financeiro
              </p>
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

        <form onSubmit={handleSave} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              <span>Cotação Dólar Comercial (USD → BRL)</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={usdExchangeRate}
              onChange={(e) => setUsdExchangeRate(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
            <p className="text-[10px] text-zinc-500">
              Referência para conversão de compras/OCs internacionais e reserva em dólar.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Reserva Mínima de Segurança em Caixa (R$)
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

          <div className="grid grid-cols-2 gap-3">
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
                Margem Líquida Alvo (%)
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
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-3.5 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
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
        </form>
      </div>
    </div>
  );
}
