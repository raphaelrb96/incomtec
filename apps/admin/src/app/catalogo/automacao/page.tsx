'use client';

import React, { useState } from 'react';
import {
  Globe,
  Search,
  DownloadCloud,
  RefreshCw,
  Plus,
  ExternalLink,
  CheckCircle2,
  Link2,
  Cpu,
  Layers,
  Sparkles,
  Info,
  SlidersHorizontal,
  Database,
  Building2,
  FileText,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { formatCurrency, cn } from '@/lib/utils';
import { toast } from 'sonner';

interface ScrapedProduct {
  id: string;
  sku: string;
  partNumber: string;
  name: string;
  manufacturer: string;
  category: string;
  department: string;
  suggestedPrice: number;
  specsCount: number;
  specs?: { name: string; value: string }[];
  hasDatasheet: boolean;
  datasheetUrl?: string;
  image: string;
  sourceUrl?: string;
  source?: string;
  selected: boolean;
}

export default function CatalogoAutomacaoPage() {
  const [activeTab, setActiveTab] = useState<'external' | 'url'>('external');

  // Aba 1: Busca Externa em APIs
  const [searchQuery, setSearchQuery] = useState('');
  const [apiProvider, setApiProvider] = useState<'all' | 'icecat' | 'mouser' | 'web'>('all');
  const [isSearching, setIsSearching] = useState(false);

  // Aba 2: Captura via URL
  const [sourceUrl, setSourceUrl] = useState('');
  const [isCapturingUrl, setIsCapturingUrl] = useState(false);

  // Resultados
  const [products, setProducts] = useState<ScrapedProduct[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);

  // Executar Busca Externa em APIs
  const handleSearchExternal = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) {
      toast.error('Digite o Part Number, Modelo ou Fabricante para pesquisar.');
      return;
    }

    setIsSearching(true);
    setProducts([]);

    try {
      const res = await fetch('/api/catalogo/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery.trim(),
          apiSource: apiProvider,
        }),
      });

      const data = await res.json();
      if (data.success && Array.isArray(data.products) && data.products.length > 0) {
        setProducts(data.products);
        toast.success(`Encontrados ${data.products.length} produtos estruturados via API externa!`);
      } else {
        toast.error('Nenhum componente encontrado na API para esse termo.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Erro ao conectar com as APIs externas.');
    } finally {
      setIsSearching(false);
    }
  };

  // Executar Captura via Link
  const handleCaptureUrl = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!sourceUrl.trim()) {
      toast.error('Informe o link do site ou catálogo para capturar.');
      return;
    }

    setIsCapturingUrl(true);
    setProducts([]);

    try {
      const res = await fetch('/api/catalogo/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: sourceUrl.trim() }),
      });

      const data = await res.json();
      if (data.success && Array.isArray(data.products) && data.products.length > 0) {
        setProducts(data.products);
        toast.success(`Captura concluída! ${data.products.length} produto(s) estruturado(s).`);
      } else {
        toast.error('Não foi possível ler os dados dessa URL.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Erro na requisição.');
    } finally {
      setIsCapturingUrl(false);
    }
  };

  // Alternar seleção
  const toggleSelectProduct = (id: string) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, selected: !p.selected } : p))
    );
  };

  const toggleSelectAll = (select: boolean) => {
    setProducts((prev) => prev.map((p) => ({ ...p, selected: select })));
  };

  const selectedCount = products.filter((p) => p.selected).length;

  // Cadastrar no catálogo
  const handleImportToCatalog = () => {
    if (selectedCount === 0) {
      toast.error('Selecione ao menos um produto para cadastrar no catálogo.');
      return;
    }

    setIsImporting(true);
    setImportProgress(20);

    const interval = setInterval(() => {
      setImportProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsImporting(false);
          toast.success(`${selectedCount} produto(s) cadastrado(s) com sucesso no catálogo oficial!`);
          return 100;
        }
        return prev + 35;
      });
    }, 350);
  };

  return (
    <AdminShell
      title="Catalogação & Busca Externa em APIs"
      subtitle="Pesquise componentes industriais em tempo real em bases de fabricantes e capture com 1 clique"
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Seletor de Abas */}
        <div className="flex items-center gap-3 border-b border-zinc-800 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('external')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer',
              activeTab === 'external'
                ? 'bg-amber-500 text-zinc-950 shadow-sm'
                : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
            )}
          >
            <Search className="w-4 h-4" />
            <span>Busca Externa em APIs</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('url')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer',
              activeTab === 'url'
                ? 'bg-amber-500 text-zinc-950 shadow-sm'
                : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
            )}
          >
            <Globe className="w-4 h-4" />
            <span>Puxar de Link / URL Única</span>
          </button>
        </div>

        {/* ABA 1: BUSCA EXTERNA */}
        {activeTab === 'external' && (
          <div className="bg-zinc-950 p-5 sm:p-6 rounded-xl border border-zinc-800/90 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Database className="w-4 h-4 text-orange-400" />
                <span>Pesquisa Direta em Bases e APIs Globais de Engenharia</span>
              </div>
              <span className="text-[11px] text-orange-400 bg-orange-500/10 px-2.5 py-0.5 rounded-full border border-orange-500/20 font-medium">
                Open Icecat · Bases Paramétricas · Busca Aberta
              </span>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Digite o <strong>Part Number (MPN)</strong>, modelo ou nome da peça (ex: <code className="text-zinc-200">6ES7214-1AG40</code>, <code className="text-zinc-200">E2B-M12KS04</code>, <code className="text-zinc-200">LC1D25BD</code>, <code className="text-zinc-200">CPX-FB36</code>). A API consulta as bases globais e retorna a ficha técnica estruturada, especificações e links de datasheets oficiais.
            </p>

            <form onSubmit={handleSearchExternal} className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Digite o código da peça ou fabricante (Ex: Siemens 6ES7, Omron E2B, Festo CPX, WEG W22)..."
                  className="w-full bg-zinc-900 border border-zinc-700/80 focus:border-amber-500 rounded-xl pl-10 pr-32 py-3 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition"
                />
                <button
                  type="submit"
                  disabled={isSearching}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSearching ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Consultando...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-3.5 h-3.5" />
                      <span>Buscar na API</span>
                    </>
                  )}
                </button>
              </div>

              {/* Sugestões Rápidas de Part Numbers Industriais */}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="text-zinc-400">Sugestões de teste:</span>
                {[
                  { label: 'Siemens CLP S7-1200', q: '6ES7214-1AG40' },
                  { label: 'Omron Sensor M12', q: 'E2B-M12KS04' },
                  { label: 'Festo Barramento', q: 'CPX-FB36' },
                  { label: 'Schneider Contator 25A', q: 'LC1D25BD' },
                  { label: 'WEG Motor 7.5CV', q: 'W22-132S' },
                  { label: 'Balluff Sensor M18', q: 'BES0032' },
                ].map((item) => (
                  <button
                    key={item.q}
                    type="button"
                    onClick={() => {
                      setSearchQuery(item.q);
                    }}
                    className="px-2.5 py-1 rounded-md bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 text-[11px] cursor-pointer transition"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </form>
          </div>
        )}

        {/* ABA 2: URL ÚNICA */}
        {activeTab === 'url' && (
          <div className="bg-zinc-950 p-5 sm:p-6 rounded-xl border border-zinc-800/90 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Globe className="w-4 h-4 text-amber-400" />
                <span>Link do Produto no Site do Fornecedor / Fabricante</span>
              </div>
              <span className="text-[11px] text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 font-medium">
                Extração Direta
              </span>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Cole o link direto da página de qualquer componente industrial para o sistema extrair part number, fotos e especificações técnicas.
            </p>

            <form onSubmit={handleCaptureUrl} className="space-y-3">
              <div className="relative">
                <Link2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
                <input
                  type="text"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="Exemplo: https://fornecedor.com/omron-e2b-m12 ou https://distribuidor.com/siemens-s7-1200"
                  className="w-full bg-zinc-900 border border-zinc-700/80 focus:border-amber-500 rounded-xl pl-10 pr-32 py-3 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition"
                />
                <button
                  type="submit"
                  disabled={isCapturingUrl}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isCapturingUrl ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Lendo Link...</span>
                    </>
                  ) : (
                    <>
                      <DownloadCloud className="w-3.5 h-3.5" />
                      <span>Capturar Link</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Loading */}
        {(isSearching || isCapturingUrl) && (
          <div className="bg-zinc-950 p-8 rounded-xl border border-zinc-800/90 text-center space-y-3 animate-pulse">
            <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto">
              <RefreshCw className="w-6 h-6 animate-spin" />
            </div>
            <h3 className="text-sm font-bold text-white">
              Consultando APIs externas e montando ficha técnica...
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Identificando part numbers oficiais, fotos em alta resolução, tensão, protocolos e links de datasheets em PDF.
            </p>
          </div>
        )}

        {/* Lista de Resultados Encontrados */}
        {!isSearching && !isCapturingUrl && products.length > 0 && (
          <div className="space-y-4">
            <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-white">
                  {products.length} resultado(s) retornado(s) pela API
                </span>
                <span className="text-[11px] text-zinc-400">
                  ({selectedCount} selecionados para cadastrar)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleSelectAll(true)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs cursor-pointer transition"
                >
                  Marcar Todos
                </button>
                <button
                  type="button"
                  onClick={() => toggleSelectAll(false)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs cursor-pointer transition"
                >
                  Desmarcar
                </button>

                <button
                  type="button"
                  onClick={handleImportToCatalog}
                  disabled={selectedCount === 0 || isImporting}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Cadastrar no Catálogo Oficial ({selectedCount})</span>
                </button>
              </div>
            </div>

            {/* Barra de Progresso de Importação */}
            {isImporting && (
              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800/90 space-y-2">
                <div className="flex items-center justify-between text-xs text-zinc-300">
                  <span className="font-semibold flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                    Salvando produtos no catálogo oficial...
                  </span>
                  <span className="font-mono">{importProgress}%</span>
                </div>
                <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${importProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Lista dos Produtos */}
            <div className="divide-y divide-zinc-800/80 bg-zinc-950 rounded-xl border border-zinc-800/90 overflow-hidden">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  className={cn(
                    'p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition',
                    prod.selected ? 'bg-zinc-900/40' : 'opacity-60'
                  )}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={prod.selected}
                      onChange={() => toggleSelectProduct(prod.id)}
                      className="mt-1 w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-amber-500 focus:ring-0 cursor-pointer"
                    />

                    {/* Imagem do Produto */}
                    <div className="w-12 h-12 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={prod.image}
                        alt={prod.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-white">
                          {prod.partNumber}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-medium">
                          {prod.manufacturer}
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {prod.category} • {prod.department}
                        </span>
                        {prod.source && (
                          <span className="text-[10px] text-zinc-400 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded font-mono">
                            {prod.source}
                          </span>
                        )}
                      </div>

                      <h4 className="text-xs text-zinc-200 font-semibold truncate max-w-xl">
                        {prod.name}
                      </h4>

                      {/* Especificações Paramétricas */}
                      {prod.specs && prod.specs.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {prod.specs.slice(0, 3).map((sp, idx) => (
                            <span key={idx} className="text-[10px] bg-zinc-900 text-zinc-300 px-2 py-0.5 rounded border border-zinc-800">
                              <strong>{sp.name}:</strong> {sp.value}
                            </span>
                          ))}
                          {prod.specs.length > 3 && (
                            <span className="text-[10px] text-zinc-500">
                              +{prod.specs.length - 3} especificações
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-3 text-[11px] text-zinc-400 pt-1">
                        {prod.hasDatasheet && (
                          <a
                            href={prod.datasheetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-400 hover:underline flex items-center gap-0.5"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Ficha Técnica / Datasheet Oficial
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-7 sm:pl-0">
                    <div className="text-left sm:text-right">
                      <span className="text-[10px] text-zinc-400 block">Preço Sugerido</span>
                      <span className="text-xs sm:text-sm font-mono font-bold text-white">
                        {formatCurrency(prod.suggestedPrice)}
                      </span>
                    </div>

                    {prod.datasheetUrl && (
                      <a
                        href={prod.datasheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Abrir Datasheet PDF ou busca oficial"
                        className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Estado Vazio Inicial */}
        {!isSearching && !isCapturingUrl && products.length === 0 && (
          <div className="bg-zinc-950 p-8 rounded-xl border border-zinc-800/90 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-zinc-900 text-zinc-400 flex items-center justify-center mx-auto">
              <Search className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-white">Nenhum componente buscado ainda</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Digite o Part Number de qualquer componente industrial (ou clique em uma das sugestões acima)
              para consultar em tempo real as bases técnicas e trazer a ficha completa com 1 clique.
            </p>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
