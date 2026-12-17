'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search,
  ChevronRight,
  Package,
  Layers,
  FolderTree,
  Award,
  FileText,
  ShoppingCart,
  Heart,
  ArrowRight,
  X,
} from 'lucide-react';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';
import { BrandLogo } from '@/components/renderer/BrandLogo';
import { useCommerce } from '@/contexts/CommerceContext';
import {
  searchAllCatalog,
  type RealBrandItem,
  type RealCategoryItem,
  type RealDepartmentItem,
  type RealProductItem,
} from '@/lib/firestore/catalogService';

type SearchTab = 'all' | 'products' | 'categories' | 'departments' | 'brands';

function PesquisaContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQuery = searchParams?.get('q') || '';
  const { addToCart, toggleFavorite, isFavorite } = useCommerce();

  const [queryText, setQueryText] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<SearchTab>('all');
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState<{
    products: RealProductItem[];
    categories: RealCategoryItem[];
    departments: RealDepartmentItem[];
    brands: RealBrandItem[];
  }>({ products: [], categories: [], departments: [], brands: [] });

  useEffect(() => {
    setQueryText(initialQuery);
    setLoading(true);
    searchAllCatalog(initialQuery)
      .then(setResults)
      .finally(() => setLoading(false));
  }, [initialQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryText.trim();
    router.push(trimmed ? `/pesquisa?q=${encodeURIComponent(trimmed)}` : '/pesquisa');
  };

  const totalCount =
    results.products.length +
    results.categories.length +
    results.departments.length +
    results.brands.length;

  const tabs: Array<{ id: SearchTab; label: string; count: number }> = [
    { id: 'all', label: 'Tudo', count: totalCount },
    { id: 'products', label: 'Produtos', count: results.products.length },
    { id: 'categories', label: 'Categorias', count: results.categories.length },
    { id: 'departments', label: 'Departamentos', count: results.departments.length },
    { id: 'brands', label: 'Marcas', count: results.brands.length },
  ];

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        {/* Banner de Pesquisa */}
        <section className="bg-[#fafaf9] text-zinc-900 border-b border-[#9b111e]/20 py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
            <nav className="flex items-center gap-2 text-xs text-zinc-600">
              <Link href="/" className="hover:text-[#9b111e]">
                Início
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
              <span className="text-[#9b111e] font-semibold">Pesquisa Geral</span>
            </nav>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                {initialQuery ? (
                  <>
                    Resultados para{' '}
                    <span className="text-[#9b111e]">&ldquo;{initialQuery}&rdquo;</span>
                  </>
                ) : (
                  'Pesquisa Geral no Catálogo'
                )}
              </h1>
              <p className="text-xs sm:text-sm text-zinc-600">
                {loading
                  ? 'Buscando em produtos, categorias, departamentos e marcas...'
                  : `${totalCount} resultado(s) encontrado(s) no catálogo real.`}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="max-w-2xl relative flex items-center">
              <Search className="w-4 h-4 text-zinc-600 absolute left-4 pointer-events-none" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Refinar busca por Part Number (MPN), SKU, categoria ou fabricante..."
                className="w-full pl-11 pr-32 py-3 rounded-xl bg-white border border-zinc-300 focus:border-[#9b111e] text-sm text-zinc-900 placeholder:text-zinc-500 focus:outline-none shadow-xs"
              />
              {queryText && (
                <button
                  type="button"
                  onClick={() => {
                    setQueryText('');
                    router.push('/pesquisa');
                  }}
                  className="absolute right-24 text-zinc-600 hover:text-white p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="absolute right-1.5 top-1.5 bottom-1.5 px-5 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold cursor-pointer"
              >
                Buscar
              </button>
            </form>
          </div>
        </section>

        {/* Abas */}
        <section className="bg-white border-b border-slate-200 sticky top-[112px] z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-2 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-[#9b111e] border-zinc-900'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-[#9b111e]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </section>

        {/* Resultados */}
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-10 flex-1 space-y-12">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-36 rounded-2xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          ) : totalCount === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center max-w-2xl mx-auto space-y-4">
              <Search className="w-10 h-10 text-[#9b111e] mx-auto" />
              <h2 className="text-xl font-black text-slate-900">
                Não encontrou &ldquo;{initialQuery}&rdquo; no catálogo?
              </h2>
              <p className="text-sm text-slate-500">
                Nossa equipe de engenharia localiza e cota itens especiais, equivalentes e peças sob encomenda com agilidade e suporte especializado.
              </p>
              <Link
                href={`/cotacoes/nova?mpn=${encodeURIComponent(initialQuery)}`}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold transition"
              >
                <FileText className="w-4 h-4" />
                Solicitar Cotação para &ldquo;{initialQuery || 'Item Especial'}&rdquo;
              </Link>
            </div>
          ) : (
            <>
              {/* Produtos */}
              {(activeTab === 'all' || activeTab === 'products') &&
                results.products.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                      <Package className="w-5 h-5 text-[#9b111e]" />
                      Produtos ({results.products.length})
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {results.products.map((prod) => {
                        const fav = isFavorite(prod.sku) || isFavorite(prod.partNumber);
                        return (
                          <div
                            key={prod.id}
                            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-lg hover:border-[#9b111e] transition flex flex-col justify-between gap-4"
                          >
                            <Link href={`/produto/${encodeURIComponent(prod.slug)}`} className="space-y-3 block">
                              <div className="h-44 rounded-xl bg-slate-50 border border-slate-100 p-3 flex items-center justify-center">
                                {prod.imageUrl ? (
                                  <img
                                    src={prod.imageUrl}
                                    alt={prod.name}
                                    className="max-h-full max-w-full object-contain"
                                  />
                                ) : (
                                  <Package className="w-10 h-10 text-slate-300" />
                                )}
                              </div>
                              <div>
                                <p className="text-[10px] font-mono text-slate-400">
                                  {prod.manufacturerName} · MPN: {prod.partNumber}
                                </p>
                                <h3 className="text-sm font-bold text-slate-900 mt-0.5 line-clamp-2">
                                  {prod.name}
                                </h3>
                                <p className="text-base font-black text-slate-900 mt-2">
                                  {prod.basePrice > 0
                                    ? `R$ ${(prod.promotionalPrice ?? prod.basePrice).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                    : 'Sob consulta'}
                                </p>
                              </div>
                            </Link>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  addToCart({
                                    id: prod.id,
                                    sku: prod.sku,
                                    mpn: prod.partNumber,
                                    name: prod.name,
                                    manufacturer: prod.manufacturerName,
                                    unitPrice: prod.promotionalPrice ?? prod.basePrice,
                                    moq: prod.moq,
                                  })
                                }
                                className="flex-1 py-2.5 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <ShoppingCart className="w-3.5 h-3.5" />
                                Comprar
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  toggleFavorite({
                                    id: prod.id,
                                    sku: prod.sku,
                                    mpn: prod.partNumber,
                                    name: prod.name,
                                    manufacturer: prod.manufacturerName,
                                    unitPrice: prod.promotionalPrice ?? prod.basePrice,
                                  })
                                }
                                className={`p-2.5 rounded-xl border cursor-pointer transition ${
                                  fav
                                    ? 'bg-rose-50 border-rose-200 text-rose-600'
                                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-rose-500'
                                }`}
                              >
                                <Heart className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

              {/* Categorias */}
              {(activeTab === 'all' || activeTab === 'categories') &&
                results.categories.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                      <Layers className="w-5 h-5 text-[#9b111e]" />
                      Categorias ({results.categories.length})
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {results.categories.slice(0, activeTab === 'all' ? 9 : 60).map((cat) => (
                        <Link
                          key={cat.id}
                          href={`/categorias/${encodeURIComponent(cat.slug)}`}
                          className="group bg-white rounded-2xl border border-slate-200 p-4 hover:border-[#9b111e] hover:shadow-md transition flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            {cat.departmentName && (
                              <span className="text-[10px] font-bold uppercase text-[#9b111e] block truncate">
                                {cat.departmentName}
                              </span>
                            )}
                            <p className="text-sm font-extrabold text-slate-900 group-hover:text-[#9b111e] truncate">
                              {cat.name}
                            </p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#9b111e] shrink-0" />
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

              {/* Departamentos */}
              {(activeTab === 'all' || activeTab === 'departments') &&
                results.departments.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                      <FolderTree className="w-5 h-5 text-[#9b111e]" />
                      Departamentos ({results.departments.length})
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {results.departments.map((dept) => (
                        <Link
                          key={dept.id}
                          href={`/categorias?departamento=${encodeURIComponent(dept.slug)}`}
                          className="group bg-[#fafaf9] text-zinc-900 rounded-2xl p-4 border border-zinc-200 hover:border-[#9b111e] transition flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold group-hover:text-[#9b111e] truncate">
                              {dept.name}
                            </p>
                            <p className="text-[11px] text-zinc-600">
                              {dept.categoryCount} categorias
                            </p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-[#9b111e] shrink-0" />
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

              {/* Marcas */}
              {(activeTab === 'all' || activeTab === 'brands') && results.brands.length > 0 && (
                <section className="space-y-4">
                  <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Award className="w-5 h-5 text-[#9b111e]" />
                    Marcas ({results.brands.length})
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                    {results.brands.map((brand) => (
                      <Link
                        key={brand.id}
                        href={`/cotacoes/nova?marca=${encodeURIComponent(brand.name)}`}
                        className="bg-white rounded-2xl border border-slate-200 p-3 hover:border-[#9b111e] transition flex flex-col items-center gap-2 text-center"
                      >
                        <BrandLogo name={brand.name} logoUrl={brand.logoUrl} size="sm" />
                        <span className="text-xs font-extrabold text-slate-900 truncate w-full">
                          {brand.name}
                        </span>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {/* CTA de Cotação no rodapé da busca */}
              <div className="bg-[#fafaf9] text-zinc-900 rounded-3xl p-6 sm:p-8 border border-[#9b111e]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm sm:text-base font-extrabold">
                    Precisa de uma especificação especial ou grande volume?
                  </p>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    Envie o Part Number ou planilha BOM para nossa engenharia responder com proposta comercial.
                  </p>
                </div>
                <Link
                  href={`/cotacoes/nova?mpn=${encodeURIComponent(initialQuery)}`}
                  className="px-5 py-3 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold inline-flex items-center gap-2 shrink-0"
                >
                  <FileText className="w-4 h-4" />
                  Solicitar Cotação (RFQ)
                </Link>
              </div>
            </>
          )}
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}

export default function PesquisaPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
          Carregando pesquisa...
        </div>
      }
    >
      <PesquisaContent />
    </Suspense>
  );
}
