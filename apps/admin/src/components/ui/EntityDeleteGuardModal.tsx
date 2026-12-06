'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRightLeft,
  EyeOff,
  Loader2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { EntityUsageReport } from '@/lib/firestore/taxonomyIntegrityService';
import { FilterSelect, FilterSelectOption } from './FilterSelect';

export type GuardEntityKind = 'marca' | 'categoria' | 'departamento';

interface EntityDeleteGuardModalProps {
  open: boolean;
  onClose: () => void;
  entityKind: GuardEntityKind;
  entityName: string;
  isCurrentlyActive?: boolean;
  targetOptions: FilterSelectOption[];
  onCheckUsage: () => Promise<EntityUsageReport>;
  onDeactivate: () => Promise<void>;
  onMigrateAndDelete: (targetId: string | null) => Promise<void>;
}

const KIND_LABELS: Record<GuardEntityKind, { singular: string; article: string }> = {
  marca: { singular: 'Marca', article: 'a' },
  categoria: { singular: 'Categoria', article: 'a' },
  departamento: { singular: 'Departamento', article: 'o' },
};

export function EntityDeleteGuardModal({
  open,
  onClose,
  entityKind,
  entityName,
  isCurrentlyActive = true,
  targetOptions,
  onCheckUsage,
  onDeactivate,
  onMigrateAndDelete,
}: EntityDeleteGuardModalProps) {
  const [mounted, setMounted] = useState(false);
  const [checking, setChecking] = useState(true);
  const [usage, setUsage] = useState<EntityUsageReport | null>(null);
  const [targetId, setTargetId] = useState('');
  const [submitting, setSubmitting] = useState<'deactivate' | 'delete' | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setChecking(true);
    setTargetId('');
    onCheckUsage()
      .then((res) => {
        if (active) setUsage(res);
      })
      .catch(() => {
        if (active) {
          toast.error('Não foi possível verificar os vínculos no banco.');
          setUsage(null);
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [open, onCheckUsage]);

  if (!open || !mounted) return null;

  const labels = KIND_LABELS[entityKind];
  const requiresTarget =
    !!usage &&
    (usage.productCount > 0 ||
      usage.pipelineCount > 0 ||
      usage.childCategoryCount > 0);
  const hasAnyLink = !!usage && usage.totalAffected > 0;

  const handleDeactivate = async () => {
    try {
      setSubmitting('deactivate');
      await onDeactivate();
      toast.success(
        `${labels.singular} "${entityName}" desativad${labels.article}. Todos os vínculos e histórico foram preservados.`
      );
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao desativar registro.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (requiresTarget && !targetId) {
      toast.error(
        `Selecione um(a) ${labels.singular.toLowerCase()} de destino para migrar os vínculos.`
      );
      return;
    }

    try {
      setSubmitting('delete');
      await onMigrateAndDelete(targetId || null);
      toast.success(
        requiresTarget
          ? `Vínculos migrados e ${labels.singular.toLowerCase()} "${entityName}" excluíd${labels.article}.`
          : `${labels.singular} "${entityName}" excluíd${labels.article} com sucesso.`
      );
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao excluir registro.');
    } finally {
      setSubmitting(null);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-zinc-800 bg-zinc-900/60">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-zinc-100">
                Verificar Exclusão de {labels.singular}
              </h3>
              <p className="text-xs text-zinc-400 truncate mt-0.5">{entityName}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {checking ? (
            <div className="flex items-center justify-center py-8 gap-2 text-xs text-zinc-400">
              <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
              Verificando vínculos em produtos, categorias e marcas...
            </div>
          ) : !usage ? (
            <p className="text-xs text-rose-400">
              Não foi possível auditar os vínculos antes da exclusão.
            </p>
          ) : (
            <>
              {/* Resumo de Impacto */}
              <div
                className={`p-3.5 rounded-xl border space-y-2 ${
                  hasAnyLink
                    ? 'bg-amber-500/10 border-amber-500/30'
                    : 'bg-emerald-500/10 border-emerald-500/30'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 ${
                      hasAnyLink ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  />
                  <span className={hasAnyLink ? 'text-amber-200' : 'text-emerald-200'}>
                    {hasAnyLink
                      ? `Trava de Integridade: ${usage.totalAffected} vínculo(s) ativo(s) encontrado(s)`
                      : 'Nenhum vínculo encontrado — exclusão segura'}
                  </span>
                </div>

                {hasAnyLink ? (
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] text-zinc-300 pt-1">
                    {usage.productCount > 0 && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-zinc-950/80 border border-zinc-800">
                        Produtos no catálogo:{' '}
                        <strong className="text-amber-300">{usage.productCount}</strong>
                      </div>
                    )}
                    {usage.pipelineCount > 0 && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-zinc-950/80 border border-zinc-800">
                        Itens na importação:{' '}
                        <strong className="text-amber-300">{usage.pipelineCount}</strong>
                      </div>
                    )}
                    {usage.childCategoryCount > 0 && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-zinc-950/80 border border-zinc-800">
                        Categorias filhas:{' '}
                        <strong className="text-amber-300">
                          {usage.childCategoryCount}
                        </strong>
                      </div>
                    )}
                    {usage.brandCount > 0 && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-zinc-950/80 border border-zinc-800">
                        Marcas referenciadas:{' '}
                        <strong className="text-amber-300">{usage.brandCount}</strong>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-emerald-300/80">
                    Este registro não possui produtos, categorias ou referências dependentes.
                  </p>
                )}
              </div>

              {/* Opção 1: Soft-Delete Recomendado */}
              {isCurrentlyActive && (
                <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-100">
                      Recomendado: Desativar em vez de excluir
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Oculta da vitrine pública mantendo o histórico de pedidos e produtos intacto.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={handleDeactivate}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-zinc-100 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {submitting === 'deactivate' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    Desativar
                  </button>
                </div>
              )}

              {/* Opção 2: Migrar Vínculos em Lote antes de Excluir */}
              {requiresTarget && (
                <div className="p-3.5 rounded-xl bg-zinc-900/40 border border-zinc-800 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <ArrowRightLeft className="w-3.5 h-3.5 text-amber-400" />
                    Migrar vínculos antes de excluir
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Para excluir permanentemente sem deixar produtos órfãos, escolha o destino que receberá todos os vínculos em lote:
                  </p>
                  <FilterSelect
                    value={targetId}
                    onChange={setTargetId}
                    placeholder={`Selecionar ${labels.singular.toLowerCase()} de destino...`}
                    searchable
                    clearable={false}
                    options={targetOptions}
                  />
                </div>
              )}

              {!requiresTarget && usage.brandCount > 0 && (
                <p className="text-[11px] text-zinc-400">
                  Ao excluir, as referências fantasmas em{' '}
                  <strong>{usage.brandCount}</strong> marca(s) serão removidas automaticamente em lote.
                </p>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-800 bg-zinc-900/60 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={submitting !== null}
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-xs font-medium text-zinc-300 cursor-pointer"
          >
            Cancelar
          </button>

          {!checking && usage && (
            <button
              type="button"
              disabled={submitting !== null || (requiresTarget && !targetId)}
              onClick={handleConfirmDelete}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              {submitting === 'delete' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              {requiresTarget ? 'Migrar Vínculos e Excluir' : 'Excluir Permanentemente'}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
