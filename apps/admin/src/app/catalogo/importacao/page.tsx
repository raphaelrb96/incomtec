'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/AdminShell';
import {
  Search,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  AlertCircle,
  CheckCircle2,
  PackagePlus,
  Settings,
  Save,
  KeyRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { collection, addDoc, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { ImportProductCandidate, ImportSource } from '@/app/api/catalogo/import-search/route';

const SOURCE_OPTIONS: Array<{ id: ImportSource; label: string }> = [
  { id: 'all', label: 'Todas as Fontes' },
  { id: 'mercadolivre', label: 'Mercado Livre' },
  { id: 'mouser', label: 'Mouser Electronics' },
  { id: 'digikey', label: 'DigiKey' },
  { id: 'brasilapi', label: 'BrasilAPI (NCM)' },
];

interface IntegrationConfig {
  mouserApiKey: string;
  digikeyClientId: string;
  digikeyClientSecret: string;
}

export default function CatalogoImportacaoPage() {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<ImportSource>('mercadolivre');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ImportProductCandidate[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [importedIds, setImportedIds] = useState<Record<string, boolean>>({});
  const [importingId, setImportingId] = useState<string | null>(null);

  const [showConfig, setShowConfig] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [config, setConfig] = useState<IntegrationConfig>({
    mouserApiKey: '',
    digikeyClientId: '',
    digikeyClientSecret: '',
  });

  useEffect(() => {
    let active = true;
    getDoc(doc(db, 'settings', 'integrations'))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const data = snap.data() as {
          mouser?: { apiKey?: string };
          digikey?: { clientId?: string; clientSecret?: string };
        };
        setConfig({
          mouserApiKey: data.mouser?.apiKey || '',
          digikeyClientId: data.digikey?.clientId || '',
          digikeyClientSecret: data.digikey?.clientSecret || '',
        });
      })
      .catch(() => {
        // Ignore if settings doc does not exist yet
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await setDoc(
        doc(db, 'settings', 'catalog_integrations'),
        {
          ...config,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      toast.success('Chaves de API salvas no Firestore!');
      setShowConfig(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao salvar configurações.';
      toast.error('Falha ao salvar chaves', { description: message });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      toast.error('Digite um termo, SKU ou Part Number para buscar.');
      return;
    }

    setLoading(true);
    setWarnings([]);
    try {
      const res = await fetch('/api/catalogo/import-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: query.trim(),
          source,
          credentials: config,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao buscar produtos.');
      }
      setResults(data.results || []);
      setWarnings(data.warnings || []);
      if ((data.results || []).length === 0 && (data.warnings || []).length === 0) {
        toast.info('Nenhum produto encontrado para essa busca.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha na busca.';
      toast.error('Erro na busca externa', { description: message });
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async (item: ImportProductCandidate) => {
    setImportingId(item.id);
    try {
      await addDoc(collection(db, 'products'), {
        name: item.title,
        sku: `${item.source.toUpperCase()}-${item.partNumber}`.slice(0, 40),
        partNumber: item.partNumber,
        manufacturer: item.manufacturer,
        price: item.price ?? 0,
        currency: item.currency,
        stock: item.stock ?? 0,
        status: 'draft',
        imageUrl: item.imageUrl || null,
        datasheetUrl: item.datasheetUrl || null,
        externalUrl: item.productUrl || null,
        importSource: item.source,
        specs: item.specs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setImportedIds((prev) => ({ ...prev, [item.id]: true }));
      toast.success('Produto importado como rascunho!', {
        description: `${item.title} (${item.partNumber})`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao salvar no Firestore.';
      toast.error('Falha ao importar produto', { description: message });
    } finally {
      setImportingId(null);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <PackagePlus className="w-5 h-5 text-blue-500" />
              Importação de Produtos via APIs
            </h1>
            <p className="text-sm text-slate-400">
              Busque componentes e produtos em catálogos externos (Mercado Livre, Mouser, DigiKey, BrasilAPI) e importe como rascunho.
            </p>
          </div>

          <Link
            href="/integracoes"
            className="px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-2 self-start"
          >
            <Settings className="w-4 h-4 text-blue-400" />
            Gerenciar Integrações & APIs
          </Link>
        </div>

        {showConfig && (
          <form
            onSubmit={handleSaveConfig}
            className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <KeyRound className="w-4 h-4 text-amber-400" />
              Credenciais das APIs (salvas em <code className="text-xs text-slate-400">settings/catalog_integrations</code>)
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Mouser API Key</label>
                <input
                  type="password"
                  value={config.mouserApiKey}
                  onChange={(e) => setConfig((c) => ({ ...c, mouserApiKey: e.target.value }))}
                  placeholder="Cole sua Mouser API Key"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">DigiKey Client ID</label>
                <input
                  type="text"
                  value={config.digikeyClientId}
                  onChange={(e) => setConfig((c) => ({ ...c, digikeyClientId: e.target.value }))}
                  placeholder="Client ID da DigiKey"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">DigiKey Client Secret</label>
                <input
                  type="password"
                  value={config.digikeyClientSecret}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, digikeyClientSecret: e.target.value }))
                  }
                  placeholder="Client Secret da DigiKey"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <span className="text-xs text-slate-400">
                Mercado Livre e BrasilAPI (NCM) funcionam sem chave.
              </span>
              <button
                type="submit"
                disabled={savingConfig}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Salvar Configurações
              </button>
            </div>
          </form>
        )}

        <form
          onSubmit={handleSearch}
          className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ex: sensor indutivo 24v, STM32F103, inversor de frequência..."
                className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Buscar Produtos
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-400 mr-1">Fonte:</span>
            {SOURCE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSource(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  source === opt.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </form>

        {warnings.length > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 space-y-1">
            {warnings.map((w, idx) => (
              <p key={idx} className="text-xs text-amber-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {w}
              </p>
            ))}
          </div>
        )}

        {results.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {results.map((item) => {
              const isImported = Boolean(importedIds[item.id]);
              const isImporting = importingId === item.id;

              return (
                <div
                  key={item.id}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-16 h-16 rounded-lg object-contain bg-white p-1 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-600 text-xs shrink-0">
                          Sem foto
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-800 text-slate-300 mb-1">
                          {item.source}
                        </span>
                        <h3 className="text-sm font-semibold text-slate-100 line-clamp-2">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-400 font-mono mt-0.5 truncate">
                          MPN: {item.partNumber} · {item.manufacturer}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs border-t border-slate-800 pt-2">
                      <span className="text-slate-400">
                        Preço:{' '}
                        <strong className="text-emerald-400 font-mono">
                          {item.price !== null ? `${item.currency} ${item.price.toFixed(2)}` : 'Sob consulta'}
                        </strong>
                      </span>
                      <span className="text-slate-400">
                        Estoque:{' '}
                        <strong className="text-slate-200 font-mono">
                          {item.stock !== null ? item.stock : '—'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      disabled={isImported || isImporting}
                      onClick={() => handleImport(item)}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        isImported
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50'
                      }`}
                    >
                      {isImporting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isImported ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      {isImported ? 'Importado' : 'Importar Rascunho'}
                    </button>

                    {item.datasheetUrl && (
                      <a
                        href={item.datasheetUrl}
                        target="_blank"
                        rel="noreferrer"
                        title="Datasheet PDF"
                        className="p-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300"
                      >
                        <FileText className="w-4 h-4" />
                      </a>
                    )}
                    {item.productUrl && (
                      <a
                        href={item.productUrl}
                        target="_blank"
                        rel="noreferrer"
                        title="Ver na fonte"
                        className="p-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
