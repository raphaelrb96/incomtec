'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Coins,
  X,
  Database,
  Eye,
  Cpu,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { fetchAiUsageLogs } from '@/lib/ai-telemetry/queries';
import type { AiActivityCategory, AiProvider, AiUsageLog } from '@/types/ai';
import { cn } from '@/lib/utils';

const CATEGORY_LABELS: Record<AiActivityCategory, string> = {
  video: 'Vídeo',
  image: 'Imagem',
  products: 'Produtos',
  seo: 'SEO',
  text: 'Texto',
  search: 'Busca',
  embedding: 'Embedding',
  other: 'Outro',
};

const PROVIDER_LABELS: Record<AiProvider, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  other: 'Outro',
};

export default function AiUsageRecordsPage() {
  const [logs, setLogs] = useState<AiUsageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedLog, setSelectedLog] = useState<AiUsageLog | null>(null);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const data = await fetchAiUsageLogs(300);
      setLogs(data);
    } catch (err) {
      console.error('Erro ao carregar registros de uso de IA:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLogs();
  }, []);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (categoryFilter !== 'all' && log.category !== categoryFilter) return false;
      if (providerFilter !== 'all' && log.provider !== providerFilter) return false;
      if (statusFilter !== 'all' && log.status !== statusFilter) return false;
      if (!q) return true;
      return (
        log.model.toLowerCase().includes(q) ||
        log.feature.toLowerCase().includes(q) ||
        log.inputSummary.toLowerCase().includes(q) ||
        log.outputSummary.toLowerCase().includes(q)
      );
    });
  }, [logs, search, categoryFilter, providerFilter, statusFilter]);

  const formatDateTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })}`;
    } catch {
      return iso;
    }
  };

  return (
    <AdminShell
      title="Registros de Uso"
      subtitle="Histórico detalhado de chamadas de IA com data, hora, tipo, tokens, latência, custo real e entrada/saída"
      actions={
        <button
          onClick={() => void loadLogs()}
          disabled={loading}
          className="cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 transition disabled:opacity-50"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          Atualizar
        </button>
      }
    >
      <div className="space-y-5 max-w-[1600px] mx-auto">
        {/* Barra de Filtros Responsiva */}
        <section className="relative z-30 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar modelo, função, entrada..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-700"
            />
          </div>

          <FilterSelect
            value={categoryFilter}
            onChange={setCategoryFilter}
            allLabel="Tipo: Todos"
            searchable={false}
            options={Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />

          <FilterSelect
            value={providerFilter}
            onChange={setProviderFilter}
            allLabel="Plataforma: Todas"
            searchable={false}
            options={Object.entries(PROVIDER_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />

          <FilterSelect
            value={statusFilter}
            onChange={setStatusFilter}
            allLabel="Status: Todos"
            searchable={false}
            options={[
              { value: 'success', label: 'Sucesso' },
              { value: 'error', label: 'Erro' },
            ]}
          />
        </section>

        {/* Lista de Cards de Registros */}
        {loading ? (
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-12 text-center text-xs text-zinc-400">
            Carregando registros de uso de IA...
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-2xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhum registro de uso encontrado
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              As chamadas de IA (geração de mídia, enriquecimento de produtos, etc.) gravadas no Firestore aparecerão aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredLogs.map((log, idx) => (
              <div
                key={log.id || idx}
                onClick={() => setSelectedLog(log)}
                className="cursor-pointer bg-zinc-950 hover:bg-zinc-900/80 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {log.status === 'success' ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Sucesso
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold text-rose-300">
                        <XCircle className="h-3 w-3" />
                        Erro
                      </span>
                    )}

                    <span className="inline-block rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-[10px] font-bold text-zinc-300">
                      {CATEGORY_LABELS[log.category] || log.category}
                    </span>

                    <span className="text-[11px] font-semibold text-white">
                      {log.model}
                    </span>

                    <span className="text-[11px] text-zinc-500">
                      ({PROVIDER_LABELS[log.provider] || log.provider} · {log.feature})
                    </span>

                    <span className="text-[11px] font-mono text-zinc-500 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-zinc-500" />
                      {formatDateTime(log.timestampIso)}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-200 font-medium leading-relaxed line-clamp-2">
                    <span className="text-zinc-500">Entrada:</span> {log.inputSummary}
                  </p>
                  <p className="text-[11px] text-zinc-400 line-clamp-1">
                    <span className="text-zinc-500">Saída:</span> {log.outputSummary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 lg:shrink-0 border-t border-zinc-800/80 pt-3 lg:border-t-0 lg:pt-0">
                  <div className="text-left lg:text-right font-mono">
                    <div className="text-[11px] text-zinc-400 flex items-center gap-1 lg:justify-end">
                      <Cpu className="h-3 w-3 text-zinc-500" />
                      {log.tokens?.total?.toLocaleString('pt-BR') || 0} tokens
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      {(log.latencyMs / 1000).toFixed(2)}s
                    </div>
                  </div>

                  <div className="text-left lg:text-right font-mono">
                    <div className="text-xs font-bold text-emerald-400">
                      R$ {log.costBrl.toFixed(4)}
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      US$ {log.costUsd.toFixed(5)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLog(log);
                    }}
                    className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Detalhes
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Drawer de Inspeção */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs">
          <div className="h-full w-full max-w-xl overflow-y-auto border-l border-zinc-800 bg-zinc-950 p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-zinc-800 pb-4">
              <div>
                <h2 className="text-base font-bold text-white">Detalhes da Execução</h2>
                <p className="text-xs font-mono text-zinc-400">{selectedLog.timestampIso}</p>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                <div>
                  <span className="text-[11px] text-zinc-400">Plataforma / Modelo</span>
                  <div className="mt-0.5 font-semibold text-white">
                    {selectedLog.provider} / {selectedLog.model}
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-zinc-400">Custo Real</span>
                  <div className="mt-0.5 flex items-center gap-1 font-bold text-emerald-400">
                    <Coins className="h-3.5 w-3.5" />
                    R$ {selectedLog.costBrl.toFixed(4)} (US$ {selectedLog.costUsd.toFixed(6)})
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-zinc-400">Tokens</span>
                  <div className="mt-0.5 font-mono text-zinc-200">
                    In: {selectedLog.tokens.input} · Out: {selectedLog.tokens.output} · Think:{' '}
                    {selectedLog.tokens.thinking}
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-zinc-400">Latência</span>
                  <div className="mt-0.5 font-mono text-zinc-200">
                    {selectedLog.latencyMs} ms
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-1.5 font-semibold text-zinc-300">Entrada</h3>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3 text-zinc-200 leading-relaxed">
                  {selectedLog.inputSummary}
                </div>
              </div>

              <div>
                <h3 className="mb-1.5 font-semibold text-zinc-300">Saída</h3>
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3 text-zinc-200 leading-relaxed">
                  {selectedLog.outputSummary}
                </div>
              </div>

              {selectedLog.errorMessage && (
                <div>
                  <h3 className="mb-1.5 font-semibold text-rose-400">Erro</h3>
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-rose-300">
                    {selectedLog.errorMessage}
                  </div>
                </div>
              )}

              {selectedLog.inputPayload && (
                <div>
                  <h3 className="mb-1.5 font-semibold text-zinc-300">Payload de Entrada</h3>
                  <pre className="overflow-x-auto rounded-xl border border-zinc-800 bg-black p-3 font-mono text-[11px] text-zinc-300">
                    {JSON.stringify(selectedLog.inputPayload, null, 2)}
                  </pre>
                </div>
              )}

              {selectedLog.outputPayload && (
                <div>
                  <h3 className="mb-1.5 font-semibold text-zinc-300">Payload de Saída</h3>
                  <pre className="overflow-x-auto rounded-xl border border-zinc-800 bg-black p-3 font-mono text-[11px] text-zinc-300">
                    {JSON.stringify(selectedLog.outputPayload, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
