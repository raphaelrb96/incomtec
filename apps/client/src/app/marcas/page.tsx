'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  ChevronRight,
  FileText,
  FolderTree,
  Globe,
  Layers,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';
import { BrandLogo } from '@/components/renderer/BrandLogo';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import {
  getRealBrands,
  normalizeSectionLabel,
  type RealBrandItem,
} from '@/lib/firestore/catalogService';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export default function MarcasPage() {
  const { config } = useSiteConfig();
  const [realBrands, setRealBrands] = useState<RealBrandItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');
  const [selectedSection, setSelectedSection] = useState<string>('ALL');
  const [onlyAuthorized, setOnlyAuthorized] = useState(false);

  useEffect(() => {
    getRealBrands()
      .then(setRealBrands)
      .finally(() => setLoading(false));
  }, []);

  const allBrands: RealBrandItem[] = useMemo(() => {
    if (realBrands.length > 0) return realBrands;
    return config.partnerBrands.brands.map((b, idx) => ({
      id: `cfg-brand-${idx}`,
      name: b.name,
      slug: b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      logoUrl: b.logoUrl,
    }));
  }, [realBrands, config.partnerBrands.brands]);

  const availableSections = useMemo(() => {
    const set = new Set<string>();
    allBrands.forEach((b) => {
      b.sectionTypes?.forEach((s) => set.add(normalizeSectionLabel(s)));
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [allBrands]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    allBrands.forEach((b) => {
      const first = b.name.trim()[0]?.toUpperCase();
      if (first) set.add(first);
    });
    return set;
  }, [allBrands]);

  const filteredBrands = useMemo(() => {
    const term = search.trim().toLowerCase();
    return allBrands.filter((brand) => {
      if (onlyAuthorized && !brand.isAuthorizedDistributor) return false;
      if (selectedLetter !== 'ALL') {
        const first = brand.name.trim()[0]?.toUpperCase();
        if (first !== selectedLetter) return false;
      }
      if (selectedSection !== 'ALL') {
        const normalized = (brand.sectionTypes ?? []).map(normalizeSectionLabel);
        if (!normalized.includes(selectedSection)) return false;
      }
      if (!term) return true;
      return (
        brand.name.toLowerCase().includes(term) ||
        (brand.code?.toLowerCase().includes(term) ?? false) ||
        (brand.country?.toLowerCase().includes(term) ?? false)
      );
    });
  }, [allBrands, onlyAuthorized, selectedLetter, selectedSection, search]);

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        {/* Banner Hero */}
        <section className="bg-zinc-950 text-white border-b border-amber-500/20 relative overflow-hidden">
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.07]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(251, 191, 36, 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(251, 191, 36, 0.5) 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-5">
            <nav className="flex items-center gap-2 text-xs text-zinc-400">
              <Link href="/" className="hover:text-amber-400 transition-colors">
                Início
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
              <span className="text-amber-400 font-semibold">Marcas & Fabricantes</span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-400">
                  <Award className="w-3.5 h-3.5" />
                  Diretório Oficial A–Z
                </span>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                  Todas as Marcas & Fabricantes
                </h1>
                <p className="text-sm text-zinc-300">
                  {allBrands.length} fabricantes homologados com procedência garantida, suporte técnico de engenharia e pagamento seguro.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href="/departamentos"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-bold text-white transition"
                >
                  <FolderTree className="w-4 h-4 text-amber-400" />
                  Ver Departamentos
                </Link>
                <Link
                  href="/categorias"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold transition"
                >
                  <Layers className="w-4 h-4" />
                  Ver Categorias
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Barra de Filtros: Índice A-Z + Busca + Autorizado */}
        <section className="bg-white border-b border-slate-200 sticky top-[112px] z-30 shadow-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {availableSections.length > 0 && (
                  <select
                    value={selectedSection}
                    onChange={(e) => setSelectedSection(e.target.value)}
                    className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500"
                  >
                    <option value="ALL">Todas as Seções</option>
                    {availableSections.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                )}

                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer hover:border-amber-400">
                  <input
                    type="checkbox"
                    checked={onlyAuthorized}
                    onChange={(e) => setOnlyAuthorized(e.target.checked)}
                    className="accent-amber-500 rounded"
                  />
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Somente Distribuidor Autorizado</span>
                </label>
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar fabricante ou país..."
                  className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500 focus:bg-white"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Índice Alfabético A–Z */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedLetter('ALL')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0 ${
                  selectedLetter === 'ALL'
                    ? 'bg-zinc-900 text-amber-400'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Todas
              </button>
              {ALPHABET.map((letter) => {
                const hasBrand = availableLetters.has(letter);
                return (
                  <button
                    key={letter}
                    type="button"
                    disabled={!hasBrand}
                    onClick={() => setSelectedLetter(letter)}
                    className={`w-7 h-7 rounded-lg text-[11px] font-bold transition shrink-0 ${
                      selectedLetter === letter
                        ? 'bg-amber-500 text-zinc-950'
                        : hasBrand
                          ? 'bg-slate-50 text-slate-700 hover:bg-amber-100 hover:text-amber-800 cursor-pointer'
                          : 'text-slate-300 cursor-not-allowed'
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Grid de Marcas com Logos */}
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-10 flex-1">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <div key={n} className="h-44 rounded-2xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          ) : filteredBrands.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800">
                Nenhuma marca encontrada para o filtro selecionado.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedLetter('ALL');
                  setSelectedSection('ALL');
                  setOnlyAuthorized(false);
                }}
                className="text-xs font-bold text-amber-600 hover:underline cursor-pointer"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {filteredBrands.map((brand) => (
                <div
                  key={brand.id}
                  className="group bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-xl hover:border-amber-400 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <BrandLogo name={brand.name} logoUrl={brand.logoUrl} size="md" />

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-black text-slate-900 group-hover:text-amber-700 transition-colors truncate">
                          {brand.name}
                        </h3>
                        {brand.isAuthorizedDistributor && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                            <ShieldCheck className="w-3 h-3" />
                            Autorizado
                          </span>
                        )}
                      </div>

                      {brand.country && (
                        <p className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                          <Globe className="w-3 h-3 text-slate-400" />
                          {brand.country}
                        </p>
                      )}

                      {brand.sectionTypes && brand.sectionTypes.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {brand.sectionTypes.slice(0, 2).map((sec) => (
                            <span
                              key={sec}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/60"
                            >
                              {normalizeSectionLabel(sec)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <Link
                      href={`/cotacoes/nova?marca=${encodeURIComponent(brand.name)}`}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-600 hover:text-amber-700"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Cotar itens da marca
                    </Link>
                    <Link
                      href={`/cotacoes/nova?marca=${encodeURIComponent(brand.name)}`}
                      className="p-1.5 rounded-lg bg-slate-50 group-hover:bg-amber-500 group-hover:text-zinc-950 text-slate-500 transition-colors"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
