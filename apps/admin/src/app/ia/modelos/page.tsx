'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Cpu,
  Sparkles,
  RefreshCw,
  Database,
  Check,
  MessageSquare,
  FileText,
  Image as ImageIcon,
  Video,
  Volume2,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { AdminShell } from '@/components/AdminShell';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { deleteDocById, queryDocs, setDocData } from '@/lib/firestore/db';
import type { AiModelPricing, AiWorkTopic } from '@/types/ai';
import { cn } from '@/lib/utils';

const TOPIC_META: Record<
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

const TOPIC_ORDER: AiWorkTopic[] = [
  'conversations',
  'documents',
  'image',
  'video',
  'audio',
  'other',
];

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

function inferWorkTopic(m: AiModelPricing): AiWorkTopic {
  if (m.workTopic) return m.workTopic;
  if (m.pricing.videoPerSecondUsd !== undefined) return 'video';
  if (m.pricing.imagePerUnitUsd !== undefined) return 'image';
  return 'conversations';
}

function groupByTopicAndProvider(list: AiModelPricing[]) {
  const topicMap = new Map<AiWorkTopic, Map<string, AiModelPricing[]>>();
  for (const m of list) {
    const topic = inferWorkTopic(m);
    const provider = m.provider.toLowerCase();
    if (!topicMap.has(topic)) topicMap.set(topic, new Map());
    const provMap = topicMap.get(topic)!;
    if (!provMap.has(provider)) provMap.set(provider, []);
    provMap.get(provider)!.push(m);
  }
  return TOPIC_ORDER.filter((t) => topicMap.has(t)).map((topic) => ({
    topic,
    providers: Array.from(topicMap.get(topic)!.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([provider, items]) => ({ provider, items })),
  }));
}

export default function AiModelsPage() {
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [models, setModels] = useState<AiModelPricing[]>([]);
  const [loading, setLoading] = useState(true);

  // SideDrawer Cadastro/Edição manual
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOriginalId, setEditingOriginalId] = useState<string | null>(null);
  const [providerChoice, setProviderChoice] = useState('gemini');
  const [customProvider, setCustomProvider] = useState('');
  const [formModel, setFormModel] = useState('');
  const [formDisplayName, setFormDisplayName] = useState('');
  const [formTopic, setFormTopic] = useState<AiWorkTopic>('conversations');
  const [formInputUsd, setFormInputUsd] = useState('0.30');
  const [formOutputUsd, setFormOutputUsd] = useState('2.50');
  const [formImageUsd, setFormImageUsd] = useState('');
  const [formVideoUsd, setFormVideoUsd] = useState('');
  const [saving, setSaving] = useState(false);

  // SideDrawer Consulta Inteligente
  const [consultOpen, setConsultOpen] = useState(false);
  const [consultMode, setConsultMode] = useState<'existing' | 'discover'>('discover');
  const [consulting, setConsulting] = useState(false);
  const [consultResults, setConsultResults] = useState<AiModelPricing[]>([]);
  const [consultNote, setConsultNote] = useState<string | null>(null);
  const [consultError, setConsultError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [importing, setImporting] = useState(false);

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
      if (topicFilter !== 'all' && inferWorkTopic(m) !== topicFilter) {
        return false;
      }
      return true;
    });
  }, [models, providerFilter, topicFilter]);

  const groupedCatalog = useMemo(
    () => groupByTopicAndProvider(filteredModels),
    [filteredModels]
  );

  const groupedConsultResults = useMemo(
    () => groupByTopicAndProvider(consultResults),
    [consultResults]
  );

  const runSmartConsult = async (mode: 'existing' | 'discover') => {
    setConsultMode(mode);
    setConsulting(true);
    setConsultResults([]);
    setConsultNote(null);
    setConsultError(null);
    setSelectedIds(new Set());

    try {
      const res = await fetch('/api/ia/sync-pricing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          existingModels: models.map((m) => ({
            provider: m.provider,
            model: m.model,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha na Consulta Inteligente');

      const found: AiModelPricing[] = data.models || [];
      setConsultResults(found);
      setConsultNote(data.sourceNote || null);

      if (mode === 'existing') {
        setSelectedIds(new Set(found.map((m) => m.id)));
      }
      toast.success(`${found.length} modelo(s) encontrados.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro na Consulta Inteligente';
      setConsultError(msg);
    } finally {
      setConsulting(false);
    }
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleImportSelected = async () => {
    const toImport = consultResults.filter((m) => selectedIds.has(m.id));
    if (toImport.length === 0) return;

    setImporting(true);
    try {
      for (const m of toImport) {
        await setDocData(COLLECTIONS.AI_PRICING_CATALOG, m.id, m, true);
      }
      await loadCatalog();
      setConsultOpen(false);
      toast.success(`${toImport.length} modelo(s) importados para o Firestore!`);
    } catch (err) {
      console.error('Erro ao importar modelos:', err);
      toast.error('Erro ao importar modelos selecionados.');
    } finally {
      setImporting(false);
    }
  };

  const openNewModal = () => {
    setEditingOriginalId(null);
    setProviderChoice('gemini');
    setCustomProvider('');
    setFormModel('');
    setFormDisplayName('');
    setFormTopic('conversations');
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
    setFormTopic(inferWorkTopic(m));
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
        workTopic: formTopic,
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
      subtitle="IAs e modelos armazenados no Firestore, organizados por tópico de trabalho e empresa"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setConsultOpen(true);
              setConsultResults([]);
              setConsultNote(null);
              setConsultError(null);
            }}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Consulta Inteligente
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Cadastrar Modelo
          </button>
        </div>
      }
    >
      <div className="space-y-6 max-w-[1600px] mx-auto">
        {/* Filtros por Tópico de Trabalho e Empresa */}
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase text-zinc-500 mr-1">
              Trabalho:
            </span>
            <button
              type="button"
              onClick={() => setTopicFilter('all')}
              className={cn(
                'cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition',
                topicFilter === 'all'
                  ? 'bg-amber-500 text-zinc-950 font-bold'
                  : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              )}
            >
              Todos
            </button>
            {TOPIC_ORDER.map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setTopicFilter(t)}
                className={cn(
                  'cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition',
                  topicFilter === t
                    ? 'bg-amber-500 text-zinc-950 font-bold'
                    : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                )}
              >
                {TOPIC_META[t].label}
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
                  {p === 'all' ? 'Todas' : p}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Catálogo Agrupado por Tópico de Trabalho -> Empresa -> Modelos */}
        {loading ? (
          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950 p-12 text-center text-xs text-zinc-400">
            Carregando catálogo do Firestore...
          </div>
        ) : groupedCatalog.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950 p-12 text-center space-y-4">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white">
                Nenhum modelo cadastrado no Firestore
              </h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Abra a &ldquo;Consulta Inteligente&rdquo; para descobrir e importar modelos do mercado por tipo de trabalho ou cadastre manualmente.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setConsultOpen(true)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Consulta Inteligente
              </button>
              <button
                type="button"
                onClick={openNewModal}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Cadastrar Modelo
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedCatalog.map(({ topic, providers }) => {
              const TopicIcon = TOPIC_META[topic].icon;
              return (
                <section key={topic} className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-zinc-800 pb-2">
                    <TopicIcon className="h-4 w-4 text-amber-400" />
                    <h2 className="text-sm font-bold text-white">
                      {TOPIC_META[topic].label}
                    </h2>
                  </div>

                  <div className="space-y-4">
                    {providers.map(({ provider, items }) => (
                      <div key={provider} className="space-y-2.5">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                          <Cpu className="h-3.5 w-3.5" />
                          {provider}
                        </h3>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                          {items.map((m) => (
                            <div
                              key={m.id}
                              className="flex flex-col justify-between rounded-2xl border border-zinc-800/90 bg-zinc-950 p-4 space-y-3 hover:border-zinc-700/80 transition"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h4 className="text-sm font-bold text-white">
                                    {m.displayName}
                                  </h4>
                                  <code className="text-[11px] text-zinc-500">{m.model}</code>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(m)}
                                    className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white transition"
                                  >
                                    <Pencil className="h-3 w-3" />
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDelete(m)}
                                    title="Remover modelo"
                                    className="cursor-pointer inline-flex items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400 transition"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3 text-xs">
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
                                {(m.pricing.imagePerUnitUsd !== undefined ||
                                  m.pricing.videoPerSecondUsd !== undefined) && (
                                  <div className="col-span-2 border-t border-zinc-800/80 pt-2">
                                    <span className="text-[11px] text-zinc-500">Mídia</span>
                                    <div className="mt-0.5 font-mono font-semibold text-emerald-400">
                                      {m.pricing.imagePerUnitUsd !== undefined
                                        ? `US$ ${m.pricing.imagePerUnitUsd.toFixed(3)} / imagem`
                                        : `US$ ${m.pricing.videoPerSecondUsd?.toFixed(3)} / seg. vídeo`}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* SideDrawer Imersivo: Consulta Inteligente */}
      <SideDrawer
        open={consultOpen}
        onClose={() => setConsultOpen(false)}
        title="Consulta Inteligente"
        subtitle="Atualize modelos já cadastrados ou descubra novas IAs do mercado por tópico de trabalho"
        icon={<Sparkles className="h-4 w-4 text-amber-400" />}
        maxWidthClass="max-w-3xl"
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-zinc-400">
              {selectedIds.size} modelo(s) selecionado(s)
            </span>
            <div className="flex items-center gap-2">
              {consultResults.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(
                      selectedIds.size === consultResults.length
                        ? new Set()
                        : new Set(consultResults.map((m) => m.id))
                    )
                  }
                  className="cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 transition"
                >
                  {selectedIds.size === consultResults.length
                    ? 'Desmarcar Todos'
                    : 'Selecionar Todos'}
                </button>
              )}
              <button
                type="button"
                disabled={selectedIds.size === 0 || importing}
                onClick={() => void handleImportSelected()}
                className="cursor-pointer disabled:cursor-not-allowed rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400 transition disabled:opacity-50"
              >
                {importing ? 'Importando...' : 'Importar Selecionados'}
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-5">
          {/* 2 Modos */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={consulting}
              onClick={() => void runSmartConsult('existing')}
              className={cn(
                'cursor-pointer disabled:cursor-not-allowed rounded-xl border p-4 text-left transition',
                consultMode === 'existing' && consultResults.length > 0
                  ? 'border-amber-500/60 bg-amber-500/10'
                  : 'border-zinc-800 bg-zinc-900/60 hover:border-amber-500/40'
              )}
            >
              <div className="text-xs font-bold text-amber-300">
                Atualizar Existentes
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">
                Busca preços atualizados e novidades apenas para os {models.length} modelos cadastrados.
              </p>
            </button>

            <button
              type="button"
              disabled={consulting}
              onClick={() => void runSmartConsult('discover')}
              className={cn(
                'cursor-pointer disabled:cursor-not-allowed rounded-xl border p-4 text-left transition',
                consultMode === 'discover' && consultResults.length > 0
                  ? 'border-amber-500/60 bg-amber-500/10'
                  : 'border-zinc-800 bg-zinc-900/60 hover:border-amber-500/40'
              )}
            >
              <div className="text-xs font-bold text-amber-300">
                Procurar Atualizações
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">
                Busca geral de mercado organizada por tópico (vídeo, imagem, documentos, conversas) para importar.
              </p>
            </button>
          </div>

          {consulting ? (
            <div className="py-12 text-center text-xs text-zinc-400 flex flex-col items-center gap-3">
              <RefreshCw className="h-6 w-6 animate-spin text-amber-400" />
              Consultando mercado e documentação oficial via Gemini + Google Search...
            </div>
          ) : consultError ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Não foi possível concluir a Consulta Inteligente
              </div>
              <p className="text-xs text-rose-200/90 leading-relaxed break-words">
                {consultError}
              </p>
            </div>
          ) : consultResults.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 py-10 text-center text-xs text-zinc-500">
              Selecione um dos modos acima para iniciar a consulta.
            </div>
          ) : (
            <div className="space-y-5">
              {consultNote && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5 text-[11px] text-zinc-400">
                  {consultNote}
                </div>
              )}

              {groupedConsultResults.map(({ topic, providers }) => {
                const TopicIcon = TOPIC_META[topic].icon;
                return (
                  <div key={topic} className="space-y-3">
                    <div className="flex items-center gap-2 border-b border-zinc-800 pb-1.5">
                      <TopicIcon className="h-4 w-4 text-amber-400" />
                      <h3 className="text-xs font-bold text-white">
                        {TOPIC_META[topic].label}
                      </h3>
                    </div>

                    <div className="space-y-3">
                      {providers.map(({ provider, items }) => (
                        <div key={provider} className="space-y-2">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                            {provider}
                          </div>
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {items.map((m) => {
                              const selected = selectedIds.has(m.id);
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => toggleSelectId(m.id)}
                                  className={cn(
                                    'cursor-pointer flex items-start justify-between gap-3 rounded-xl border p-3 text-left transition',
                                    selected
                                      ? 'border-amber-500 bg-amber-500/10'
                                      : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                                  )}
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-white">
                                      {m.displayName}
                                    </div>
                                    <div className="text-[10px] font-mono text-zinc-500 truncate">
                                      {m.model}
                                    </div>
                                    <div className="mt-1.5 text-[11px] font-mono text-zinc-300">
                                      In: US$ {m.pricing.inputPer1MUsd.toFixed(2)} · Out: US${' '}
                                      {m.pricing.outputPer1MUsd.toFixed(2)}
                                      {m.pricing.imagePerUnitUsd !== undefined &&
                                        ` · Img: US$ ${m.pricing.imagePerUnitUsd.toFixed(3)}`}
                                      {m.pricing.videoPerSecondUsd !== undefined &&
                                        ` · Vid: US$ ${m.pricing.videoPerSecondUsd.toFixed(3)}/s`}
                                    </div>
                                  </div>

                                  <div
                                    className={cn(
                                      'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border',
                                      selected
                                        ? 'border-amber-500 bg-amber-500 text-zinc-950'
                                        : 'border-zinc-700 bg-zinc-950'
                                    )}
                                  >
                                    {selected && <Check className="h-3.5 w-3.5" />}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </SideDrawer>

      {/* SideDrawer Imersivo: Cadastro / Edição Manual de Modelo */}
      <SideDrawer
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingOriginalId ? 'Editar Modelo de IA' : 'Cadastrar Modelo de IA'}
        subtitle="Configure manualmente a empresa, tópico de trabalho e preços em USD no Firestore"
        icon={<Cpu className="h-4 w-4 text-amber-400" />}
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
              className="cursor-pointer disabled:cursor-not-allowed rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400 transition disabled:opacity-50"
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
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-amber-500/60 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block font-semibold text-zinc-300">
              Tópico de Trabalho
            </label>
            <SelectDropdown
              value={formTopic}
              onChange={(v) => setFormTopic(v as AiWorkTopic)}
              options={TOPIC_ORDER.map((t) => ({
                value: t,
                label: TOPIC_META[t].label,
              }))}
            />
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
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-amber-500/60 focus:outline-none"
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
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-amber-500/60 focus:outline-none"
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
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-amber-500/60 focus:outline-none"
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
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-amber-500/60 focus:outline-none"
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
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-amber-500/60 focus:outline-none"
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
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-zinc-200 focus:border-amber-500/60 focus:outline-none"
              />
            </div>
          </div>
        </form>
      </SideDrawer>
    </AdminShell>
  );
}
