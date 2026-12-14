'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  Search,
  Eye,
  X,
  Database,
  Clock,
  Globe,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { auditRepo } from '@/lib/firestore/repository';
import type { AdminMockData } from '@/contexts/MockModeContext';
import { orderBy, limit } from 'firebase/firestore';
import { subscribeGlobalLedger } from '@/lib/ledger/ledgerClient';
import type { GlobalMetricsLedger } from '@/types/ledger';
import { cn } from '@/lib/utils';
import { FilterSelect } from '@/components/ui/FilterSelect';

type AuditEntry = AdminMockData['auditLogs'][number];

const ACTION_META: Record<string, { label: string; style: string }> = {
  credit_approval: {
    label: 'Aprovação Crédito',
    style: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  price_override: {
    label: 'Ajuste Preço',
    style: 'bg-red-600/15 text-red-300 border-red-600/30',
  },
  status_change: {
    label: 'Mudança Status',
    style: 'bg-red-600/15 text-red-300 border-red-600/30',
  },
  update: {
    label: 'Atualização',
    style: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
};

export default function AuditLogsPage() {
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [selectedDiffLog, setSelectedDiffLog] = useState<AuditEntry | null>(null);
  const [globalLedger, setGlobalLedger] = useState<GlobalMetricsLedger | null>(null);
  const [logs, setLogs] = useState<AuditEntry[]>([]);

  useEffect(() => {
    const unsubLedger = subscribeGlobalLedger(setGlobalLedger, () => setGlobalLedger(null));
    const unsub = auditRepo.subscribe(
      (items) => {
        setLogs(
          items.map((d) => ({
            ...(d as unknown as AuditEntry),
            id: d.id,
            actor: String(d.actor || 'Sistema'),
            role: String(d.role || 'admin'),
            action: String(d.action || 'update'),
            entity: String(d.entity || 'system'),
            entityId: String(d.entityId || d.id),
            summary: String(d.summary || ''),
            ip: String(d.ip || '—'),
            timestamp: String(d.timestamp || d.createdAtLabel || '—'),
          }))
        );
      },
      () => setLogs([]),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    return () => {
      unsubLedger();
      unsub();
    };
  }, []);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (entityFilter !== 'all' && log.entity !== entityFilter) return false;
      const term = search.trim().toLowerCase();
      if (!term) return true;
      return (
        log.actor.toLowerCase().includes(term) ||
        log.summary.toLowerCase().includes(term) ||
        log.entityId.toLowerCase().includes(term) ||
        log.ip.includes(term)
      );
    });
  }, [logs, entityFilter, search]);

  return (
    <AdminShell
      title="Histórico de Ações"
      subtitle="Registro de alterações importantes com data, responsável, endereço IP e comparativo antes e depois"
    >
      <div className="space-y-5 max-w-[1600px] mx-auto">
        <section className="relative z-30 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-0 sm:min-w-[240px] max-w-md w-full">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar operador, área, descrição ou IP..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200"
            />
          </div>

          <FilterSelect
            value={entityFilter}
            onChange={setEntityFilter}
            allLabel="Área: Todas"
            searchable={false}
            options={[
              { value: 'products', label: 'Produtos' },
              { value: 'quotes', label: 'Cotações' },
              { value: 'orders', label: 'Pedidos e Notas Fiscais' },
              { value: 'customers', label: 'Clientes e Crédito' },
            ]}
          />
        </section>

        {/* Lista de Cards de Histórico de Auditoria */}
        {filteredLogs.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhum registro de atividade encontrado
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              As ações administrativas registradas no Firestore aparecerão aqui em tempo real.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredLogs.map((log) => {
              const meta = ACTION_META[log.action] ?? ACTION_META.update;
              return (
                <div
                  key={log.id}
                  className="bg-zinc-950 hover:bg-zinc-900/80 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border',
                          meta.style
                        )}
                      >
                        {meta.label}
                      </span>

                      <span className="text-[11px] font-mono text-zinc-400">
                        {log.entity} / {log.entityId}
                      </span>

                      <span className="text-[11px] font-mono text-zinc-500 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-zinc-500" />
                        {log.timestamp}
                      </span>
                    </div>

                    <p className="text-xs text-zinc-200 font-medium leading-relaxed">
                      {log.summary}
                    </p>

                    <div className="text-[11px] text-zinc-400 flex items-center gap-2">
                      <span>Operador: <strong className="text-white font-semibold">{log.actor}</strong> ({log.role})</span>
                      <span>•</span>
                      <span className="flex items-center gap-1 font-mono text-zinc-400">
                        <Globe className="w-3 h-3 text-zinc-500" /> {log.ip}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedDiffLog(log)}
                    className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 hover:border-red-600/50 text-zinc-200 hover:text-white text-xs font-semibold cursor-pointer transition shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5 text-red-400" />
                    <span>Ver Comparativo</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Visualizador de Diff (Antes vs Depois) */}
      {selectedDiffLog && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-400" />
                <div>
                  <h3 className="text-sm font-bold text-white">Comparativo da Alteração</h3>
                  <p className="text-[11px] font-mono text-zinc-400">
                    {selectedDiffLog.timestamp} • {selectedDiffLog.actor} ({selectedDiffLog.ip})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDiffLog(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-zinc-200 font-semibold">{selectedDiffLog.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-rose-400">
                    Como Estava Antes
                  </span>
                  <pre className="bg-rose-950/20 border border-rose-500/30 rounded-lg p-3 font-mono text-[11px] text-rose-200 overflow-x-auto">
                    {JSON.stringify(selectedDiffLog.before, null, 2)}
                  </pre>
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-emerald-400">
                    Como Ficou Depois
                  </span>
                  <pre className="bg-emerald-950/20 border border-emerald-500/30 rounded-lg p-3 font-mono text-[11px] text-emerald-200 overflow-x-auto">
                    {JSON.stringify(selectedDiffLog.after, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
