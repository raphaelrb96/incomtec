'use client';

import React, { useEffect, useState } from 'react';
import { AdminShell } from '@/components/AdminShell';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { toast } from 'sonner';
import {
  Plug,
  Cpu,
  Globe,
  Sparkles,
  Database,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export interface IntegrationsSettings {
  mercadolivre: { enabled: boolean };
  brasilapi: { enabled: boolean };
  mouser: { enabled: boolean; apiKey: string };
  digikey: { enabled: boolean; clientId: string; clientSecret: string };
  gemini: { enabled: boolean; apiKey: string };
  erp: { enabled: boolean; webhookUrl: string; apiToken: string };
}

const DEFAULT_SETTINGS: IntegrationsSettings = {
  mercadolivre: { enabled: true },
  brasilapi: { enabled: true },
  mouser: { enabled: false, apiKey: '' },
  digikey: { enabled: false, clientId: '', clientSecret: '' },
  gemini: { enabled: false, apiKey: '' },
  erp: { enabled: false, webhookUrl: '', apiToken: '' },
};

export default function IntegracoesPage() {
  const [settings, setSettings] = useState<IntegrationsSettings>(DEFAULT_SETTINGS);
  const [savingModule, setSavingModule] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getDoc(doc(db, 'settings', 'integrations'))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const data = snap.data() as Partial<IntegrationsSettings>;
        setSettings({
          mercadolivre: { enabled: data.mercadolivre?.enabled ?? true },
          brasilapi: { enabled: data.brasilapi?.enabled ?? true },
          mouser: {
            enabled: data.mouser?.enabled ?? false,
            apiKey: data.mouser?.apiKey || '',
          },
          digikey: {
            enabled: data.digikey?.enabled ?? false,
            clientId: data.digikey?.clientId || '',
            clientSecret: data.digikey?.clientSecret || '',
          },
          gemini: {
            enabled: data.gemini?.enabled ?? false,
            apiKey: data.gemini?.apiKey || '',
          },
          erp: {
            enabled: data.erp?.enabled ?? false,
            webhookUrl: data.erp?.webhookUrl || '',
            apiToken: data.erp?.apiToken || '',
          },
        });
      })
      .catch(() => {
        // Ignore if doc does not exist yet
      });
    return () => {
      active = false;
    };
  }, []);

  const saveModule = async (moduleKey: keyof IntegrationsSettings, label: string) => {
    setSavingModule(moduleKey);
    try {
      await setDoc(
        doc(db, 'settings', 'integrations'),
        {
          [moduleKey]: settings[moduleKey],
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      toast.success(`Módulo ${label} salvo com sucesso!`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao salvar no Firestore.';
      toast.error(`Falha ao salvar ${label}`, { description: message });
    } finally {
      setSavingModule(null);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Plug className="w-5 h-5 text-blue-500" />
            Central de Integrações & APIs
          </h1>
          <p className="text-sm text-slate-400">
            Gerencie de forma modular as chaves de API, provedores de catálogo, Inteligência Artificial e ERP.
          </p>
        </div>

        {/* Módulo 1: Catálogo & Distribuidores */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Catálogo & Distribuidores
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Mercado Livre */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Globe className="w-5 h-5 text-amber-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">Mercado Livre</h3>
                    <p className="text-xs text-slate-400">Busca pública de produtos e preços (MLB)</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Livre / Sem chave
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.mercadolivre.enabled}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        mercadolivre: { enabled: e.target.checked },
                      }))
                    }
                    className="rounded border-slate-700 bg-slate-950"
                  />
                  Habilitado na importação
                </label>
                <button
                  type="button"
                  disabled={savingModule === 'mercadolivre'}
                  onClick={() => saveModule('mercadolivre', 'Mercado Livre')}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingModule === 'mercadolivre' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Salvar
                </button>
              </div>
            </div>

            {/* BrasilAPI NCM */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Database className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">BrasilAPI (NCM)</h3>
                    <p className="text-xs text-slate-400">Consulta de NCM fiscal por palavra-chave</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Livre / Sem chave
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.brasilapi.enabled}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        brasilapi: { enabled: e.target.checked },
                      }))
                    }
                    className="rounded border-slate-700 bg-slate-950"
                  />
                  Habilitado na importação
                </label>
                <button
                  type="button"
                  disabled={savingModule === 'brasilapi'}
                  onClick={() => saveModule('brasilapi', 'BrasilAPI')}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingModule === 'brasilapi' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Salvar
                </button>
              </div>
            </div>

            {/* Mouser Electronics */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Cpu className="w-5 h-5 text-blue-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">Mouser Electronics</h3>
                    <p className="text-xs text-slate-400">Part Numbers, datasheets e estoque B2B</p>
                  </div>
                </div>
                {settings.mouser.apiKey ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Configurada
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Chave Pendente
                  </span>
                )}
              </div>
              <input
                type="password"
                value={settings.mouser.apiKey}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    mouser: { ...s.mouser, apiKey: e.target.value, enabled: Boolean(e.target.value) },
                  }))
                }
                placeholder="Mouser API Key"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.mouser.enabled}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        mouser: { ...s.mouser, enabled: e.target.checked },
                      }))
                    }
                    className="rounded border-slate-700 bg-slate-950"
                  />
                  Ativo
                </label>
                <button
                  type="button"
                  disabled={savingModule === 'mouser'}
                  onClick={() => saveModule('mouser', 'Mouser')}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingModule === 'mouser' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Salvar
                </button>
              </div>
            </div>

            {/* DigiKey */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Cpu className="w-5 h-5 text-rose-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">DigiKey</h3>
                    <p className="text-xs text-slate-400">Catálogo paramétrico global (OAuth2)</p>
                  </div>
                </div>
                {settings.digikey.clientId && settings.digikey.clientSecret ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Configurada
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Chave Pendente
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={settings.digikey.clientId}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      digikey: { ...s.digikey, clientId: e.target.value },
                    }))
                  }
                  placeholder="Client ID"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
                <input
                  type="password"
                  value={settings.digikey.clientSecret}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      digikey: { ...s.digikey, clientSecret: e.target.value },
                    }))
                  }
                  placeholder="Client Secret"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.digikey.enabled}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        digikey: { ...s.digikey, enabled: e.target.checked },
                      }))
                    }
                    className="rounded border-slate-700 bg-slate-950"
                  />
                  Ativo
                </label>
                <button
                  type="button"
                  disabled={savingModule === 'digikey'}
                  onClick={() => saveModule('digikey', 'DigiKey')}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingModule === 'digikey' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Salvar
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Módulo 2: Inteligência Artificial & ERP */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Inteligência Artificial & ERP
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Gemini AI */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-5 h-5 text-purple-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">Google Gemini AI</h3>
                    <p className="text-xs text-slate-400">Normalização de atributos e descrições B2B</p>
                  </div>
                </div>
              </div>
              <input
                type="password"
                value={settings.gemini.apiKey}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    gemini: { ...s.gemini, apiKey: e.target.value, enabled: Boolean(e.target.value) },
                  }))
                }
                placeholder="Gemini API Key"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.gemini.enabled}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        gemini: { ...s.gemini, enabled: e.target.checked },
                      }))
                    }
                    className="rounded border-slate-700 bg-slate-950"
                  />
                  Ativo
                </label>
                <button
                  type="button"
                  disabled={savingModule === 'gemini'}
                  onClick={() => saveModule('gemini', 'Gemini AI')}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingModule === 'gemini' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Salvar
                </button>
              </div>
            </div>

            {/* ERP Webhook */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Database className="w-5 h-5 text-cyan-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">ERP / Sincronização</h3>
                    <p className="text-xs text-slate-400">Endpoint para estoque, preços e pedidos</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="url"
                  value={settings.erp.webhookUrl}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      erp: { ...s.erp, webhookUrl: e.target.value },
                    }))
                  }
                  placeholder="URL da API / Webhook"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
                <input
                  type="password"
                  value={settings.erp.apiToken}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      erp: { ...s.erp, apiToken: e.target.value },
                    }))
                  }
                  placeholder="Token de Autenticação"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.erp.enabled}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        erp: { ...s.erp, enabled: e.target.checked },
                      }))
                    }
                    className="rounded border-slate-700 bg-slate-950"
                  />
                  Ativo
                </label>
                <button
                  type="button"
                  disabled={savingModule === 'erp'}
                  onClick={() => saveModule('erp', 'ERP')}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingModule === 'erp' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Salvar
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
