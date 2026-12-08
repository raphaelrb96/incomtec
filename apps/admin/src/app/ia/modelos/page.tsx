'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Cpu,
  Database,
  Check,
  MessageSquare,
  FileText,
  Image as ImageIcon,
  Video,
  Volume2,
  Layers,
} from 'lucide-react';
import { toast } from 'sonner';
import { AdminShell } from '@/components/AdminShell';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { deleteDocById, queryDocs, setDocData } from '@/lib/firestore/db';
import { DEFAULT_USD_TO_BRL } from '@/lib/ai-telemetry/pricing';
import type { AiModelPricing, AiWorkTopic } from '@/types/ai';
import { cn } from '@/lib/utils';

const CONTENT_TYPE_META: Record<
  AiWorkTopic,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  conversations: { label: 'Conversas e Texto', icon: MessageSquare },
  documents: { label: 'Documentos e Análise', icon: FileText },
  image: { label: 'Imagem', icon: ImageIcon },
  video: { label: 'Vídeo', icon: Video },
  audio: { label: 'Áudio e Voz', icon: Volume2 },
  other: { label: 'Outros', icon: Layers },
};

const CONTENT_TYPE_ORDER: AiWorkTopic[] = [
  'conversations',
  'documents',
  'image',
  'video',
  'audio',
  'other',
];

const PROVIDER_LABELS: Record<string, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  deepseek: 'DeepSeek',
  groq: 'Groq',
  xai: 'xAI (Grok)',
  mistral: 'Mistral',
};

const PROVIDER_PRESETS = [
  { value: 'gemini', label: 'Google Gemini' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'groq', label: 'Groq' },
  { value: 'xai', label: 'xAI (Grok)' },
  { value: 'mistral', label: 'Mistral' },
  { value: '__custom__', label: 'Outra empresa (digitar manualmente)' },
];

function getModelContentTypes(m: AiModelPricing): AiWorkTopic[] {
  if (Array.isArray(m.generatableTypes) && m.generatableTypes.length > 0) {
    return m.generatableTypes;
  }
  if (m.workTopic) return [m.workTopic];
  if (m.pricing.videoPerSecondUsd !== undefined) return ['video'];
  if (m.pricing.imagePerUnitUsd !== undefined) return ['image'];
  return ['conversations'];
}

export default function AiModelsPage() {
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [contentTypeFilter, setContentTypeFilter] = useState<string>('all');
  const [models, setModels] = useState<AiModelPricing[]>([]);
  const [loading, setLoading] = useState(true);

  // SideDrawer Cadastro/Edição manual
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOriginalId, setEditingOriginalId] = useState<string | null>(null);
  const [providerChoice, setProviderChoice] = useState('gemini');
  const [customProvider, setCustomProvider] = useState('');
  const [formModel, setFormModel] = useState('');
  const [formDisplayName, setFormDisplayName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formContentTypes, setFormContentTypes] = useState<AiWorkTopic[]>(['conversations']);
  const [formInputUsd, setFormInputUsd] = useState('0.30');
  const [formOutputUsd, setFormOutputUsd] = useState('2.50');
  const [formImageUsd, setFormImageUsd] = useState('');
  const [formVideoUsd, setFormVideoUsd] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCatalog = async () => {
    setLoading(true);
    try {
      const docs = await queryDocs<AiModelPricing>(COLLECTIONS.AI_PRICING_CATALOG);
      setModels(docs.sort((a, b) => a.provider.localeCompare(b.provider)));
    } catch (err) {
      console.error('Erro ao carregar catálogo do Firestore:', err);
      toast.error('Erro ao carregar catálogo de modelos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCatalog();
  }, []);

  const availableProviders = useMemo(() => {
    const set = new Set<string>();
    for (const m of models) {
      if (m.provider) set.add(m.provider.toLowerCase());
    }
    return ['all', ...Array.from(set).sort()];
  }, [models]);

  const filteredModels = useMemo(() => {
    return models.filter((m) => {
      if (providerFilter !== 'all' && m.provider.toLowerCase() !== providerFilter) {
        return false;
      }
      if (contentTypeFilter !== 'all') {
        const types = getModelContentTypes(m);
        if (!types.includes(contentTypeFilter as AiWorkTopic)) return false;
      }
      return true;
    });
  }, [models, providerFilter, contentTypeFilter]);

  // Agrupado por Empresa (Container por Provedor -> Modelos + Tipos de Conteúdo Gerável)
  const groupedByProvider = useMemo(() => {
    const map = new Map<string, AiModelPricing[]>();
    for (const m of filteredModels) {
      const prov = m.provider.toLowerCase();
      if (!map.has(prov)) map.set(prov, []);
      map.get(prov)!.push(m);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([provider, items]) => ({
        provider,
        label: PROVIDER_LABELS[provider] || provider.toUpperCase(),
        items,
      }));
  }, [filteredModels]);

  const toggleFormContentType = (t: AiWorkTopic) => {
    setFormContentTypes((prev) => {
      if (prev.includes(t)) {
        return prev.length > 1 ? prev.filter((x) => x !== t) : prev;
      }
      return [...prev, t];
    });
  };

  const openNewModal = () => {
    setEditingOriginalId(null);
    setProviderChoice('gemini');
    setCustomProvider('');
    setFormModel('');
    setFormDisplayName('');
    setFormDescription('');
    setFormContentTypes(['conversations']);
    setFormInputUsd('0.30');
    setFormOutputUsd('2.50');
    setFormImageUsd('');
    setFormVideoUsd('');
    setModalOpen(true);
  };

  const openEditModal = (m: AiModelPricing) => {
    setEditingOriginalId(m.id);
    const isPreset = PROVIDER_PRESETS.some(
      (p) => p.value === m.provider.toLowerCase() && p.value !== '__custom__'
    );
    if (isPreset) {
      setProviderChoice(m.provider.toLowerCase());
      setCustomProvider('');
    } else {
      setProviderChoice('__custom__');
      setCustomProvider(m.provider);
    }
    setFormModel(m.model);
    setFormDisplayName(m.displayName);
    setFormDescription(m.description || '');
    setFormContentTypes(getModelContentTypes(m));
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

  const handleDelete = async (m: AiModelPricing) => {
    try {
      await deleteDocById(COLLECTIONS.AI_PRICING_CATALOG, m.id);
      await loadCatalog();
      toast.success(`Modelo ${m.displayName} removido.`);
    } catch (err) {
      console.error('Erro ao remover modelo:', err);
      toast.error('Erro ao remover modelo.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedProvider =
      providerChoice === '__custom__' ? customProvider.trim().toLowerCase() : providerChoice;
    const cleanModel = formModel.trim();
    if (!resolvedProvider || !cleanModel) {
      toast.error('Informe a empresa e o ID do modelo.');
      return;
    }

    setSaving(true);
    try {
      const id = `${resolvedProvider}:${cleanModel}`;
      if (editingOriginalId && editingOriginalId !== id) {
        await deleteDocById(COLLECTIONS.AI_PRICING_CATALOG, editingOriginalId);
      }

      const payload: AiModelPricing = {
        id,
        provider: resolvedProvider,
        model: cleanModel,
        displayName: formDisplayName.trim() || cleanModel,
        workTopic: formContentTypes[0] || 'conversations',
        generatableTypes: formContentTypes,
        description: formDescription.trim(),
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
      toast.success('Modelo salvo no Firestore!');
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
      subtitle="Catálogo mantido no Firestore por provedor, exibindo cada modelo e seus tipos de conteúdo gerável"
      actions={
        <button
          type="button"
          onClick={openNewModal}
          className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#9b111e] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7d0d18] transition"
        >
          <Plus className="h-3.5 w-3.5" />
          Cadastrar Modelo
        </button>
      }
    >
      <div className="space-y-6 max-w-[1600px] mx-auto">
        {/* Filtros por Tipo de Conteúdo Gerável e Empresa */}
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase text-zinc-500 mr-1">
              Conteúdo Gerável:
            </span>
            <button
              type="button"
              onClick={() => setContentTypeFilter('all')}
              className={cn(
                'cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition',
                contentTypeFilter === 'all'
                  ? 'bg-[#9b111e] text-white font-bold'
                  : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              )}
            >
              Todos
            </button>
            {CONTENT_TYPE_ORDER.map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setContentTypeFilter(t)}
                className={cn(
                  'cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition',
                  contentTypeFilter === t
                    ? 'bg-[#9b111e] text-white font-bold'
                    : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                )}
              >
                {CONTENT_TYPE_META[t].label}
              </button>
            ))}
          </div>

          {availableProviders.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800/80 pt-3">
              <span className="text-[11px] font-semibold uppercase text-zinc-500 mr-1">
                Empresa:
              </span>
              {availableProviders.map((p) => (
                <button
                  type="button"
                  key={p}
                  onClick={() => setProviderFilter(p)}
                  className={cn(
                    'cursor-pointer rounded-xl px-3 py-1 text-xs font-semibold capitalize transition',
                    providerFilter === p
                      ? 'bg-zinc-200 text-zinc-950 font-bold'
                      : 'border border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                  )}
                >
                  {p === 'all' ? 'Todas' : PROVIDER_LABELS[p] || p}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Containers por Empresa -> Modelos e Tipos de Conteúdo Gerável */}
        {loading ? (
          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-12 text-center text-xs text-zinc-400">
            Carregando catálogo do Firestore...
          </div>
        ) : groupedByProvider.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950 p-12 text-center space-y-4">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white">
                Nenhum modelo encontrado no Firestore
              </h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Cadastre um modelo manualmente ou execute o script de seed dos desenvolvedores para popular a coleção aiPricingCatalog.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewModal}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#9b111e] px-4 py-2 text-xs font-bold text-white hover:bg-[#7d0d18] transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Cadastrar Modelo
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedByProvider.map(({ provider, label, items }) => (
              <section
                key={provider}
                className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-red-600/30 bg-red-600/10">
                      <Cpu className="h-4 w-4 text-red-400" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-white">{label}</h2>
                      <p className="text-[11px] text-zinc-400">
                        {items.length} modelo(s) e seus tipos de conteúdo gerável
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {items.map((m) => {
                    const contentTypes = getModelContentTypes(m);
                    return (
                      <div
                        key={m.id}
                        className="flex flex-col justify-between rounded-xl border border-zinc-800/90 bg-zinc-900/40 p-4 space-y-3 hover:border-red-600/35 transition"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-bold text-white">
                                {m.displayName}
                              </h3>
                              <code className="text-[11px] text-zinc-400">{m.model}</code>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(m)}
                                className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition"
                              >
                                <Pencil className="h-3 w-3" />
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDelete(m)}
                                title="Remover modelo"
                                className="cursor-pointer inline-flex items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400 transition"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Tipos de Conteúdo Gerável */}
                          <div className="flex flex-wrap gap-1.5">
                            {contentTypes.map((t) => {
                              const meta = CONTENT_TYPE_META[t] || CONTENT_TYPE_META.other;
                              const Icon = meta.icon;
                              return (
                                <span
                                  key={t}
                                  className="inline-flex items-center gap-1 rounded-full border border-red-600/30 bg-red-600/10 px-2.5 py-0.5 text-[10px] font-semibold text-red-300"
                                >
                                  <Icon className="h-3 w-3" />
                                  {meta.label}
                                </span>
                              );
                            })}
                          </div>

                          {m.description && (
                            <p className="text-[11px] text-zinc-400 leading-relaxed">
                              {m.description}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3 text-xs">
                          <div>
                            <span className="text-[11px] text-zinc-500">
                              Entrada (US$/1M)
                            </span>
                            <div className="mt-0.5 font-mono font-semibold text-zinc-200">
                              US$ {m.pricing.inputPer1MUsd.toFixed(4)}
                            </div>
                          </div>
                          <div>
                            <span className="text-[11px] text-zinc-500">
                              Saída (US$/1M)
                            </span>
                            <div className="mt-0.5 font-mono font-semibold text-zinc-200">
                              US$ {m.pricing.outputPer1MUsd.toFixed(4)}
                            </div>
                          </div>
                          {(m.pricing.thinkingPer1MUsd !== undefined ||
                            m.pricing.imagePerUnitUsd !== undefined ||
                            m.pricing.videoPerSecondUsd !== undefined) && (
                            <div className="col-span-2 border-t border-zinc-800/80 pt-2 space-y-1.5">
                              {m.pricing.thinkingPer1MUsd !== undefined && (
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-zinc-500">Thinking (US$/1M)</span>
                                  <span className="font-mono font-semibold text-zinc-200">
                                    US$ {m.pricing.thinkingPer1MUsd.toFixed(4)}
                                  </span>
                                </div>
                              )}
                              {(m.pricing.imagePerUnitUsd !== undefined ||
                                m.pricing.videoPerSecondUsd !== undefined) && (
                                <div>
                                  <span className="text-[11px] text-zinc-500">
                                    Mídia (Referência Unitária)
                                  </span>
                                  <div className="mt-0.5 font-mono font-semibold text-emerald-400">
                                    {m.pricing.imagePerUnitUsd !== undefined
                                      ? `US$ ${m.pricing.imagePerUnitUsd.toFixed(4)} / imagem (~R$ ${(
                                          m.pricing.imagePerUnitUsd * DEFAULT_USD_TO_BRL
                                        ).toFixed(2)})`
                                      : `US$ ${m.pricing.videoPerSecondUsd?.toFixed(4)} / seg. vídeo (~R$ ${(
                                          (m.pricing.videoPerSecondUsd ?? 0) * DEFAULT_USD_TO_BRL
                                        ).toFixed(2)})`}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* SideDrawer Imersivo: Cadastro / Edição Manual de Modelo */}
      <SideDrawer
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingOriginalId ? 'Editar Modelo de IA' : 'Cadastrar Modelo de IA'}
        subtitle="Configure manualmente a empresa, tipos de conteúdo gerável e preços em USD no Firestore"
        icon={<Cpu className="h-4 w-4 text-red-400" />}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="ai-model-form"
              disabled={saving}
              className="cursor-pointer disabled:cursor-not-allowed rounded-xl bg-[#9b111e] px-4 py-2 text-xs font-bold text-white hover:bg-[#7d0d18] transition disabled:opacity-50"
            >
              {saving ? 'Salvando...' : 'Salvar Modelo'}
            </button>
          </div>
        }
      >
        <form id="ai-model-form" onSubmit={handleSave} className="space-y-4 text-xs">
          <div>
            <label className="mb-1.5 block font-semibold text-zinc-300">
              Empresa / Plataforma
            </label>
            <SelectDropdown
              value={providerChoice}
              onChange={setProviderChoice}
              searchable
              searchPlaceholder="Buscar empresa..."
              options={PROVIDER_PRESETS.map((p) => ({
                value: p.value,
                label: p.label,
              }))}
            />
          </div>

          {providerChoice === '__custom__' && (
            <div>
              <label className="mb-1.5 block font-semibold text-zinc-300">
                Nome da Nova Empresa (ex: perplexity, cohere)
              </label>
              <input
                type="text"
                required
                value={customProvider}
                onChange={(e) => setCustomProvider(e.target.value)}
                placeholder="Digite o identificador da empresa..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-red-600/60 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block font-semibold text-zinc-300">
              Tipos de Conteúdo Gerável
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CONTENT_TYPE_ORDER.map((t) => {
                const selected = formContentTypes.includes(t);
                const meta = CONTENT_TYPE_META[t];
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleFormContentType(t)}
                    className={cn(
                      'cursor-pointer flex items-center justify-between rounded-xl border px-3 py-2 text-[11px] font-semibold transition',
                      selected
                        ? 'border-red-600 bg-red-600/15 text-red-300'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700'
                    )}
                  >
                    <span>{meta.label}</span>
                    {selected && <Check className="h-3.5 w-3.5 text-red-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-semibold text-zinc-300">
              ID do Modelo na API (ex: gemini-3.8-flash)
            </label>
            <input
              type="text"
              required
              value={formModel}
              onChange={(e) => setFormModel(e.target.value)}
              placeholder="gemini-3.8-flash"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-red-600/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-semibold text-zinc-300">
              Nome de Exibição
            </label>
            <input
              type="text"
              value={formDisplayName}
              onChange={(e) => setFormDisplayName(e.target.value)}
              placeholder="Ex: Gemini 3.8 Flash"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-red-600/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-semibold text-zinc-300">
              Descrição Curta
            </label>
            <input
              type="text"
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Ex: Alta vazão e baixo custo para catálogo B2B"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-red-600/60 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block font-semibold text-zinc-300">
                Entrada (US$/1M)
              </label>
              <input
                type="number"
                step="0.0001"
                value={formInputUsd}
                onChange={(e) => setFormInputUsd(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-red-600/60 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-semibold text-zinc-300">
                Saída (US$/1M)
              </label>
              <input
                type="number"
                step="0.0001"
                value={formOutputUsd}
                onChange={(e) => setFormOutputUsd(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-red-600/60 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block font-semibold text-zinc-300">
                Por Imagem (US$)
              </label>
              <input
                type="number"
                step="0.001"
                value={formImageUsd}
                onChange={(e) => setFormImageUsd(e.target.value)}
                placeholder="Opcional"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-red-600/60 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-semibold text-zinc-300">
                Por Seg. Vídeo (US$)
              </label>
              <input
                type="number"
                step="0.001"
                value={formVideoUsd}
                onChange={(e) => setFormVideoUsd(e.target.value)}
                placeholder="Opcional"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-red-600/60 focus:outline-none"
              />
            </div>
          </div>
        </form>
      </SideDrawer>
    </AdminShell>
  );
}
