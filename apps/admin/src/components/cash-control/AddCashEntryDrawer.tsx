'use client';

import React, { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Info, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { cashEntriesRepo, auditRepo } from '@/lib/firestore/repository';
import { applyLedgerDeltaClient } from '@/lib/ledger/ledgerClient';
import type { NormalizedCashEntry } from '@/lib/cash-control/engine';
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
  editingEntry?: NormalizedCashEntry | null;
  onClose: () => void;
  onCreated?: () => void;
}

function formatDateTimeLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

function formatDateOnly(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getNowDateTimeLocal(): string {
  return formatDateTimeLocal(new Date());
}

export function AddCashEntryDrawer(props: AddCashEntryDrawerProps) {
  if (!props.open) return null;
  const drawerKey = props.editingEntry
    ? `edit-${props.editingEntry.id}`
    : `new-${props.initialDirection || 'outflow'}`;
  return <AddCashEntryDrawerInner key={drawerKey} {...props} />;
}

function AddCashEntryDrawerInner({
  open,
  initialDirection = 'outflow',
  editingEntry,
  onClose,
  onCreated,
}: AddCashEntryDrawerProps) {
  const { firebaseUser, profile } = useAuth();
  const isEditing = Boolean(editingEntry);

  const [direction, setDirection] = useState<CashDirection>(
    editingEntry?.direction ?? initialDirection
  );
  const [description, setDescription] = useState(editingEntry?.description ?? '');
  const [amountInput, setAmountInput] = useState(
    editingEntry ? String(editingEntry.amount) : ''
  );
  const [category, setCategory] = useState<CashEntryCategory>(
    editingEntry?.category ??
      (initialDirection === 'inflow' ? 'aporte_socios' : 'cmv_fornecedores')
  );
  const [costCenter, setCostCenter] = useState<CostCenter>(
    editingEntry?.costCenter ??
      (initialDirection === 'inflow' ? 'societario' : 'compras')
  );
  const [paymentMethod, setPaymentMethod] = useState<CashPaymentMethod>(
    editingEntry?.paymentMethod ?? 'pix'
  );
  const [status, setStatus] = useState<CashEntryStatus>(editingEntry?.status ?? 'paid');
  const [entryDate, setEntryDate] = useState(
    editingEntry ? formatDateTimeLocal(editingEntry.entryDate) : getNowDateTimeLocal
  );
  const [dueDate, setDueDate] = useState(
    editingEntry?.dueDate ? formatDateOnly(editingEntry.dueDate) : ''
  );
  const [counterparty, setCounterparty] = useState(editingEntry?.counterparty ?? '');
  const [relatedOrderNumber, setRelatedOrderNumber] = useState(
    editingEntry?.relatedOrderNumber ?? ''
  );
  const [invoiceOrDocNumber, setInvoiceOrDocNumber] = useState(
    editingEntry?.invoiceOrDocNumber ?? ''
  );
  const [notes, setNotes] = useState(editingEntry?.notes ?? '');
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
      const [datePart, timePart] = entryDate.split('T');
      const [y, m, d] = datePart.split('-').map(Number);
      const [hh, mm] = (timePart || '12:00').split(':').map(Number);
      const entryTs = Timestamp.fromDate(new Date(y, m - 1, d, hh, mm, 0));

      let dueTs: Timestamp | null = null;
      if (dueDate) {
        const [dy, dm, dd] = dueDate.split('-').map(Number);
        dueTs = Timestamp.fromDate(new Date(dy, dm - 1, dd, 12, 0, 0));
      }

      const actorName = profile?.displayName || firebaseUser.email || 'Operador';
      const actorRole = profile?.role || 'admin';
      const cleanAmount = Number(parsedAmount.toFixed(2));

      const docData = {
        direction,
        description: description.trim(),
        amount: cleanAmount,
        category,
        costCenter,
        paymentMethod,
        status,
        entryDate: entryTs,
        paidAt: status === 'paid' ? entryTs : null,
        dueDate: dueTs,
        counterparty: counterparty.trim(),
        relatedOrderNumber: relatedOrderNumber.trim(),
        invoiceOrDocNumber: invoiceOrDocNumber.trim(),
        notes: notes.trim(),
      };

      if (editingEntry) {
        await cashEntriesRepo.update(editingEntry.id, docData);
        await auditRepo.create({
          actor: actorName,
          actorUid: firebaseUser.uid,
          role: actorRole,
          action: 'update',
          entity: 'cashEntries',
          entityId: editingEntry.id,
          summary: `Lançamento atualizado: "${docData.description}" (R$ ${cleanAmount.toFixed(2)})`,
          severity: 'info',
          unread: false,
          href: `/controle-de-caixa/movimentacoes?edit=${editingEntry.id}`,
          createdAtLabel: new Date().toLocaleString('pt-BR'),
        });
        toast.success('Movimentação atualizada com sucesso!');
      } else {
        const newId = await cashEntriesRepo.create({
          ...docData,
          createdByUid: firebaseUser.uid,
          createdByName: actorName,
        });
        try {
          const isPaid = status === 'paid';
          const isInflow = direction === 'inflow';
          await applyLedgerDeltaClient({
            global: {
              ...(isInflow
                ? isPaid
                  ? { 'finance.cashInflowTotal': cleanAmount, 'finance.cashBalance': cleanAmount }
                  : { 'finance.receivablesOpen': cleanAmount }
                : isPaid
                  ? { 'finance.cashOutflowTotal': cleanAmount, 'finance.cashBalance': -cleanAmount }
                  : { 'finance.payablesOpen': cleanAmount }),
              'operations.auditEventsTotal': 1,
            },
            period: {
              deltas: isInflow
                ? { cashInflow: cleanAmount, [`cashInflowByCategory.${category}`]: cleanAmount }
                : { cashOutflow: cleanAmount, [`cashOutflowByCategory.${category}`]: cleanAmount },
            },
          });
        } catch {
          // não-bloqueante
        }
        await auditRepo.create({
          actor: actorName,
          actorUid: firebaseUser.uid,
          role: actorRole,
          action: direction === 'inflow' ? 'cash_inflow_create' : 'cash_outflow_create',
          entity: 'cashEntries',
          entityId: newId,
          summary: `${direction === 'inflow' ? 'Entrada' : 'Saída'} registrada: ${docData.description} (R$ ${cleanAmount.toFixed(2)})`,
          severity: 'info',
          unread: false,
          href: '/controle-de-caixa/movimentacoes',
          createdAtLabel: new Date().toLocaleString('pt-BR'),
        });
        toast.success(
          direction === 'inflow'
            ? 'Entrada registrada no Controle de Caixa!'
            : 'Saída registrada no Controle de Caixa!'
        );
      }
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
      title={
        isEditing
          ? 'Editar Movimentação de Caixa'
          : direction === 'inflow'
            ? 'Registrar Entrada em Caixa'
            : 'Registrar Saída de Caixa'
      }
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
                : 'bg-[#9b111e] hover:bg-[#7d0d18] text-white'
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
                : isEditing
                  ? 'Salvar Alterações'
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
            <span>Entrada</span>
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
            <span>Saída</span>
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
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-red-600/60"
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
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Status no Caixa *
            </label>
            <FilterSelect
              value={status}
              onChange={(val) => setStatus(val as CashEntryStatus)}
              clearable={false}
              searchable={false}
              buttonClassName="w-full justify-between"
              options={[
                {
                  value: 'paid',
                  label:
                    direction === 'inflow'
                      ? 'Liquidado (Entrou no Caixa)'
                      : 'Liquidado (Saiu do Caixa)',
                },
                {
                  value: 'pending',
                  label:
                    direction === 'inflow'
                      ? 'Pendente (A Confirmar)'
                      : 'Pendente (A Pagar / Provisionado)',
                },
              ]}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Categoria Contábil *
          </label>
          <FilterSelect
            value={category}
            onChange={(val) => setCategory(val as CashEntryCategory)}
            clearable={false}
            searchable
            searchPlaceholder="Buscar categoria..."
            buttonClassName="w-full justify-between"
            options={categoryOptions.map((cat) => ({
              value: cat.key,
              label: cat.label,
            }))}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Centro de Custo
            </label>
            <FilterSelect
              value={costCenter}
              onChange={(val) => setCostCenter(val as CostCenter)}
              clearable={false}
              searchable={false}
              buttonClassName="w-full justify-between"
              options={Object.entries(COST_CENTER_LABELS).map(([k, label]) => ({
                value: k,
                label,
              }))}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Forma de Pagamento / Recebimento
            </label>
            <FilterSelect
              value={paymentMethod}
              onChange={(val) => setPaymentMethod(val as CashPaymentMethod)}
              clearable={false}
              searchable={false}
              buttonClassName="w-full justify-between"
              options={Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => ({
                value: k,
                label,
              }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Data e Hora do Lançamento *
            </label>
            <input
              type="datetime-local"
              required
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600/60"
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
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600/60"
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
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-red-600/60"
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
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600/60"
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
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600/60"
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
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-red-600/60 resize-none"
          />
        </div>

        {/* Componente Informativo / Dicas de Controladoria */}
        <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3.5 space-y-2 text-[11px] text-zinc-400">
          <div className="flex items-center gap-1.5 text-red-400 font-bold uppercase tracking-wider text-[10px]">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Guia Rápido de Movimentação</span>
          </div>
          <ul className="space-y-1 leading-relaxed list-disc pl-4">
            <li>
              <strong className="text-zinc-200">Entrada:</strong> registra aportes de sócios,
              capital de giro, reembolsos de fornecedores ou receitas avulsas. Aportes e
              empréstimos somam no <em>Saldo de Caixa</em>, sem inflar o <em>Lucro Líquido</em>.
            </li>
            <li>
              <strong className="text-zinc-200">Saída:</strong> separa automaticamente{' '}
              <em>Investimentos</em> (OCs/Estoque e Marketing) de <em>Despesas Estruturais</em>.
            </li>
            <li>
              <strong className="text-zinc-200">Liquidado vs. Pendente:</strong> apenas lançamentos
              liquidados alteram o saldo real do caixa no momento; pendentes ficam visíveis para
              controle e baixa futura.
            </li>
          </ul>
        </div>
      </form>
    </SideDrawer>
  );
}
