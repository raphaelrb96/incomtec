'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, X, Cpu, Sparkles, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { AdminShell } from '@/components/AdminShell';
import { DEFAULT_AI_PRICING_CATALOG } from '@/lib/ai-telemetry/pricing';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { queryDocs, setDocData } from '@/lib/firestore/db';
import type { AiModelPricing, AiProvider } from '@/types/ai';
import { cn } from '@/lib/utils';

const INTEGRATED_PROVIDERS: AiProvider[] = ['gemini', 'openai'];

export default function AiModelsPage() {
  const [providerFilter, setProviderFilter] = useState<'all' | AiProvider>('all');
  const [customModels, setCustomModels] = useState<AiModelPricing[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncNote, setLastSyncNote] = useState<string | null>(null);

  const [formProvider, setFormProvider] = useState<AiProvider>('gemini');
  const [formModel, setFormModel] = useState('');
  const [formDisplayName, setFormDisplayName] = useState('');
  const [formInputUsd, setFormInputUsd] = useState('0.15');
  const [formOutputUsd, setFormOutputUsd] = useState('0.60');
  const [formImageUsd, setFormImageUsd] = useState('');
  const [formVideoUsd, setFormVideoUsd] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCatalog = async () => {
    try {
      const docs = await queryDocs<AiModelPricing>(COLLECTIONS.AI_PRICING_CATALOG);
      setCustomModels(docs);
    } catch (err) {
      console.error('Erro ao carregar catálogo de preços:', err);
    }
  };

  useEffect(() => {
    void loadCatalog();
  }, []);

  const mergedModels = useMemo(() => {
    const map = new Map<string, AiModelPricing>();
    for (const m of DEFAULT_AI_PRICING_CATALOG) {
      if (INTEGRATED_PROVIDERS.includes(m.provider)) {
        map.set(m.id, m);
      }
    }
    for (const m of customModels) {
      map.set(m.id, m);
    }
    const list = Array.from(map.values());
    if (providerFilter === 'all') return list;
    return list.filter((m) => m.provider === providerFilter);
  }, [customModels, providerFilter]);

  const handleSyncWithAi = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/ia/sync-pricing', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao sincronizar');

      const models: AiModelPricing[] = data.models || [];
      for (const m of models) {
        await setDocData(COLLECTIONS.AI_PRICING_CATALOG, m.id, m, true);
      }
      await loadCatalog();
      setLastSyncNote(
        `Sincronizado em ${new Date(data.syncedAt).toLocaleString('pt-BR')} · ${data.sourceNote}`
      );
      toast.success(`${models.length} modelos atualizados via IA!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao sincronizar preços');
    } finally {
      setSyncing(false);
    }
  };

  const openNewModal = () => {
    setFormProvider('gemini');
    setFormModel('');
    setFormDisplayName('');
    setFormInputUsd('0.15');
    setFormOutputUsd('0.60');
    setFormImageUsd('');
    setFormVideoUsd('');
    setModalOpen(true);
  };

  const openEditModal = (m: AiModelPricing) => {
    setFormProvider(m.provider);
    setFormModel(m.model);
    setFormDisplayName(m.displayName);
    setFormInputUsd(String(m.pricing.inputPer1MUsd ?? 0));
    setFormOutputUsd(String(m.pricing.outputPer1MUsd ?? 0));
    setFormImageUsd(
      m.pricing.imagePerUnitUsd !== undefined ? String(m.pricing.imagePerUnitUsd) : ''
    );
    setFormVideoUsd(
      m.pricing.videoPerSecondUsd !== undefined ? String(m.pricing.videoPerSecondUsd) : ''
    );
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanModel = formModel.trim();
    if (!cleanModel) return;

    setSaving(true);
    try {
      const id = `${formProvider}:${cleanModel}`;
      const payload: AiModelPricing = {
        id,
        provider: formProvider,
        model: cleanModel,
        displayName: formDisplayName.trim() || cleanModel,
        description: '',
        speedRating: 'fast',
        qualityRating: 'high',
        contextWindowTokens: 1_000_000,
        pricing: {
          inputPer1MUsd: Number(formInputUsd) || 0,
          outputPer1MUsd: Number(formOutputUsd) || 0,
          ...(formImageUsd !== '' ? { imagePerUnitUsd: Number(formImageUsd) || 0 } : {}),
          ...(formVideoUsd !== '' ? { videoPerSecondUsd: Number(formVideoUsd) || 0 } : {}),
        },
        isActive: true,
      };
      await setDocData(COLLECTIONS.AI_PRICING_CATALOG, id, payload, true);
      await loadCatalog();
      setModalOpen(false);
      toast.success('Modelo salvo no catálogo!');
    } catch (err) {
      console.error('Erro ao salvar modelo:', err);
      toast.error('Erro ao salvar modelo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Modelos & Preços"
      subtitle="Gerencie os valores usados no cálculo de custo real — atualize automaticamente via IA ou edite manualmente"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void handleSyncWithAi()}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition disabled:opacity-50"
          >
            {syncing ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {syncing ? 'Sincronizando...' : 'Atualizar Preços com IA'}
          </button>
          <button
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Cadastrar Modelo
          </button>
        </div>
      }
    >
      <div className="space-y-5 max-w-[1600px] mx-auto">
        {/* Barra de Filtro + Info de Atualização */}
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(['all', 'gemini', 'openai'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setProviderFilter(p)}
                className={cn(
                  'rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition',
                  providerFilter === p
                    ? 'bg-amber-500 text-zinc-950 font-bold'
                    : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                )}
              >
                {p === 'all' ? 'Todos' : p}
              </button>
            ))}
          </div>

          <p className="text-[11px] text-zinc-400">
            {lastSyncNote ||
              'Clique em "Atualizar Preços com IA" para buscar referências recentes ou em "Editar" em qualquer card.'}
          </p>
        </div>

        {/* Grade de Cards (Sem Tabelas) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {mergedModels.map((m) => (
            <div
              key={m.id}
              className="flex flex-col justify-between rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5 space-y-4 hover:border-zinc-700/80 transition"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-400">
                    <Cpu className="h-3 w-3" />
                    {m.provider}
                  </span>
                  <h2 className="mt-2 text-base font-bold text-white">{m.displayName}</h2>
                  <code className="text-[11px] text-zinc-500">{m.model}</code>
                </div>
                <button
                  type="button"
                  onClick={() => openEditModal(m)}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  <Pencil className="h-3 w-3" />
                  Editar
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5 text-xs">
                <div>
                  <span className="text-[11px] text-zinc-500">Entrada (US$/1M)</span>
                  <div className="mt-0.5 font-mono font-semibold text-zinc-200">
                    US$ {m.pricing.inputPer1MUsd.toFixed(4)}
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-zinc-500">Saída (US$/1M)</span>
                  <div className="mt-0.5 font-mono font-semibold text-zinc-200">
                    US$ {m.pricing.outputPer1MUsd.toFixed(4)}
                  </div>
                </div>
                {(m.pricing.imagePerUnitUsd !== undefined ||
                  m.pricing.videoPerSecondUsd !== undefined) && (
                  <div className="col-span-2 border-t border-zinc-800/80 pt-2">
                    <span className="text-[11px] text-zinc-500">Mídia</span>
                    <div className="mt-0.5 font-mono font-semibold text-emerald-400">
                      {m.pricing.imagePerUnitUsd !== undefined
                        ? `US$ ${m.pricing.imagePerUnitUsd.toFixed(3)} por imagem`
                        : `US$ ${m.pricing.videoPerSecondUsd?.toFixed(3)} por seg. de vídeo`}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal de Cadastro / Edição */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="text-sm font-bold text-white">Cadastrar / Atualizar Modelo</h2>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-zinc-400">Plataforma</label>
                <select
                  value={formProvider}
                  onChange={(e) => setFormProvider(e.target.value as AiProvider)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-200"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="other">Outro</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-zinc-400">ID do Modelo (ex: gemini-3.8-flash)</label>
                <input
                  type="text"
                  required
                  value={formModel}
                  onChange={(e) => setFormModel(e.target.value)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-200"
                />
              </div>

              <div>
                <label className="mb-1 block text-zinc-400">Nome de Exibição</label>
                <input
                  type="text"
                  value={formDisplayName}
                  onChange={(e) => setFormDisplayName(e.target.value)}
                  placeholder="Ex: Gemini 3.8 Flash"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-zinc-400">Entrada (US$/1M)</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={formInputUsd}
                    onChange={(e) => setFormInputUsd(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-zinc-400">Saída (US$/1M)</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={formOutputUsd}
                    onChange={(e) => setFormOutputUsd(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-zinc-400">Por Imagem (US$)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={formImageUsd}
                    onChange={(e) => setFormImageUsd(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-zinc-400">Por Seg. Vídeo (US$)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={formVideoUsd}
                    onChange={(e) => setFormVideoUsd(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-zinc-200"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 font-semibold text-zinc-300 hover:bg-zinc-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-amber-500 px-4 py-2 font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
