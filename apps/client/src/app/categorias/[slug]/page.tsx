'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Table2,
  Package,
  ShoppingCart,
  Heart,
  FileText,
  X,
  Layers,
} from 'lucide-react';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { useCommerce } from '@/contexts/CommerceContext';
import {
  getCategoryBySlugOrId,
  getProductsByCategory,
  normalizeSectionLabel,
  type RealCategoryItem,
  type RealDepartmentItem,
  type RealProductItem,
} from '@/lib/firestore/catalogService';

type ViewMode = 'grid' | 'list' | 'table';

export default function CategoriaDetalhePage() {
  const params = useParams<{ slug: string }>();
  const { addToCart, toggleFavorite, isFavorite } = useCommerce();

  const [category, setCategory] = useState<RealCategoryItem | null>(null);
  const [department, setDepartment] = useState<RealDepartmentItem | null>(null);
  const [products, setProducts] = useState<RealProductItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [selectedAttrFilters, setSelectedAttrFilters] = useState<Record<string, string>>({});
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    if (!params?.slug) return;
    setLoading(true);
    getCategoryBySlugOrId(params.slug)
      .then(async ({ category: cat, department: dept }) => {
        setCategory(cat);
        setDepartment(dept);
        if (cat) {
          const prods = await getProductsByCategory(cat.id, cat.slug);
          setProducts(prods);
        }
      })
      .finally(() => setLoading(false));
  }, [params?.slug]);

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.manufacturerName) set.add(p.manufacturerName);
    });
    return Array.from(set).sort();
  }, [products]);

  // Valores disponíveis para cada atributo paramétrico da categoria
  const attributeOptions = useMemo(() => {
    const map: Record<string, string[]> = {};
    const templates = category?.attributeTemplates?.filter((t) => t.isFilterable) ?? [];
    templates.forEach((tpl) => {
      const vals = new Set<string>();
      products.forEach((p) => {
        p.specifications?.forEach((s) => {
          if (
            s.code?.toLowerCase() === tpl.code.toLowerCase() ||
            s.name.toLowerCase() === tpl.name.toLowerCase()
          ) {
            if (s.value) vals.add(s.value);
          }
        });
      });
      map[tpl.code] = Array.from(vals).sort();
    });
    return map;
  }, [category, products]);

  const filteredProducts = useMemo(() => {
    const maxPriceNum = maxPrice ? Number(maxPrice) : null;
    return products.filter((p) => {
      if (selectedBrand !== 'ALL' && p.manufacturerName !== selectedBrand) return false;
      if (onlyInStock && (!p.stockQuantity || p.stockQuantity <= 0)) return false;
      const effectivePrice = p.promotionalPrice ?? p.basePrice;
      if (maxPriceNum !== null && effectivePrice > maxPriceNum) return false;

      for (const [attrCode, expectedVal] of Object.entries(selectedAttrFilters)) {
        if (!expectedVal) continue;
        const tpl = category?.attributeTemplates.find((t) => t.code === attrCode);
        const match = p.specifications?.some(
          (s) =>
            (s.code?.toLowerCase() === attrCode.toLowerCase() ||
              (tpl && s.name.toLowerCase() === tpl.name.toLowerCase())) &&
            s.value.toLowerCase() === expectedVal.toLowerCase()
        );
        if (!match) return false;
      }

      return true;
    });
  }, [products, selectedBrand, onlyInStock, maxPrice, selectedAttrFilters, category]);

  const activeFilterCount =
    (selectedBrand !== 'ALL' ? 1 : 0) +
    (onlyInStock ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    Object.values(selectedAttrFilters).filter(Boolean).length;

  const clearAllFilters = () => {
    setSelectedBrand('ALL');
    setOnlyInStock(false);
    setMaxPrice('');
    setSelectedAttrFilters({});
  };

  const filterableTemplates = category?.attributeTemplates.filter((t) => t.isFilterable) ?? [];
  const tableColumns = category?.attributeTemplates.filter((t) => t.showInParametricTable) ?? [];

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        {/* Banner com Capa da Categoria */}
        <section className="bg-[#fafaf9] text-zinc-900 border-b border-[#9b111e]/20 relative overflow-hidden">
          {category?.coverImageUrl && (
            <>
              <img
                src={category.coverImageUrl}
                alt={category.name}
                className="absolute inset-0 w-full h-full object-cover opacity-70"
              />
              <div className="absolute inset-0 bg-gradient-to-r md:from-[#fafaf9]/95 md:via-[#fafaf9]/70 md:to-[#fafaf9]/40 from-[#fafaf9] via-[#fafaf9]/80 to-[#fafaf9]/40" />
            </>
          )}
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-9 space-y-4">
            <nav className="flex items-center gap-2 text-xs text-zinc-600 flex-wrap">
              <Link href="/" className="hover:text-[#9b111e]">
                Início
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
              <Link href="/departamentos" className="hover:text-[#9b111e]">
                Departamentos
              </Link>
              {department && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
                  <Link
                    href={`/categorias?departamento=${encodeURIComponent(department.slug)}`}
                    className="hover:text-[#9b111e]"
                  >
                    {department.name}
                  </Link>
                </>
              )}
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
              <span className="text-[#9b111e] font-semibold">
                {category?.name || decodeURIComponent(params?.slug || '')}
              </span>
            </nav>

            <div className="flex flex-wrap flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                {department && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#9b111e]">
                    <Layers className="w-3.5 h-3.5" />
                    {normalizeSectionLabel(department.sectionType)} · {department.name}
                  </span>
                )}
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
                  {category?.name || 'Categoria Industrial'}
                </h1>
                {category?.description && (
                  <p className="text-xs sm:text-sm text-zinc-700 max-w-2xl">
                    {category.description}
                  </p>
                )}
              </div>

              <Link
                href={`/cotacoes/nova?categoria=${encodeURIComponent(category?.slug || params?.slug || '')}`}
                className="px-5 py-2.5 max-w-xs rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold inline-flex items-center gap-2 shrink-0"
              >
                <FileText className="w-4 h-4" />
                Cotar Itens desta Categoria
              </Link>
            </div>
          </div>
        </section>

        {/* Layout 2 Colunas: Sidebar de Filtros Personalizados + Resultados */}
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Sidebar de Filtros Personalizados (Expansível apenas no Mobile, fechado por padrão) */}
            <aside className="lg:col-span-3 space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2 lg:border-b lg:border-slate-100 lg:pb-3">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen((prev) => !prev)}
                    className="lg:hidden flex-1 flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <SlidersHorizontal className="w-4 h-4 text-[#9b111e]" />
                      Filtros Técnicos
                      {activeFilterCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-50 text-[#9b111e] text-[10px] font-extrabold border border-rose-200">
                          {activeFilterCount}
                        </span>
                      )}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 transition-transform ${mobileFiltersOpen ? 'rotate-180 text-[#9b111e]' : ''
                        }`}
                    />
                  </button>

                  <h2 className="hidden lg:flex text-xs font-extrabold uppercase tracking-wider text-slate-800 items-center gap-1.5">
                    <SlidersHorizontal className="w-4 h-4 text-[#9b111e]" />
                    Filtros Técnicos
                  </h2>

                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="text-[11px] font-bold text-[#9b111e] hover:underline cursor-pointer shrink-0"
                    >
                      Limpar ({activeFilterCount})
                    </button>
                  )}
                </div>

                <div
                  className={`${mobileFiltersOpen ? 'block pt-4 mt-3 border-t border-slate-100' : 'hidden lg:block lg:pt-4'
                    } space-y-5`}
                >

                  {/* Filtros Comerciais */}
                  <div className="space-y-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Fabricante / Marca
                      </label>
                      <FilterSelect
                        value={selectedBrand}
                        onChange={setSelectedBrand}
                        clearable={false}
                        searchable
                        searchPlaceholder="Buscar marca..."
                        options={[
                          { value: 'ALL', label: 'Todas as marcas' },
                          ...availableBrands.map((b) => ({ value: b, label: b })),
                        ]}
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Preço máximo (R$)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(e.target.value)}
                        placeholder="Ex: 5000"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={onlyInStock}
                        onChange={(e) => setOnlyInStock(e.target.checked)}
                        className="accent-rose-500 rounded"
                      />
                      Somente pronta entrega
                    </label>
                  </div>

                  {/* Filtros Paramétricos Personalizados da Categoria (vindos do Admin!) */}
                  {filterableTemplates.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 space-y-3.5">
                      <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#9b111e]">
                        Atributos da Categoria ({filterableTemplates.length})
                      </p>

                      {filterableTemplates.map((tpl) => {
                        const opts = attributeOptions[tpl.code] ?? [];
                        return (
                          <div key={tpl.code}>
                            <label className="text-[11px] font-bold text-slate-700 block mb-1">
                              {tpl.name}{' '}
                              {tpl.unit && (
                                <span className="text-[10px] font-mono text-slate-400">
                                  ({tpl.unit})
                                </span>
                              )}
                            </label>
                            {opts.length > 0 ? (
                              <FilterSelect
                                value={selectedAttrFilters[tpl.code] || ''}
                                onChange={(val) =>
                                  setSelectedAttrFilters((prev) => ({
                                    ...prev,
                                    [tpl.code]: val,
                                  }))
                                }
                                clearable={false}
                                searchable={opts.length > 6}
                                options={[
                                  { value: '', label: 'Qualquer valor' },
                                  ...opts.map((val) => ({ value: val, label: val })),
                                ]}
                              />
                            ) : (
                              <input
                                type="text"
                                value={selectedAttrFilters[tpl.code] || ''}
                                onChange={(e) =>
                                  setSelectedAttrFilters((prev) => ({
                                    ...prev,
                                    [tpl.code]: e.target.value,
                                  }))
                                }
                                placeholder={`Filtrar ${tpl.name.toLowerCase()}...`}
                                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </aside>

            {/* Área Principal de Produtos */}
            <div className="lg:col-span-9 space-y-5">
              {/* Barra de Ferramentas */}
              <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                <p className="text-xs font-bold text-slate-700">
                  {loading
                    ? 'Carregando produtos...'
                    : `${filteredProducts.length} produto(s) nesta categoria`}
                </p>

                <div className="inline-flex items-center bg-slate-100 rounded-xl p-1 gap-1">
                  {[
                    { id: 'grid', icon: LayoutGrid, label: 'Grade' },
                    { id: 'list', icon: List, label: 'Lista' },
                    { id: 'table', icon: Table2, label: 'Tabela' },
                  ].map((mode) => {
                    const Icon = mode.icon;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setViewMode(mode.id as ViewMode)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${viewMode === mode.id
                          ? 'bg-white text-[#9b111e]'
                          : 'text-slate-600 hover:text-slate-900'
                          }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chips de Filtros Ativos */}
              {activeFilterCount > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {selectedBrand !== 'ALL' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-amber-900 text-[11px] font-bold">
                      Marca: {selectedBrand}
                      <button type="button" onClick={() => setSelectedBrand('ALL')}>
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {onlyInStock && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-amber-900 text-[11px] font-bold">
                      Pronta entrega
                      <button type="button" onClick={() => setOnlyInStock(false)}>
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>
              )}

              {/* Lista de Produtos */}
              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
                  <Package className="w-10 h-10 text-[#9b111e] mx-auto" />
                  <h3 className="text-lg font-black text-slate-900">
                    {products.length === 0
                      ? `Ainda não há produtos publicados em ${category?.name || 'esta categoria'}`
                      : 'Nenhum produto corresponde aos filtros selecionados'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
                    {products.length === 0
                      ? 'Trabalhamos sob demanda com todos os principais fabricantes desta categoria. Envie sua necessidade ou Part Number para receber cotação imediata.'
                      : 'Tente remover algum filtro técnico para ampliar os resultados.'}
                  </p>
                  <div className="flex items-center justify-center gap-3 flex-wrap">
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={clearAllFilters}
                        className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        Limpar filtros
                      </button>
                    )}
                    <Link
                      href={`/cotacoes/nova?categoria=${encodeURIComponent(category?.slug || params?.slug || '')}`}
                      className="px-5 py-2.5 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <FileText className="w-4 h-4" />
                      Solicitar Cotação desta Categoria
                    </Link>
                  </div>
                </div>
              ) : viewMode === 'table' ? (
                /* Tabela Paramétrica (estilo DigiKey/Mouser) */
                <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-sm">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-500">
                        <th className="py-3 px-4">Produto / MPN</th>
                        <th className="py-3 px-3">Fabricante</th>
                        {tableColumns.map((col) => (
                          <th key={col.code} className="py-3 px-3">
                            {col.name} {col.unit ? `(${col.unit})` : ''}
                          </th>
                        ))}
                        <th className="py-3 px-4 text-right">Preço</th>
                        <th className="py-3 px-4 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredProducts.map((prod) => (
                        <tr key={prod.id} className="hover:bg-rose-50/30">
                          <td className="py-3 px-4">
                            <Link
                              href={`/produto/${encodeURIComponent(prod.slug)}`}
                              className="font-bold text-slate-900 hover:text-[#9b111e] block"
                            >
                              {prod.name}
                            </Link>
                            <span className="font-mono text-[10px] text-slate-400">
                              MPN: {prod.partNumber}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-600">
                            {prod.manufacturerName}
                          </td>
                          {tableColumns.map((col) => {
                            const spec = prod.specifications?.find(
                              (s) =>
                                s.code?.toLowerCase() === col.code.toLowerCase() ||
                                s.name.toLowerCase() === col.name.toLowerCase()
                            );
                            return (
                              <td key={col.code} className="py-3 px-3 font-mono text-slate-700">
                                {spec?.value || '—'}
                              </td>
                            );
                          })}
                          <td className="py-3 px-4 text-right font-black text-slate-900">
                            {prod.basePrice > 0
                              ? `R$ ${(prod.promotionalPrice ?? prod.basePrice).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                              : 'Cotar'}
                          </td>
                          <td className="py-3 px-4 text-right">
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
                              className="px-3 py-1.5 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white font-extrabold text-[11px] cursor-pointer"
                            >
                              Comprar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* Grade ou Lista */
                <div
                  className={
                    viewMode === 'list'
                      ? 'space-y-3'
                      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
                  }
                >
                  {filteredProducts.map((prod) => {
                    const fav = isFavorite(prod.sku) || isFavorite(prod.partNumber);
                    return (
                      <div
                        key={prod.id}
                        className={`bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-lg hover:border-[#9b111e] transition flex ${viewMode === 'list'
                          ? 'flex-col sm:flex-row sm:items-center justify-between gap-4'
                          : 'flex-col justify-between gap-4'
                          }`}
                      >
                        <Link
                          href={`/produto/${encodeURIComponent(prod.slug)}`}
                          className={viewMode === 'list' ? 'flex items-center gap-4 flex-1' : 'space-y-3 block'}
                        >
                          <div
                            className={`${viewMode === 'list' ? 'w-20 h-20 shrink-0' : 'h-44 w-full'
                              } rounded-xl bg-slate-50 border border-slate-100 p-2 flex items-center justify-center`}
                          >
                            {prod.imageUrl ? (
                              <img
                                src={prod.imageUrl}
                                alt={prod.name}
                                className="max-h-full max-w-full object-contain"
                              />
                            ) : (
                              <Package className="w-8 h-8 text-slate-300" />
                            )}
                          </div>
                          <div>
                            <p className="text-[10px] font-mono text-slate-400">
                              {prod.manufacturerName} · MPN: {prod.partNumber}
                            </p>
                            <h3 className="text-sm font-bold text-slate-900 mt-0.5 line-clamp-2">
                              {prod.name}
                            </h3>
                            <p className="text-base font-black text-slate-900 mt-1.5">
                              {prod.basePrice > 0
                                ? `R$ ${(prod.promotionalPrice ?? prod.basePrice).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                : 'Sob consulta'}
                            </p>
                          </div>
                        </Link>

                        <div className="flex items-center gap-2 shrink-0">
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
                            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
                            className={`p-2.5 rounded-xl border cursor-pointer transition ${fav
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
              )}
            </div>
          </div>
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
