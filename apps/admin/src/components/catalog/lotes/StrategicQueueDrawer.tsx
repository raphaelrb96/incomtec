'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Layers,
  Loader2,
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
  const [selectedPlanIds, setSelectedPlanIds] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [serverQueues, setServerQueues] = useState<ServerStrategicQueueDoc[]>([]);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (defaultModel) setSelectedModel(defaultModel);
  }, [defaultModel]);

  // Corrige o bug do botão "Limpar": inicializa seleção apenas ao abrir o drawer
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setSelectedPlanIds(new Set(plans.map((p) => p.id)));
    }
    wasOpenRef.current = open;
  }, [open, plans]);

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

  const activeServerQueue = useMemo(
    () => serverQueues.find((q) => q.status === 'running') || serverQueues[0] || null,
    [serverQueues]
  );

  const isAnyRunning = serverQueues.some((q) => q.status === 'running');

  const targetPlans = useMemo(
    () => plans.filter((p) => selectedPlanIds.has(p.id)),
    [plans, selectedPlanIds]
  );

  const togglePlan = (id: string) => {
    setSelectedPlanIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedPlanIds(new Set(plans.map((p) => p.id)));
  };

  const handleSelectOnlyWithoutBestSellers = () => {
    setSelectedPlanIds(
      new Set(
        plans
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
      if (action === 'pause') toast.info('Pausa solicitada: a fila será pausada após a categoria atual.');
      if (action === 'resume') toast.success('Fila estratégica retomada no servidor!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao gerenciar fila.');
    }
  };

  const statusMap = useMemo(() => {
    const map = new Map<string, ServerStrategicQueueItem>();
    if (activeServerQueue?.items) {
      for (const it of activeServerQueue.items) {
        map.set(it.planId, it);
      }
    }
    return map;
  }, [activeServerQueue]);

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title="Filas Automáticas · Best Sellers"
      subtitle="Executa no servidor (20 a 40 Best Sellers com foto real por categoria), sobrevivendo a recarregamentos"
      icon={<Sparkles className="h-4 w-4 text-[#9b111e]" />}
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-400">
            {targetPlans.length} de {plans.length} categoria(s) selecionada(s)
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
              disabled={submitting || isAnyRunning || targetPlans.length === 0}
              onClick={handleStartQueue}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[#9b111e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#7d0d18] disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>
                {isAnyRunning
                  ? 'Fila Ativa no Servidor'
                  : `Iniciar Fila Automática (${targetPlans.length})`}
              </span>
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
              onClick={handleSelectAll}
              className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-zinc-500 hover:text-white"
            >
              Selecionar Todas ({plans.length})
            </button>
            <button
              type="button"
              onClick={handleSelectOnlyWithoutBestSellers}
              className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-zinc-500 hover:text-white"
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
              const checked = selectedPlanIds.has(p.id);
              const st = statusMap.get(p.id);
              return (
                <div
                  key={p.id}
                  onClick={() => togglePlan(p.id)}
                  className={cn(
                    'cursor-pointer flex items-center justify-between gap-3 rounded-xl border p-3 transition',
                    checked
                      ? 'border-[#9b111e]/60 bg-[#9b111e]/5'
                      : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {checked ? (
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

                  <div className="shrink-0">
                    {st?.status === 'running' ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-red-600/40 bg-[#9b111e]/15 px-2.5 py-0.5 text-[10px] font-bold text-red-200">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Executando...
                      </span>
                    ) : st?.status === 'done' ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        +{st.createdCount ?? 0} SKUs
                      </span>
                    ) : st?.status === 'error' ? (
                      <span
                        title={st.errorMessage}
                        className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold text-rose-300"
                      >
                        <XCircle className="h-3 w-3" />
                        Erro
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                        <Layers className="h-3 w-3" />
                        {checked ? 'Na Fila' : 'Ignorado'}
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
