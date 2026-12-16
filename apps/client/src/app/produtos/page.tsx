'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  FileText,
  Heart,
  LayoutGrid,
  List,
  Package,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { useCommerce } from '@/contexts/CommerceContext';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import {
  getRealProducts,
  getRealTaxonomy,
  type RealCategoryItem,
  type RealDepartmentItem,
  type RealProductItem,
} from '@/lib/firestore/catalogService';

type ViewMode = 'grid' | 'list';
type SortMode = 'relevance' | 'price-asc' | 'price-desc' | 'name-asc';

function ProdutosListingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToCart, toggleFavorite, isFavorite } = useCommerce();
  const { config } = useSiteConfig();
  const pixPercent = config.featuredProducts.pixDiscountPercent || 5;

  const deptParam = searchParams?.get('departamento') || 'ALL';
  const catParam = searchParams?.get('categoria') || 'ALL';
  const subParam = searchParams?.get('subcategoria') || 'ALL';
  const brandParam = searchParams?.get('marca') || 'ALL';
  const qParam = searchParams?.get('q') || '';

  const [products, setProducts] = useState<RealProductItem[]>([]);
  const [departments, setDepartments] = useState<RealDepartmentItem[]>([]);
  const [categories, setCategories] = useState<RealCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(qParam);
  const [selectedDept, setSelectedDept] = useState(deptParam);
  const [selectedCat, setSelectedCat] = useState(catParam);
  const [selectedSub, setSelectedSub] = useState(subParam);
  const [selectedBrand, setSelectedBrand] = useState(brandParam);
  const [maxPrice, setMaxPrice] = useState('');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('relevance');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [visibleCount, setVisibleCount] = useState(24);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setSelectedDept(deptParam);
    setSelectedCat(catParam);
    setSelectedSub(subParam);
    setSelectedBrand(brandParam);
    setSearch(qParam);
  }, [deptParam, catParam, subParam, brandParam, qParam]);

  useEffect(() => {
    Promise.all([getRealProducts(500), getRealTaxonomy()])
      .then(([prods, tax]) => {
        setProducts(prods);
        setDepartments(tax.departments);
        setCategories(tax.categories);
      })
      .finally(() => setLoading(false));
  }, []);

  const categoryByIdOrSlug = useMemo(() => {
    const map = new Map<string, RealCategoryItem>();
    categories.forEach((c) => {
      map.set(c.id.toLowerCase(), c);
      map.set(c.slug.toLowerCase(), c);
    });
    return map;
  }, [categories]);

  const deptByIdOrSlug = useMemo(() => {
    const map = new Map<string, RealDepartmentItem>();
    departments.forEach((d) => {
      map.set(d.id.toLowerCase(), d);
      map.set(d.slug.toLowerCase(), d);
    });
    return map;
  }, [departments]);

  const enrichedProducts = useMemo(() => {
    return products.map((p) => {
      const cat =
        (p.categoryId && categoryByIdOrSlug.get(p.categoryId.toLowerCase())) ||
        (p.categorySlug && categoryByIdOrSlug.get(p.categorySlug.toLowerCase())) ||
        undefined;

      const resolvedCatId = cat?.parentId || cat?.id || p.categoryId;
      const resolvedCat = resolvedCatId ? categoryByIdOrSlug.get(resolvedCatId.toLowerCase()) || cat : cat;

      const resolvedDeptId = p.departmentId || resolvedCat?.departmentId || cat?.departmentId;
      const resolvedDept = resolvedDeptId
        ? deptByIdOrSlug.get(resolvedDeptId.toLowerCase())
        : p.departmentSlug
          ? deptByIdOrSlug.get(p.departmentSlug.toLowerCase())
          : undefined;

      const isSubNode = Boolean(cat?.parentId);

      return {
        ...p,
        _deptId: resolvedDept?.id || resolvedDeptId || '',
        _deptSlug: resolvedDept?.slug || p.departmentSlug || resolvedCat?.departmentSlug || '',
        _deptName: resolvedDept?.name || p.departmentName || resolvedCat?.departmentName || '',
        _catId: resolvedCat?.id || p.categoryId || '',
        _catSlug: resolvedCat?.slug || p.categorySlug || '',
        _catName: resolvedCat?.name || p.categoryName || '',
        _subId: p.subcategoryId || (isSubNode ? cat?.id : '') || '',
        _subSlug: p.subcategorySlug || (isSubNode ? cat?.slug : '') || '',
        _subName: p.subcategoryName || (isSubNode ? cat?.name : '') || '',
      };
    });
  }, [products, categoryByIdOrSlug, deptByIdOrSlug]);

  const topCategories = useMemo(() => {
    const top = categories.filter((c) => !c.parentId);
    if (selectedDept === 'ALL') return top;
    const dept = deptByIdOrSlug.get(selectedDept.toLowerCase());
    return top.filter(
      (c) =>
        c.departmentSlug?.toLowerCase() === selectedDept.toLowerCase() ||
        (dept && c.departmentId === dept.id)
    );
  }, [categories, selectedDept, deptByIdOrSlug]);

  const subcategories = useMemo(() => {
    const subs = categories.filter((c) => Boolean(c.parentId));
    if (selectedCat === 'ALL') return subs;
    const cat = categoryByIdOrSlug.get(selectedCat.toLowerCase());
    return subs.filter(
      (s) =>
        s.parentId === cat?.id ||
        s.parentId?.toLowerCase() === selectedCat.toLowerCase()
    );
  }, [categories, selectedCat, categoryByIdOrSlug]);

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    enrichedProducts.forEach((p) => {
      if (p.manufacturerName) set.add(p.manufacturerName);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [enrichedProducts]);

  const updateUrl = (next: {
    dept?: string;
    cat?: string;
    sub?: string;
    brand?: string;
    q?: string;
  }) => {
    const d = next.dept ?? selectedDept;
    const c = next.cat ?? selectedCat;
    const s = next.sub ?? selectedSub;
    const b = next.brand ?? selectedBrand;
    const q = next.q ?? search;

    const params = new URLSearchParams();
    if (d && d !== 'ALL') params.set('departamento', d);
    if (c && c !== 'ALL') params.set('categoria', c);
    if (s && s !== 'ALL') params.set('subcategoria', s);
    if (b && b !== 'ALL') params.set('marca', b);
    if (q.trim()) params.set('q', q.trim());

    const qs = params.toString();
    router.replace(qs ? `/produtos?${qs}` : '/produtos', { scroll: false });
  };

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    const maxP = maxPrice ? Number(maxPrice) : null;

    const list = enrichedProducts.filter((p) => {
      if (selectedDept !== 'ALL') {
        const dLower = selectedDept.toLowerCase();
        const deptObj = deptByIdOrSlug.get(dLower);
        const matchDept =
          p._deptSlug.toLowerCase() === dLower ||
          p._deptId.toLowerCase() === dLower ||
          (deptObj && p._deptId === deptObj.id);
        if (!matchDept) return false;
      }

      if (selectedCat !== 'ALL') {
        const cLower = selectedCat.toLowerCase();
        const catObj = categoryByIdOrSlug.get(cLower);
        const matchCat =
          p._catSlug.toLowerCase() === cLower ||
          p._catId.toLowerCase() === cLower ||
          p._subSlug.toLowerCase() === cLower ||
          (catObj && (p._catId === catObj.id || p.categoryId === catObj.id));
        if (!matchCat) return false;
      }

      if (selectedSub !== 'ALL') {
        const sLower = selectedSub.toLowerCase();
        const matchSub =
          p._subSlug.toLowerCase() === sLower ||
          p._subId.toLowerCase() === sLower ||
          p.categorySlug?.toLowerCase() === sLower;
        if (!matchSub) return false;
      }

      if (selectedBrand !== 'ALL') {
        if (p.manufacturerName.toLowerCase() !== selectedBrand.toLowerCase()) return false;
      }

      if (onlyInStock && !(typeof p.stockQuantity === 'number' && p.stockQuantity > 0)) {
        return false;
      }

      const effective = p.promotionalPrice ?? p.basePrice;
      if (maxP !== null && effective > maxP) return false;

      if (term) {
        const hay = `${p.name} ${p.partNumber} ${p.sku} ${p.manufacturerName} ${p._catName} ${p._deptName}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }

      return true;
    });

    if (sortMode === 'price-asc') {
      return [...list].sort(
        (a, b) => (a.promotionalPrice ?? a.basePrice) - (b.promotionalPrice ?? b.basePrice)
      );
    }
    if (sortMode === 'price-desc') {
      return [...list].sort(
        (a, b) => (b.promotionalPrice ?? b.basePrice) - (a.promotionalPrice ?? a.basePrice)
      );
    }
    if (sortMode === 'name-asc') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    }
    return list;
  }, [
    enrichedProducts,
    selectedDept,
    selectedCat,
    selectedSub,
    selectedBrand,
    onlyInStock,
    maxPrice,
    search,
    sortMode,
    deptByIdOrSlug,
    categoryByIdOrSlug,
  ]);

  const activeFilterCount =
    (selectedDept !== 'ALL' ? 1 : 0) +
    (selectedCat !== 'ALL' ? 1 : 0) +
    (selectedSub !== 'ALL' ? 1 : 0) +
    (selectedBrand !== 'ALL' ? 1 : 0) +
    (onlyInStock ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const clearAll = () => {
    setSelectedDept('ALL');
    setSelectedCat('ALL');
    setSelectedSub('ALL');
    setSelectedBrand('ALL');
    setOnlyInStock(false);
    setMaxPrice('');
    setSearch('');
    setVisibleCount(24);
    router.replace('/produtos', { scroll: false });
  };

  const activeDeptObj = selectedDept !== 'ALL' ? deptByIdOrSlug.get(selectedDept.toLowerCase()) : null;
  const activeCatObj = selectedCat !== 'ALL' ? categoryByIdOrSlug.get(selectedCat.toLowerCase()) : null;
  const activeSubObj = selectedSub !== 'ALL' ? categoryByIdOrSlug.get(selectedSub.toLowerCase()) : null;

  const pageTitle = activeSubObj?.name || activeCatObj?.name || activeDeptObj?.name || 'Todos os Produtos';

  const visibleProducts = filteredProducts.slice(0, visibleCount);

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-[#fafaf9] flex flex-col text-zinc-900">
        <DynamicHeader />

        {/* Banner Superior */}
        <section className="bg-white border-b border-zinc-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 sm:py-9 space-y-3">
            <nav className="flex items-center gap-2 text-xs text-zinc-500 flex-wrap">
              <Link href="/" className="hover:text-[#9b111e] transition-colors">
                Início
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-300" />
              <Link href="/produtos" className="hover:text-[#9b111e] transition-colors">
                Produtos
              </Link>
              {activeDeptObj && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-300" />
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDept(activeDeptObj.slug);
                      setSelectedCat('ALL');
                      setSelectedSub('ALL');
                      updateUrl({ dept: activeDeptObj.slug, cat: 'ALL', sub: 'ALL' });
                    }}
                    className="hover:text-[#9b111e] cursor-pointer"
                  >
                    {activeDeptObj.name}
                  </button>
                </>
              )}
              {activeCatObj && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-300" />
                  <span className="text-[#9b111e] font-bold">{activeCatObj.name}</span>
                </>
              )}
              {activeSubObj && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-300" />
                  <span className="text-[#9b111e] font-bold">{activeSubObj.name}</span>
                </>
              )}
            </nav>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#9b111e]">
                  <Package className="w-3.5 h-3.5" />
                  Catálogo Híbrido INCOMTEC
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-zinc-900 tracking-tight mt-1">
                  {pageTitle}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-600 mt-1">
                  Navegue por departamento, categoria e subcategoria. Clique em qualquer item para ver especificações completas ou compre direto.
                </p>
              </div>

              <Link
                href="/cotacoes/nova"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold shadow-sm shrink-0 transition"
              >
                <FileText className="w-4 h-4" />
                Solicitar Cotação
              </Link>
            </div>
          </div>
        </section>

        {/* Conteúdo Principal: Sidebar de Filtros + Lista de Produtos */}
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Sidebar de Filtros (Expansível apenas no Mobile, fechado por padrão) */}
            <aside className="lg:col-span-3 space-y-4">
              <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2 lg:border-b lg:border-zinc-100 lg:pb-3">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen((prev) => !prev)}
                    className="lg:hidden flex-1 flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-800 flex items-center gap-1.5">
                      <SlidersHorizontal className="w-4 h-4 text-[#9b111e]" />
                      Filtros do Catálogo
                      {activeFilterCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-50 text-[#9b111e] text-[10px] font-extrabold border border-rose-200">
                          {activeFilterCount}
                        </span>
                      )}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-zinc-500 transition-transform ${
                        mobileFiltersOpen ? 'rotate-180 text-[#9b111e]' : ''
                      }`}
                    />
                  </button>

                  <h2 className="hidden lg:flex text-xs font-extrabold uppercase tracking-wider text-zinc-800 items-center gap-1.5">
                    <SlidersHorizontal className="w-4 h-4 text-[#9b111e]" />
                    Filtros do Catálogo
                  </h2>

                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={clearAll}
                      className="text-[11px] font-bold text-[#9b111e] hover:underline cursor-pointer shrink-0"
                    >
                      Limpar ({activeFilterCount})
                    </button>
                  )}
                </div>

                <div
                  className={`${
                    mobileFiltersOpen ? 'block pt-4 mt-3 border-t border-zinc-100' : 'hidden lg:block lg:pt-4'
                  } space-y-4`}
                >
                  {/* Busca */}
                  <div>
                    <label className="text-[11px] font-bold text-zinc-600 block mb-1">
                      Buscar Produto / MPN / SKU
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => {
                          setSearch(e.target.value);
                          setVisibleCount(24);
                        }}
                        placeholder="Nome, código ou marca..."
                        className="w-full pl-8 pr-8 py-2 text-xs bg-[#fafaf9] border border-zinc-300 rounded-xl focus:outline-none focus:border-[#9b111e] focus:bg-white"
                      />
                      {search && (
                        <button
                          type="button"
                          onClick={() => setSearch('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Departamento */}
                  <div>
                    <label className="text-[11px] font-bold text-zinc-600 block mb-1">
                      Departamento
                    </label>
                    <FilterSelect
                      value={selectedDept}
                      onChange={(val) => {
                        setSelectedDept(val);
                        setSelectedCat('ALL');
                        setSelectedSub('ALL');
                        setVisibleCount(24);
                        updateUrl({ dept: val, cat: 'ALL', sub: 'ALL' });
                      }}
                      clearable={false}
                      searchable
                      searchPlaceholder="Buscar departamento..."
                      options={[
                        { value: 'ALL', label: `Todos os Departamentos (${departments.length})` },
                        ...departments.map((d) => ({
                          value: d.slug,
                          label: d.name,
                        })),
                      ]}
                    />
                  </div>

                  {/* Categoria */}
                  <div>
                    <label className="text-[11px] font-bold text-zinc-600 block mb-1">
                      Categoria
                    </label>
                    <FilterSelect
                      value={selectedCat}
                      onChange={(val) => {
                        setSelectedCat(val);
                        setSelectedSub('ALL');
                        setVisibleCount(24);
                        updateUrl({ cat: val, sub: 'ALL' });
                      }}
                      clearable={false}
                      searchable
                      searchPlaceholder="Buscar categoria..."
                      options={[
                        { value: 'ALL', label: `Todas as Categorias (${topCategories.length})` },
                        ...topCategories.map((c) => ({
                          value: c.slug,
                          label: c.name,
                        })),
                      ]}
                    />
                  </div>

                  {/* Subcategoria (exibida quando existem subcategorias) */}
                  {subcategories.length > 0 && (
                    <div>
                      <label className="text-[11px] font-bold text-zinc-600 block mb-1">
                        Subcategoria
                      </label>
                      <FilterSelect
                        value={selectedSub}
                        onChange={(val) => {
                          setSelectedSub(val);
                          setVisibleCount(24);
                          updateUrl({ sub: val });
                        }}
                        clearable={false}
                        searchable
                        searchPlaceholder="Buscar subcategoria..."
                        options={[
                          { value: 'ALL', label: `Todas (${subcategories.length})` },
                          ...subcategories.map((s) => ({
                            value: s.slug,
                            label: s.name,
                          })),
                        ]}
                      />
                    </div>
                  )}

                  {/* Marca */}
                  <div>
                    <label className="text-[11px] font-bold text-zinc-600 block mb-1">
                      Fabricante / Marca
                    </label>
                    <FilterSelect
                      value={selectedBrand}
                      onChange={(val) => {
                        setSelectedBrand(val);
                        setVisibleCount(24);
                        updateUrl({ brand: val });
                      }}
                      clearable={false}
                      searchable
                      searchPlaceholder="Buscar marca..."
                      options={[
                        { value: 'ALL', label: 'Todas as marcas' },
                        ...availableBrands.map((b) => ({ value: b, label: b })),
                      ]}
                    />
                  </div>

                  {/* Preço máximo */}
                  <div>
                    <label className="text-[11px] font-bold text-zinc-600 block mb-1">
                      Preço máximo (R$)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                      placeholder="Ex: 5000"
                      className="w-full px-3 py-2 text-xs bg-[#fafaf9] border border-zinc-300 rounded-xl focus:outline-none focus:border-[#9b111e] focus:bg-white"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={onlyInStock}
                      onChange={(e) => setOnlyInStock(e.target.checked)}
                      className="accent-[#9b111e] rounded"
                    />
                    Somente pronta entrega
                  </label>
                </div>
              </div>
            </aside>

            {/* Grade / Lista de Produtos */}
            <div className="lg:col-span-9 space-y-5">
              {/* Barra de Ferramentas */}
              <div className="bg-white rounded-2xl border border-zinc-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                <p className="text-xs font-bold text-zinc-700">
                  {loading
                    ? 'Carregando catálogo...'
                    : `${filteredProducts.length} produto(s) encontrado(s)`}
                </p>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#fafaf9] border border-zinc-200 rounded-xl text-zinc-700 focus:outline-none focus:border-[#9b111e]"
                  >
                    <option value="relevance">Ordenar: Relevância</option>
                    <option value="price-asc">Menor preço</option>
                    <option value="price-desc">Maior preço</option>
                    <option value="name-asc">Nome (A–Z)</option>
                  </select>

                  <div className="inline-flex items-center bg-zinc-100 rounded-xl p-1 gap-1">
                    {[
                      { id: 'grid', icon: LayoutGrid, label: 'Grade' },
                      { id: 'list', icon: List, label: 'Lista' },
                    ].map((mode) => {
                      const Icon = mode.icon;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setViewMode(mode.id as ViewMode)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                            viewMode === mode.id
                              ? 'bg-white text-[#9b111e] shadow-xs'
                              : 'text-zinc-500 hover:text-zinc-800'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className="h-80 rounded-2xl bg-white border border-zinc-200 animate-pulse"
                    />
                  ))}
                </div>
              ) : visibleProducts.length === 0 ? (
                <div className="bg-white rounded-3xl border border-zinc-200 p-10 text-center space-y-4">
                  <Package className="w-10 h-10 text-[#9b111e] mx-auto" />
                  <h3 className="text-lg font-black text-zinc-900">
                    Nenhum produto encontrado para os filtros atuais
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-500 max-w-md mx-auto">
                    Tente limpar alguns filtros ou envie o Part Number diretamente para nossa equipe de cotação.
                  </p>
                  <div className="flex items-center justify-center gap-3 flex-wrap">
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={clearAll}
                        className="px-4 py-2.5 rounded-xl border border-zinc-300 bg-white text-xs font-bold text-zinc-700 hover:border-[#9b111e] cursor-pointer"
                      >
                        Limpar filtros
                      </button>
                    )}
                    <Link
                      href="/cotacoes/nova"
                      className="px-5 py-2.5 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <FileText className="w-4 h-4" />
                      Solicitar Cotação
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    className={
                      viewMode === 'grid'
                        ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4'
                        : 'space-y-3'
                    }
                  >
                    {visibleProducts.map((prod) => {
                      const effectivePrice = prod.promotionalPrice ?? prod.basePrice;
                      const pixPrice = effectivePrice * (1 - pixPercent / 100);
                      const fav = isFavorite(prod.sku) || isFavorite(prod.partNumber);
                      const inStock =
                        typeof prod.stockQuantity === 'number' && prod.stockQuantity > 0;

                      return (
                        <div
                          key={prod.id}
                          className={`bg-white rounded-2xl border border-zinc-200 hover:border-[#9b111e]/70 hover:shadow-lg transition-all p-4 flex ${
                            viewMode === 'list'
                              ? 'flex-col sm:flex-row sm:items-center gap-4'
                              : 'flex-col justify-between gap-4'
                          }`}
                        >
                          <div
                            className={
                              viewMode === 'list'
                                ? 'flex items-center gap-4 flex-1 min-w-0'
                                : 'space-y-3'
                            }
                          >
                            <Link
                              href={`/produto/${encodeURIComponent(prod.slug)}`}
                              className={`${
                                viewMode === 'list'
                                  ? 'w-24 h-24 shrink-0'
                                  : 'h-44 w-full'
                              } rounded-xl bg-[#fafaf9] border border-zinc-100 p-3 flex items-center justify-center overflow-hidden group`}
                            >
                              {prod.imageUrl ? (
                                <img
                                  src={prod.imageUrl}
                                  alt={prod.name}
                                  className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform"
                                />
                              ) : (
                                <Package className="w-10 h-10 text-zinc-300" />
                              )}
                            </Link>

                            <div className="space-y-1.5 min-w-0">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-50 text-[#9b111e] border border-rose-200/70">
                                  {prod.manufacturerName}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    inStock
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-zinc-100 text-zinc-600'
                                  }`}
                                >
                                  {inStock ? `${prod.stockQuantity} em estoque` : 'Disponível'}
                                </span>
                              </div>

                              <p className="text-[10px] font-mono text-zinc-400 truncate">
                                MPN: {prod.partNumber} · SKU: {prod.sku}
                              </p>

                              <Link
                                href={`/produto/${encodeURIComponent(prod.slug)}`}
                                className="text-sm font-extrabold text-zinc-900 hover:text-[#9b111e] transition-colors line-clamp-2 block"
                              >
                                {prod.name}
                              </Link>
                            </div>
                          </div>

                          <div
                            className={`space-y-2.5 ${
                              viewMode === 'list' ? 'sm:w-64 shrink-0' : ''
                            }`}
                          >
                            <div className="p-2.5 rounded-xl bg-[#fafaf9] border border-zinc-100">
                              {effectivePrice > 0 ? (
                                <>
                                  <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-base font-black text-zinc-900">
                                      R${' '}
                                      {pixPrice.toLocaleString('pt-BR', {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                      })}
                                    </span>
                                    <span className="text-[10px] font-bold text-emerald-600">
                                      no Pix ({pixPercent}% OFF)
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-zinc-500 mt-0.5">
                                    ou R${' '}
                                    {effectivePrice.toLocaleString('pt-BR', {
                                      minimumFractionDigits: 2,
                                    })}{' '}
                                    no cartão
                                  </p>
                                </>
                              ) : (
                                <p className="text-xs font-bold text-[#9b111e]">
                                  Sob consulta / Cotação
                                </p>
                              )}
                            </div>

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
                                    unitPrice: effectivePrice,
                                    moq: prod.moq,
                                  })
                                }
                                className="flex-1 py-2.5 px-3 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                              >
                                <ShoppingCart className="w-3.5 h-3.5" />
                                Comprar
                              </button>

                              <Link
                                href={`/cotacoes/nova?mpn=${encodeURIComponent(prod.partNumber)}`}
                                className="px-3 py-2.5 rounded-xl border border-zinc-300 bg-white hover:border-[#9b111e] text-xs font-bold text-zinc-700 hover:text-[#9b111e] transition"
                              >
                                Cotar
                              </Link>

                              <button
                                type="button"
                                onClick={() =>
                                  toggleFavorite({
                                    id: prod.id,
                                    sku: prod.sku,
                                    mpn: prod.partNumber,
                                    name: prod.name,
                                    manufacturer: prod.manufacturerName,
                                    unitPrice: effectivePrice,
                                  })
                                }
                                title={fav ? 'Remover dos favoritos' : 'Favoritar'}
                                className={`p-2.5 rounded-xl border transition cursor-pointer ${
                                  fav
                                    ? 'bg-rose-50 border-rose-200 text-[#9b111e]'
                                    : 'bg-white border-zinc-200 text-zinc-400 hover:border-rose-200 hover:text-[#9b111e]'
                                }`}
                              >
                                <Heart className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {visibleCount < filteredProducts.length && (
                    <div className="flex justify-center pt-2">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((c) => c + 24)}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-rose-50 border border-zinc-300 hover:border-[#9b111e] text-[#9b111e] text-xs font-extrabold shadow-xs cursor-pointer transition"
                      >
                        Carregar mais produtos ({filteredProducts.length - visibleCount} restantes)
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}

export default function ProdutosPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#fafaf9] flex items-center justify-center text-sm text-zinc-500">
          Carregando catálogo de produtos...
        </div>
      }
    >
      <ProdutosListingContent />
    </Suspense>
  );
}
