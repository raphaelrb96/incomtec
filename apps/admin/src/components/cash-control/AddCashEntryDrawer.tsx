'use client';

import React, { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { useAuth } from '@/contexts/AuthContext';
import { createCashEntryAction } from '@/app/actions/cash-entry-actions';
import {
  COST_CENTER_LABELS,
  INFLOW_CATEGORY_META,
  OUTFLOW_CATEGORY_META,
  PAYMENT_METHOD_LABELS,
} from '@/lib/cash-control/engine';
import type {
  CashDirection,
  CashEntryCategory,
  CashEntryStatus,
  CashPaymentMethod,
  CostCenter,
} from '@/types/finance';
import { cn } from '@/lib/utils';

interface AddCashEntryDrawerProps {
  open: boolean;
  initialDirection?: CashDirection;
  onClose: () => void;
  onCreated?: () => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AddCashEntryDrawer(props: AddCashEntryDrawerProps) {
  if (!props.open) return null;
  return <AddCashEntryDrawerInner key={props.initialDirection || 'outflow'} {...props} />;
}

function AddCashEntryDrawerInner({
  open,
  initialDirection = 'outflow',
  onClose,
  onCreated,
}: AddCashEntryDrawerProps) {
  const { firebaseUser } = useAuth();

  const [direction, setDirection] = useState<CashDirection>(initialDirection);
  const [description, setDescription] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<CashEntryCategory>(
    initialDirection === 'inflow' ? 'aporte_socios' : 'cmv_fornecedores'
  );
  const [costCenter, setCostCenter] = useState<CostCenter>(
    initialDirection === 'inflow' ? 'societario' : 'compras'
  );
  const [paymentMethod, setPaymentMethod] = useState<CashPaymentMethod>('pix');
  const [status, setStatus] = useState<CashEntryStatus>('paid');
  const [entryDate, setEntryDate] = useState(getTodayIso);
  const [dueDate, setDueDate] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [relatedOrderNumber, setRelatedOrderNumber] = useState('');
  const [invoiceOrDocNumber, setInvoiceOrDocNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleDirectionSwitch = (nextDir: CashDirection) => {
    setDirection(nextDir);
    if (nextDir === 'inflow') {
      setCategory('aporte_socios');
      setCostCenter('societario');
    } else {
      setCategory('cmv_fornecedores');
      setCostCenter('compras');
    }
  };

  const categoryOptions =
    direction === 'inflow'
      ? Object.values(INFLOW_CATEGORY_META)
      : Object.values(OUTFLOW_CATEGORY_META);

  const resetForm = () => {
    setDescription('');
    setAmountInput('');
    setDueDate('');
    setCounterparty('');
    setRelatedOrderNumber('');
    setInvoiceOrDocNumber('');
    setNotes('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      toast.error('Usuário não autenticado.');
      return;
    }

    const parsedAmount = Number(amountInput.replace(',', '.'));
    if (!description.trim()) {
      toast.error('Informe uma descrição para o lançamento.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error('Informe um valor positivo válido em BRL.');
      return;
    }

    setSubmitting(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const result = await createCashEntryAction({
        idToken,
        direction,
        description: description.trim(),
        amount: parsedAmount,
        category,
        costCenter,
        paymentMethod,
        status,
        entryDate,
        dueDate: dueDate || '',
        counterparty: counterparty.trim(),
        relatedOrderNumber: relatedOrderNumber.trim(),
        invoiceOrDocNumber: invoiceOrDocNumber.trim(),
        notes: notes.trim(),
      });

      if (!result.success) {
        toast.error('Não foi possível registrar o lançamento', {
          description: result.error,
        });
        return;
      }

      toast.success(
        direction === 'inflow'
          ? 'Entrada registrada no Controle de Caixa!'
          : 'Saída registrada no Controle de Caixa!'
      );
      resetForm();
      onCreated?.();
      onClose();
    } catch (err) {
      toast.error('Erro inesperado ao salvar lançamento', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title={direction === 'inflow' ? 'Registrar Entrada em Caixa' : 'Registrar Saída de Caixa'}
      subtitle="Movimentação real auditável com registro automático em Histórico de Ações"
      icon={
        direction === 'inflow' ? (
          <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
        ) : (
          <ArrowUpRight className="w-4 h-4 text-rose-400" />
        )
      }
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="cash-entry-form"
            disabled={submitting}
            className={cn(
              'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer disabled:opacity-60',
              direction === 'inflow'
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
            )}
          >
            {submitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {submitting
                ? 'Salvando...'
                : direction === 'inflow'
                  ? 'Confirmar Entrada'
                  : 'Confirmar Saída'}
            </span>
          </button>
        </div>
      }
    >
      <form id="cash-entry-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Seletor de Direção (Entrada vs Saída) */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-900 border border-zinc-800 rounded-xl">
          <button
            type="button"
            onClick={() => handleDirectionSwitch('inflow')}
            className={cn(
              'flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer',
              direction === 'inflow'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-zinc-400 hover:text-white'
            )}
          >
            <ArrowDownLeft className="w-3.5 h-3.5" />
            <span>Entrada (+ Caixa)</span>
          </button>
          <button
            type="button"
            onClick={() => handleDirectionSwitch('outflow')}
            className={cn(
              'flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer',
              direction === 'outflow'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-zinc-400 hover:text-white'
            )}
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Saída (- Caixa)</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Descrição *
          </label>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              direction === 'inflow'
                ? 'Ex.: Aporte sócio p/ capital de giro, Reembolso Pilz...'
                : 'Ex.: Pagamento OC-2026-0412 Siemens, Guia DAS, Frete Braspress...'
            }
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500/60"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Valor (R$) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0,00"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Status no Caixa *
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as CashEntryStatus)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500/60"
            >
              <option value="paid">
                {direction === 'inflow'
                  ? 'Liquidado (Entrou no Caixa)'
                  : 'Liquidado (Saiu do Caixa)'}
              </option>
              <option value="pending">
                {direction === 'inflow'
                  ? 'Pendente (A Confirmar)'
                  : 'Pendente (A Pagar / Provisionado)'}
              </option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Categoria Contábil *
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as CashEntryCategory)}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500/60"
          >
            {categoryOptions.map((cat) => (
              <option key={cat.key} value={cat.key}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Centro de Custo
            </label>
            <select
              value={costCenter}
              onChange={(e) => setCostCenter(e.target.value as CostCenter)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500/60"
            >
              {Object.entries(COST_CENTER_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Forma de Pagamento / Recebimento
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as CashPaymentMethod)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500/60"
            >
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Data do Lançamento *
            </label>
            <input
              type="date"
              required
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Vencimento (Opcional)
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            {direction === 'inflow'
              ? 'Origem / Sócio / Banco / Fornecedor'
              : 'Fornecedor / Favorecido'}
          </label>
          <input
            type="text"
            value={counterparty}
            onChange={(e) => setCounterparty(e.target.value)}
            placeholder={
              direction === 'inflow'
                ? 'Ex.: Sócio João Silva, Banco Itaú PJ, Siemens Brasil'
                : 'Ex.: Pilz do Brasil, Braspress, Receita Federal'
            }
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500/60"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Nº Pedido / OC Vinculada
            </label>
            <input
              type="text"
              value={relatedOrderNumber}
              onChange={(e) => setRelatedOrderNumber(e.target.value)}
              placeholder="Ex.: PED-2026-0842 ou OC-412"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Nº NF-e / Guia / Contrato
            </label>
            <input
              type="text"
              value={invoiceOrDocNumber}
              onChange={(e) => setInvoiceOrDocNumber(e.target.value)}
              placeholder="Ex.: NF 004.892 / DARF 0561"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500/60"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Observações
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Detalhes adicionais para auditoria contábil..."
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-amber-500/60 resize-none"
          />
        </div>
      </form>
    </SideDrawer>
  );
}
