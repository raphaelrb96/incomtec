'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ExternalLink,
  Gauge,
  ShieldAlert,
  DollarSign,
  KeyRound,
  Save,
  Loader2,
  RotateCcw,
  CheckCircle2,
  BookOpen,
  Cpu,
  Sparkles,
  AlertTriangle,
  Search,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { queryDocs } from '@/lib/firestore/db';
import { getProviderMeta } from '@/lib/integrations/catalog';
import type { AiModelPricing } from '@/types/ai';
import type { DiscoveredProviderModel } from '@/app/api/ia/discover-provider-models/route';
import { cn } from '@/lib/utils';

const AI_WORK_AREAS = [
  { key: 'conversations', label: 'Conversas & Texto', placeholder: 'Ex: gemini-3.8-flash / gpt-4o' },
  { key: 'documents', label: 'Documentos & Análise', placeholder: 'Ex: gemini-3.5-flash-lite / gpt-4o-mini' },
  { key: 'products', label: 'Catálogo & Produtos', placeholder: 'Ex: gemini-3.5-flash-lite / gpt-4o' },
  { key: 'image', label: 'Geração de Imagens', placeholder: 'Ex: gemini-nano-banana-2.1 / gpt-image-1' },
  { key: 'video', label: 'Geração de Vídeos', placeholder: 'Ex: gemini-omni-1.2-flash / sora-2' },
  { key: 'audio', label: 'Áudio & Voz', placeholder: 'Ex: gemini-3.8-flash-lite-tts' },
] as const;

interface UsageRecord {
  used: number;
  limit: number;
  dateKey: string;
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

export default function IntegrationProviderDetailPage() {
  const params = useParams<{ provider: string }>();
  const providerId = String(params?.provider || '');
  const meta = useMemo(() => getProviderMeta(providerId), [providerId]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedConfigured, setSavedConfigured] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [defaultModels, setDefaultModels] = useState<Record<string, string>>({});
  const [catalogModels, setCatalogModels] = useState<AiModelPricing[]>([]);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [discoveredModels, setDiscoveredModels] = useState<DiscoveredProviderModel[]>([]);
  const [discoverSearch, setDiscoverSearch] = useState('');
  const [usage, setUsage] = useState<UsageRecord>({
    used: 0,
    limit: meta?.quota?.defaultLimit ?? 100,
    dateKey: getTodayKey(),
  });

  useEffect(() => {
    if (!meta) {
      setLoading(false);
      return;
    }

    let active = true;
    Promise.all([
      getDoc(doc(db, 'settings', 'integrations')),
      getDoc(doc(db, 'settings', 'integrations_usage')),
      meta.category === 'ai'
        ? queryDocs<AiModelPricing>(COLLECTIONS.AI_PRICING_CATALOG).catch(() => [])
        : Promise.resolve([]),
    ])
      .then(([intSnap, usageSnap, aiCatalog]) => {
        if (!active) return;
        setCatalogModels(
          (aiCatalog || []).filter(
            (m) => m.provider?.toLowerCase() === meta.id.toLowerCase()
          )
        );
        if (intSnap.exists()) {
          const all = intSnap.data() as Record<string, Record<string, Record<string, unknown>>>;
          const provData = all?.[meta.category]?.[meta.id] || {};
          setEnabled(Boolean(provData.enabled));
          const initialFields: Record<string, string> = {};
          meta.fields.forEach((f) => {
            initialFields[f.key] = typeof provData[f.key] === 'string' ? String(provData[f.key]) : '';
          });
          setFieldValues(initialFields);
          const savedDefaults = provData.defaultModels as Record<string, unknown> | undefined;
          if (savedDefaults && typeof savedDefaults === 'object') {
            const parsedDefaults: Record<string, string> = {};
            for (const [k, v] of Object.entries(savedDefaults)) {
              if (typeof v === 'string') parsedDefaults[k] = v;
            }
            setDefaultModels(parsedDefaults);
          } else {
            setDefaultModels({});
          }
          const hasKeys = meta.fields.some((f) => (initialFields[f.key] || '').trim().length > 0);
          setSavedConfigured(hasKeys);
        }

        if (meta.quota && usageSnap.exists()) {
          const uAll = usageSnap.data() as Record<string, Partial<UsageRecord>>;
          const uProv = uAll?.[meta.id];
          const today = getTodayKey();
          const isSameDay = uProv?.dateKey === today;
          setUsage({
            used: isSameDay ? Number(uProv?.used ?? 0) : 0,
            limit: Number(uProv?.limit ?? meta.quota.defaultLimit),
            dateKey: today,
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [meta]);

  if (!meta) {
    return (
      <AdminShell title="Integração não encontrada" subtitle="Provedor inválido">
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm text-zinc-300">Integração &ldquo;{providerId}&rdquo; não encontrada.</p>
          <Link
            href="/integracoes"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 text-zinc-950 text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Voltar para Integrações
          </Link>
        </div>
      </AdminShell>
    );
  }

  const handleDiscoverModels = async () => {
    setDiscoverOpen(true);
    setDiscovering(true);
    setDiscoverError(null);
    setDiscoveredModels([]);
    try {
      const res = await fetch('/api/ia/discover-provider-models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: meta.id,
          apiKey: fieldValues.apiKey || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao consultar API.');
      setDiscoveredModels(data.models || []);
    } catch (err) {
      setDiscoverError(err instanceof Error ? err.message : 'Erro ao consultar modelos na API.');
    } finally {
      setDiscovering(false);
    }
  };

  const filteredDiscovered = discoveredModels.filter((m) => {
    const q = discoverSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.id.toLowerCase().includes(q) ||
      m.displayName.toLowerCase().includes(q) ||
      (m.description || '').toLowerCase().includes(q)
    );
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(
        doc(db, 'settings', 'integrations'),
        {
          [meta.category]: {
            [meta.id]: {
              enabled,
              ...fieldValues,
              ...(meta.category === 'ai' ? { defaultModels } : {}),
            },
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      if (meta.quota) {
        await setDoc(
          doc(db, 'settings', 'integrations_usage'),
          {
            [meta.id]: {
              used: usage.used,
              limit: usage.limit,
              dateKey: usage.dateKey,
              updatedAt: serverTimestamp(),
            },
          },
          { merge: true }
        );
      }

      const hasKeys = meta.fields.some((f) => (fieldValues[f.key] || '').trim().length > 0);
      setSavedConfigured(hasKeys);
      toast.success(`Configurações de ${meta.name} salvas!`);
    } catch (err) {
      toast.error('Falha ao salvar configurações', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetCounter = async () => {
    const today = getTodayKey();
    setUsage((u) => ({ ...u, used: 0, dateKey: today }));
    await setDoc(
      doc(db, 'settings', 'integrations_usage'),
      {
        [meta.id]: { used: 0, limit: usage.limit, dateKey: today, updatedAt: serverTimestamp() },
      },
      { merge: true }
    );
    toast.success('Contador de consumo zerado!');
  };

  const usagePct = usage.limit > 0 ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;
  const remaining = Math.max(0, usage.limit - usage.used);

  return (
    <AdminShell
      title={meta.name}
      subtitle={meta.shortDescription}
      actions={
        <Link
          href="/integracoes"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-xs font-semibold text-zinc-200"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Voltar</span>
        </Link>
      }
    >
      {loading ? (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-12 flex items-center justify-center gap-2 text-xs text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
          <span>Carregando detalhes da integração...</span>
        </div>
      ) : (
        <div className="max-w-[1400px] mx-auto space-y-5">
          {/* Bloco 1: Monitoramento de Limite / Cota (exibido após configurar as chaves) */}
          {savedConfigured && meta.quota && (
            <section className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
                    <Gauge className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Monitoramento de Cota e Limites ({meta.quota.unitLabel})
                    </h2>
                    <p className="text-[11px] text-zinc-400">
                      Acompanhamento de consumo diário registrado em <code className="text-zinc-300">{usage.dateKey}</code>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleResetCounter}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-[11px] font-semibold text-zinc-300 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Zerar Contador</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3">
                  <p className="text-[10px] uppercase font-bold text-zinc-400">Consumido Hoje</p>
                  <p className="text-lg font-black font-mono text-white mt-0.5">
                    {usage.used.toLocaleString('pt-BR')}
                  </p>
                </div>
                <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3">
                  <p className="text-[10px] uppercase font-bold text-zinc-400">Restante até o Limite</p>
                  <p className="text-lg font-black font-mono text-emerald-400 mt-0.5">
                    {remaining.toLocaleString('pt-BR')}
                  </p>
                </div>
                <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3">
                  <label className="block text-[10px] uppercase font-bold text-zinc-400">
                    Limite Configurado ({meta.quota.unitLabel})
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={usage.limit}
                    onChange={(e) =>
                      setUsage((u) => ({ ...u, limit: Math.max(1, Number(e.target.value || 1)) }))
                    }
                    className="mt-1 w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1 text-sm font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">
                    Consumo: <strong className="text-zinc-200 font-mono">{usagePct}%</strong>
                  </span>
                  <span className="font-mono text-zinc-300">
                    {usage.used} / {usage.limit}
                  </span>
                </div>
                <div className="h-3 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      usagePct >= 90
                        ? 'bg-rose-500'
                        : usagePct >= 70
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    )}
                    style={{ width: `${usagePct}%` }}
                  />
                </div>
              </div>
            </section>
          )}

          {/* Bloco 2: Grid com Regras/Limitações/Valores + Formulário de Credenciais */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  Sobre & Modelo de Custos
                </h3>
                <p className="text-xs text-zinc-300 leading-relaxed">{meta.fullDescription}</p>
                <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3 text-xs text-emerald-300 font-semibold">
                  {meta.pricingSummary}
                </div>
              </div>

              <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                  <BookOpen className="w-4 h-4" />
                  Como Integrar
                </h3>
                <ol className="space-y-2 text-xs text-zinc-300 list-decimal list-inside">
                  <li>Acesse o portal de desenvolvedores da {meta.name} pela documentação oficial abaixo.</li>
                  <li>
                    Gere as credenciais solicitadas ({meta.fields.map((f) => f.label).join(', ')}).
                  </li>
                  <li>Cole as chaves no formulário ao lado, ative o switch e clique em <strong>Salvar Configurações</strong>.</li>
                </ol>
                <div className="pt-2">
                  <a
                    href={meta.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-amber-500/40 text-xs font-bold text-amber-300 transition"
                  >
                    <span>Acessar Documentação Oficial</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {savedConfigured ? (
                <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-5 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4" />
                    Regras & Limitações da API
                  </h3>
                  <ul className="space-y-2 text-xs text-zinc-300">
                    {meta.rateLimits.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                    {meta.rules.map((item, idx) => (
                      <li key={`r-${idx}`} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-2xl p-5 text-xs text-zinc-400 space-y-1">
                  <p className="font-bold text-zinc-200">Configure as credenciais ao lado</p>
                  <p>
                    Após salvar as chaves de API, o monitoramento de cotas, limites diários e regras da documentação serão exibidos aqui.
                  </p>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSave}
              className="lg:col-span-6 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  Credenciais & Ativação
                </h3>
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      'text-[11px] font-bold uppercase tracking-wider',
                      enabled ? 'text-amber-300' : 'text-zinc-500'
                    )}
                  >
                    {enabled ? 'Ativa' : 'Inativa'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => setEnabled((v) => !v)}
                    className={cn(
                      'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 focus:outline-none',
                      enabled
                        ? 'bg-amber-500 border-amber-400 shadow-sm shadow-amber-500/30'
                        : 'bg-zinc-900 border-zinc-700'
                    )}
                  >
                    <span
                      className={cn(
                        'pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full shadow-md transition-transform duration-200 mt-0.5',
                        enabled
                          ? 'translate-x-5.5 bg-zinc-950'
                          : 'translate-x-0.5 bg-zinc-400'
                      )}
                    />
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {meta.fields.map((field) => (
                  <div key={field.key} className="space-y-1.5">
                    <label className="block text-xs font-semibold text-zinc-300">
                      {field.label}
                    </label>
                    <input
                      type={field.type}
                      value={fieldValues[field.key] || ''}
                      onChange={(e) =>
                        setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                ))}
              </div>

              {meta.category === 'ai' && (
                <div className="pt-4 border-t border-zinc-800 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                        <Cpu className="w-3.5 h-3.5" />
                        Modelos Padrão por Área de Trabalho
                      </h4>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Defina qual modelo da {meta.name} será utilizado por padrão em cada área da plataforma.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDiscoverModels()}
                      disabled={discovering}
                      className="cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25 transition disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Consulta Inteligente
                    </button>
                  </div>

                  <datalist id={`ai-models-${meta.id}`}>
                    {catalogModels.map((m) => (
                      <option key={m.id} value={m.model}>
                        {m.displayName}
                      </option>
                    ))}
                  </datalist>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {AI_WORK_AREAS.map((area) => (
                      <div key={area.key} className="space-y-1">
                        <label className="block text-[11px] font-semibold text-zinc-300">
                          {area.label}
                        </label>
                        <input
                          type="text"
                          list={`ai-models-${meta.id}`}
                          value={defaultModels[area.key] || ''}
                          onChange={(e) =>
                            setDefaultModels((prev) => ({
                              ...prev,
                              [area.key]: e.target.value,
                            }))
                          }
                          placeholder={area.placeholder}
                          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-zinc-800 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-extrabold flex items-center gap-2 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Salvar Configurações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SideDrawer: Consulta Inteligente de Motores e Modelos na API Oficial */}
      <SideDrawer
        open={discoverOpen}
        onClose={() => setDiscoverOpen(false)}
        title={`Consulta Inteligente — ${meta.name}`}
        subtitle={`Motores e modelos disponíveis diretamente na API oficial de ${meta.name}`}
        icon={<Sparkles className="h-4 w-4 text-amber-400" />}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          {discovering ? (
            <div className="py-12 text-center text-xs text-zinc-400 flex flex-col items-center gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
              Consultando motores e modelos diretamente na API de {meta.name}...
            </div>
          ) : discoverError ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Não foi possível consultar os modelos na API
              </div>
              <p className="text-xs text-rose-200/90 leading-relaxed break-words">
                {discoverError}
              </p>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={discoverSearch}
                  onChange={(e) => setDiscoverSearch(e.target.value)}
                  placeholder="Filtrar por nome ou ID do modelo..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 pl-8 pr-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="text-[11px] text-zinc-400">
                {filteredDiscovered.length} modelo(s) encontrado(s). Clique em uma área para definir como padrão:
              </div>

              <div className="space-y-3">
                {filteredDiscovered.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-white">{m.displayName}</div>
                        <code className="text-[11px] text-amber-400">{m.id}</code>
                      </div>
                      {m.inputLimit && (
                        <span className="rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 text-[10px] font-mono text-zinc-300">
                          Ctx: {m.inputLimit.toLocaleString('pt-BR')}
                        </span>
                      )}
                    </div>

                    {m.description && (
                      <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-2">
                        {m.description}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {AI_WORK_AREAS.map((area) => {
                        const isActive = defaultModels[area.key] === m.id;
                        return (
                          <button
                            key={area.key}
                            type="button"
                            onClick={() => {
                              setDefaultModels((prev) => ({
                                ...prev,
                                [area.key]: m.id,
                              }));
                              toast.success(`${m.id} definido para ${area.label}`);
                            }}
                            className={cn(
                              'cursor-pointer rounded-lg px-2 py-1 text-[10px] font-semibold transition',
                              isActive
                                ? 'bg-amber-500 text-zinc-950 font-bold'
                                : 'border border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-amber-500/40 hover:text-amber-300'
                            )}
                          >
                            {area.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </SideDrawer>
    </AdminShell>
  );
}
