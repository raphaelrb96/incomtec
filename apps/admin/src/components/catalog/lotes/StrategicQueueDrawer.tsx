'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Clock,
  Layers,
  Loader2,
  Lock,
  PauseCircle,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import type { PlanModelOption } from '@/lib/catalog/categoryPlansService';
import type { AiCategoryPlan } from '@/types/ai/categoryPlan';
import { cn } from '@/lib/utils';

interface StrategicQueueDrawerProps {
  open: boolean;
  onClose: () => void;
  plans: AiCategoryPlan[];
  modelOptions: PlanModelOption[];
  defaultModel: string;
}

interface ServerStrategicQueueItem {
  planId: string;
  categoryName: string;
  departmentName: string;
  status: 'queued' | 'running' | 'done' | 'error';
  createdCount: number;
  errorMessage?: string;
}

interface ServerStrategicQueueDoc {
  id: string;
  model: string;
  status: 'running' | 'paused' | 'done';
  totalCount: number;
  completedCount: number;
  failedCount: number;
  createdSkusTotal: number;
  currentCategoryName?: string;
  items: ServerStrategicQueueItem[];
  startedAtMs?: number;
}

export function StrategicQueueDrawer({
  open,
  onClose,
  plans,
  modelOptions,
  defaultModel,
}: StrategicQueueDrawerProps) {
  const { firebaseUser } = useAuth();
  const [selectedModel, setSelectedModel] = useState(defaultModel);
  // Nunca inicia tudo checado por padrão: o usuário marca manualmente ou clica em "Selecionar Todas"
  const [selectedPlanIds, setSelectedPlanIds] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [serverQueues, setServerQueues] = useState<ServerStrategicQueueDoc[]>([]);

  useEffect(() => {
    if (defaultModel) setSelectedModel(defaultModel);
  }, [defaultModel]);

  // Limpa seleção ao fechar o drawer para nunca carregar seleções antigas
  useEffect(() => {
    if (!open) {
      setSelectedPlanIds(new Set());
    }
  }, [open]);

  // Escuta filas estratégicas no servidor em tempo real (sobrevive a reloads)
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'ai_strategic_queues'), (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ServerStrategicQueueDoc, 'id'>),
      }));
      list.sort((a, b) => (b.startedAtMs || 0) - (a.startedAtMs || 0));
      setServerQueues(list);
    });
    return () => unsub();
  }, []);

  // Mapeia o status mais relevante de cada trabalho em todas as filas do servidor
  const { busyStatusByPlanId, latestFinishedByPlanId } = useMemo(() => {
    const busy = new Map<string, 'running' | 'queued'>();
    const finished = new Map<string, ServerStrategicQueueItem>();

    // Primeiro verifica filas ativas (running): qualquer item running ou queued bloqueia seleção
    for (const q of serverQueues) {
      if (q.status === 'running') {
        for (const it of q.items || []) {
          if (it.status === 'running') {
            busy.set(it.planId, 'running');
          } else if (it.status === 'queued' && !busy.has(it.planId)) {
            busy.set(it.planId, 'queued');
          }
        }
      }
      // Registra o resultado mais recente (done ou error) para exibição (sem bloquear re-enfileiramento)
      for (const it of q.items || []) {
        if ((it.status === 'done' || it.status === 'error') && !finished.has(it.planId)) {
          finished.set(it.planId, it);
        }
      }
    }

    // Também considera expansão estratégica individual rodando direto no documento do plano
    for (const p of plans) {
      if (
        p.strategicExpansionState === 'running' &&
        Date.now() - (p.strategicExpansionStartedAtMs || 0) < 10 * 60 * 1000
      ) {
        busy.set(p.id, 'running');
      }
    }

    return { busyStatusByPlanId: busy, latestFinishedByPlanId: finished };
  }, [serverQueues, plans]);

  // Remove automaticamente da seleção qualquer trabalho que entrou em execução/fila
  useEffect(() => {
    setSelectedPlanIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (!busyStatusByPlanId.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [busyStatusByPlanId]);

  const selectablePlans = useMemo(
    () => plans.filter((p) => !busyStatusByPlanId.has(p.id)),
    [plans, busyStatusByPlanId]
  );

  const targetPlans = useMemo(
    () => selectablePlans.filter((p) => selectedPlanIds.has(p.id)),
    [selectablePlans, selectedPlanIds]
  );

  const togglePlan = (id: string) => {
    if (busyStatusByPlanId.has(id)) return;
    setSelectedPlanIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedPlanIds(new Set(selectablePlans.map((p) => p.id)));
  };

  const handleSelectOnlyWithoutBestSellers = () => {
    setSelectedPlanIds(
      new Set(
        selectablePlans
          .filter((p) => (p.totalGeneratedProducts || 0) === 0)
          .map((p) => p.id)
      )
    );
  };

  const handleClearSelection = () => {
    setSelectedPlanIds(new Set());
  };

  const handleStartQueue = async () => {
    if (submitting || targetPlans.length === 0) return;
    const token = firebaseUser ? await firebaseUser.getIdToken() : null;
    if (!token) {
      toast.error('Sessão expirada. Faça login novamente para iniciar a fila.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/catalogo/ai-strategic-queue', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          planIds: targetPlans.map((p) => p.id),
          model: selectedModel,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        totalCount?: number;
      };
      if (!res.ok) {
        throw new Error(data.error || `Falha HTTP ${res.status}`);
      }
      setSelectedPlanIds(new Set());
      toast.success(
        `Fila automática de Best Sellers iniciada no servidor para ${data.totalCount ?? targetPlans.length} categoria(s)!`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao iniciar fila estratégica.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQueueAction = async (
    queueId: string,
    action: 'pause' | 'resume' | 'dismiss'
  ) => {
    const token = firebaseUser ? await firebaseUser.getIdToken() : null;
    if (!token) {
      toast.error('Sessão expirada. Faça login novamente.');
      return;
    }
    try {
      const res = await fetch('/api/catalogo/ai-strategic-queue', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ queueId, action }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error || 'Falha ao atualizar fila.');
      }
      if (action === 'pause') {
        toast.info('Pausa solicitada: a fila será pausada após a categoria atual.');
      }
      if (action === 'resume') toast.success('Fila estratégica retomada no servidor!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao gerenciar fila.');
    }
  };

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title="Filas Automáticas · Best Sellers"
      subtitle="Selecione trabalhos parados ou recém atualizados para executar 20 a 40 Best Sellers no servidor"
      icon={<Sparkles className="h-4 w-4 text-[#9b111e]" />}
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-400">
            {targetPlans.length} selecionado(s) · {selectablePlans.length} disponível(is)
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
            >
              Fechar
            </button>

            <button
              type="button"
              disabled={submitting || targetPlans.length === 0}
              onClick={handleStartQueue}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[#9b111e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#7d0d18] disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>Iniciar Fila Automática ({targetPlans.length})</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        {/* Status Persistente das Filas no Servidor */}
        {serverQueues.length > 0 && (
          <div className="space-y-2.5">
            {serverQueues.map((q) => {
              const processed = q.completedCount + q.failedCount;
              const pct =
                q.totalCount > 0 ? Math.min(100, Math.round((processed / q.totalCount) * 100)) : 0;
              return (
                <div
                  key={q.id}
                  className={cn(
                    'rounded-xl border p-3.5 space-y-2',
                    q.status === 'running'
                      ? 'border-red-600/40 bg-[#9b111e]/10'
                      : 'border-zinc-800 bg-zinc-900/50'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-white">
                      {q.status === 'running' ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#9b111e]" />
                      ) : q.status === 'done' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <PauseCircle className="h-4 w-4 text-amber-400" />
                      )}
                      <span>
                        {q.status === 'running'
                          ? `Executando no Servidor (${processed}/${q.totalCount})`
                          : q.status === 'paused'
                            ? `Fila Pausada (${processed}/${q.totalCount})`
                            : `Fila Concluída (${q.completedCount}/${q.totalCount})`}
                      </span>
                      <span className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-mono text-zinc-300">
                        +{q.createdSkusTotal || 0} SKUs
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {q.status === 'running' && (
                        <button
                          type="button"
                          onClick={() => handleQueueAction(q.id, 'pause')}
                          className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-red-600/40 bg-red-600/15 px-2.5 py-1 text-[11px] font-bold text-red-200 hover:bg-red-600/25"
                        >
                          <PauseCircle className="h-3.5 w-3.5" />
                          Pausar
                        </button>
                      )}
                      {q.status === 'paused' && (
                        <button
                          type="button"
                          onClick={() => handleQueueAction(q.id, 'resume')}
                          className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-bold text-white hover:border-[#9b111e]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Retomar
                        </button>
                      )}
                      {q.status !== 'running' && (
                        <button
                          type="button"
                          onClick={() => handleQueueAction(q.id, 'dismiss')}
                          className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-400 hover:text-white"
                          title="Dispensar histórico desta fila"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full border border-zinc-800 bg-zinc-950">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        q.status === 'done' ? 'bg-emerald-500' : 'bg-[#9b111e]'
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-300">
                    <span>
                      {q.status === 'running' && q.currentCategoryName
                        ? `Categoria atual: ${q.currentCategoryName} · Modelo: ${q.model}`
                        : `Modelo: ${q.model}`}
                    </span>
                    {q.failedCount > 0 && (
                      <span className="text-rose-300">{q.failedCount} erro(s)</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Seletor de Modelo */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 space-y-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            Modelo de IA para as Filas de Best Sellers
          </label>
          <SelectDropdown
            value={selectedModel}
            options={modelOptions}
            onChange={setSelectedModel}
            searchable
            placeholder="Selecionar modelo..."
            buttonClassName="w-full"
          />
        </div>

        {/* Controles de Seleção */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={selectablePlans.length === 0}
              onClick={handleSelectAll}
              className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-zinc-500 hover:text-white disabled:opacity-40"
            >
              Selecionar Todas ({selectablePlans.length})
            </button>
            <button
              type="button"
              disabled={selectablePlans.length === 0}
              onClick={handleSelectOnlyWithoutBestSellers}
              className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-zinc-500 hover:text-white disabled:opacity-40"
            >
              Apenas Sem SKUs
            </button>
            {selectedPlanIds.size > 0 && (
              <button
                type="button"
                onClick={handleClearSelection}
                className="cursor-pointer rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-400 hover:text-white"
              >
                Limpar
              </button>
            )}
          </div>
          <span className="text-[11px] text-zinc-400 tabular-nums">
            {targetPlans.length} selecionada(s)
          </span>
        </div>

        {/* Lista de Categorias / Trabalhos */}
        {plans.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center text-xs text-zinc-400">
            Nenhum trabalho em lote encontrado para enfileirar.
          </div>
        ) : (
          <div className="space-y-2 max-h-[46vh] overflow-y-auto pr-1">
            {plans.map((p) => {
              const busyState = busyStatusByPlanId.get(p.id);
              const isBusy = Boolean(busyState);
              const checked = !isBusy && selectedPlanIds.has(p.id);
              const finishedInfo = latestFinishedByPlanId.get(p.id);

              return (
                <div
                  key={p.id}
                  onClick={() => !isBusy && togglePlan(p.id)}
                  title={
                    isBusy
                      ? 'Este trabalho já está em execução ou aguardando em uma fila ativa e não pode ser checado agora'
                      : 'Clique para selecionar ou desmarcar este trabalho'
                  }
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-xl border p-3 transition',
                    isBusy
                      ? 'cursor-not-allowed border-zinc-800/70 bg-zinc-950/60 opacity-75'
                      : checked
                        ? 'cursor-pointer border-[#9b111e]/70 bg-[#9b111e]/10'
                        : 'cursor-pointer border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {isBusy ? (
                      <Lock className="h-4 w-4 shrink-0 text-zinc-500" />
                    ) : checked ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-[#9b111e]" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-zinc-500" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">{p.categoryName}</p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {p.departmentName} · {p.totalGeneratedProducts || 0} SKUs na esteira
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-1.5">
                    {busyState === 'running' ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-red-600/40 bg-[#9b111e]/15 px-2.5 py-0.5 text-[10px] font-bold text-red-200">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Executando...
                      </span>
                    ) : busyState === 'queued' ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                        <Clock className="h-3 w-3" />
                        Aguardando na Fila
                      </span>
                    ) : finishedInfo?.status === 'done' ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Recém Atualizado · +{finishedInfo.createdCount ?? 0} SKUs
                      </span>
                    ) : finishedInfo?.status === 'error' ? (
                      <span
                        title={finishedInfo.errorMessage}
                        className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold text-rose-300"
                      >
                        <XCircle className="h-3 w-3" />
                        Erro (Parado)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                        <Layers className="h-3 w-3" />
                        {checked ? 'Selecionado' : 'Parado'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SideDrawer>
  );
}
