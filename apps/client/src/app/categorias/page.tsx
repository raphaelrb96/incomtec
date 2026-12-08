'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Award,
  ChevronDown,
  ChevronRight,
  FileText,
  FolderTree,
  Layers,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';
import { FilterSelect } from '@/components/ui/FilterSelect';
import {
  getRealTaxonomy,
  normalizeSectionLabel,
  type RealCategoryItem,
  type RealDepartmentItem,
} from '@/lib/firestore/catalogService';

function CategoriasPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const deptParam = searchParams?.get('departamento') || '';
  const sectionParam = searchParams?.get('secao') || '';

  const [departments, setDepartments] = useState<RealDepartmentItem[]>([]);
  const [categories, setCategories] = useState<RealCategoryItem[]>([]);
  const [selectedSection, setSelectedSection] = useState<string>(sectionParam || 'ALL');
  const [selectedDeptSlug, setSelectedDeptSlug] = useState<string>(deptParam || 'ALL');
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(24);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSelectedDeptSlug(deptParam || 'ALL');
  }, [deptParam]);

  useEffect(() => {
    setSelectedSection(sectionParam || 'ALL');
  }, [sectionParam]);

  useEffect(() => {
    getRealTaxonomy()
      .then(({ departments: depts, categories: cats }) => {
        setDepartments(depts);
        setCategories(cats);
      })
      .finally(() => setLoading(false));
  }, []);

  const deptById = useMemo(() => {
    const map = new Map<string, RealDepartmentItem>();
    departments.forEach((d) => map.set(d.id, d));
    return map;
  }, [departments]);

  const activeDepartment = useMemo(
    () =>
      selectedDeptSlug === 'ALL'
        ? null
        : departments.find(
          (d) => d.slug === selectedDeptSlug || d.id === selectedDeptSlug
        ) ?? null,
    [departments, selectedDeptSlug]
  );

  const sectionOptions = useMemo(() => {
    const set = new Set<string>();
    departments.forEach((d) => set.add(normalizeSectionLabel(d.sectionType)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [departments]);

  const departmentsInSection = useMemo(() => {
    if (selectedSection === 'ALL') return departments;
    return departments.filter(
      (d) => normalizeSectionLabel(d.sectionType) === selectedSection
    );
  }, [departments, selectedSection]);

  const filteredCategories = useMemo(() => {
    const term = search.trim().toLowerCase();
    return categories.filter((cat) => {
      const parentDept = cat.departmentId ? deptById.get(cat.departmentId) : undefined;
      if (selectedSection !== 'ALL') {
        const secLabel = normalizeSectionLabel(parentDept?.sectionType);
        if (secLabel !== selectedSection) return false;
      }
      if (activeDepartment) {
        if (cat.departmentId !== activeDepartment.id) return false;
      }
      if (!term) return true;
      return (
        cat.name.toLowerCase().includes(term) ||
        (cat.code?.toLowerCase().includes(term) ?? false) ||
        (cat.departmentName?.toLowerCase().includes(term) ?? false) ||
        (cat.description?.toLowerCase().includes(term) ?? false)
      );
    });
  }, [categories, deptById, selectedSection, activeDepartment, search]);

  const displayedCategories = filteredCategories.slice(0, visibleCount);
  const hasMore = filteredCategories.length > visibleCount;

  const updateUrlFilter = (nextSection: string, nextDept: string) => {
    setSelectedSection(nextSection);
    setSelectedDeptSlug(nextDept);
    setVisibleCount(24);
    const params = new URLSearchParams();
    if (nextSection !== 'ALL') params.set('secao', nextSection);
    if (nextDept !== 'ALL') params.set('departamento', nextDept);
    const qs = params.toString();
    router.replace(qs ? `/categorias?${qs}` : '/categorias', { scroll: false });
  };

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        {/* Banner Hero */}
        <section className="bg-[#fafaf9] text-zinc-900 border-b border-[#9b111e]/20 relative overflow-hidden">
          {activeDepartment?.coverImageUrl && (
            <>
              <img
                src={activeDepartment.coverImageUrl}
                alt={activeDepartment.name}
                className="absolute inset-0 w-full h-full object-cover opacity-70"
              />
              <div className="absolute inset-0 bg-gradient-to-r md:from-[#fafaf9]/95 md:via-[#fafaf9]/70 md:to-[#fafaf9]/40 from-[#fafaf9] via-[#fafaf9]/80 to-[#fafaf9]/40" />
            </>
          )}
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-5">
            <nav className="flex items-center gap-2 text-xs text-zinc-600 flex-wrap">
              <Link href="/" className="hover:text-[#9b111e] transition-colors">
                Início
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
              <Link href="/departamentos" className="hover:text-[#9b111e] transition-colors">
                Departamentos
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
              {activeDepartment ? (
                <>
                  <button
                    type="button"
                    onClick={() => updateUrlFilter(selectedSection, 'ALL')}
                    className="hover:text-[#9b111e] transition-colors cursor-pointer"
                  >
                    Categorias
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
                  <span className="text-[#9b111e] font-semibold">{activeDepartment.name}</span>
                </>
              ) : (
                <span className="text-[#9b111e] font-semibold">Categorias</span>
              )}
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#9b111e]">
                  <Layers className="w-3.5 h-3.5" />
                  {activeDepartment
                    ? normalizeSectionLabel(activeDepartment.sectionType)
                    : 'Diretório Técnico de Categorias'}
                </span>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                  {activeDepartment ? activeDepartment.name : 'Todas as Categorias do Catálogo'}
                </h1>
                <p className="text-sm text-zinc-700">
                  {filteredCategories.length} categorias técnicas encontradas. Selecione qualquer categoria para solicitar cotação (RFQ) ou consultar disponibilidade.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href="/departamentos"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-rose-50 border border-zinc-300 hover:border-[#9b111e]/40 text-xs font-bold text-zinc-800 shadow-sm transition"
                >
                  <FolderTree className="w-4 h-4 text-[#9b111e]" />
                  Ver Departamentos
                </Link>
                <Link
                  href="/marcas"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold transition"
                >
                  <Award className="w-4 h-4" />
                  Ver Todas as Marcas
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Barra de Filtros: Seção + Departamento + Busca */}
        <section className="bg-white border-b border-slate-200 shadow-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col gap-3">
            {/* Gatilho Expansível apenas em Mobile (padrão sempre fechado) */}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              className="md:hidden w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 hover:border-[#9b111e] transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#9b111e]" />
                <span>Filtros</span>
                {(search || selectedSection !== 'ALL' || selectedDeptSlug !== 'ALL') && (
                  <span className="px-1.5 py-0.5 rounded-md bg-rose-50 text-[#9b111e] text-[10px] font-extrabold border border-rose-200">
                    Ativos
                  </span>
                )}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 transition-transform ${
                  mobileFiltersOpen ? 'rotate-180 text-[#9b111e]' : ''
                }`}
              />
            </button>

            <div
              className={`${
                mobileFiltersOpen ? 'flex' : 'hidden md:flex'
              } flex-col md:items-start gap-3`}
            >
              <div className="relative w-full md:w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setVisibleCount(24);
                  }}
                  placeholder={`Buscar entre ${categories.length} categorias por nome ou código...`}
                  className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-[#9b111e] focus:bg-white"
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

              <div className="flex flex-wrap items-center gap-2 w-full">
                <div className="w-full sm:w-auto md:col-span-3">
                  <FilterSelect
                    value={selectedSection}
                    onChange={(val) => updateUrlFilter(val, 'ALL')}
                    clearable={false}
                    searchable={false}
                    options={[
                      { value: 'ALL', label: 'Todas as Seções' },
                      ...sectionOptions.map((sec) => ({ value: sec, label: sec })),
                    ]}
                  />
                </div>

                <div className="w-full sm:w-auto md:w-md">
                  <FilterSelect
                    value={selectedDeptSlug}
                    onChange={(val) => updateUrlFilter(selectedSection, val)}
                    clearable={false}
                    searchable
                    searchPlaceholder="Buscar departamento..."
                    options={[
                      {
                        value: 'ALL',
                        label: `Todos os Departamentos (${departmentsInSection.length})`,
                      },
                      ...departmentsInSection.map((dept) => ({
                        value: dept.slug,
                        label: dept.name,
                        count: dept.categoryCount,
                      })),
                    ]}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Grid de Categorias */}
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-10 flex-1 space-y-8">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <div key={n} className="h-32 rounded-2xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          ) : displayedCategories.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800">
                Nenhuma categoria encontrada para os filtros atuais.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  updateUrlFilter('ALL', 'ALL');
                }}
                className="text-xs font-bold text-[#9b111e] hover:underline cursor-pointer"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {displayedCategories.map((cat) => (
                  <div
                    key={cat.id}
                    className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-lg hover:border-[#9b111e] transition-all flex flex-col"
                  >
                    {cat.coverImageUrl && (
                      <div className="relative h-36 w-full bg-white overflow-hidden border-b border-slate-100">
                        <img
                          src={cat.coverImageUrl}
                          alt={cat.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                    )}

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        {!cat.coverImageUrl && (
                          <div className="w-11 h-11 shrink-0 rounded-xl bg-rose-50 border border-rose-200/70 flex items-center justify-center">
                            <Layers className="w-5 h-5 text-[#9b111e]" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            {cat.departmentName && (
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#9b111e] truncate">
                                {cat.departmentName}
                              </span>
                            )}
                            {cat.code && (
                              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                {cat.code}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-[#9b111e] transition-colors">
                            {cat.name}
                          </h3>
                          {cat.description && (
                            <p className="text-xs text-slate-500 line-clamp-2">
                              {cat.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <Link
                          href={`/categorias/${encodeURIComponent(cat.slug)}`}
                          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#9b111e] hover:text-[#9b111e]"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          Ver produtos & filtros
                        </Link>
                        <Link
                          href={`/categorias/${encodeURIComponent(cat.slug)}`}
                          className="p-1.5 rounded-lg bg-slate-50 group-hover:bg-[#9b111e] group-hover:text-white text-slate-500 transition-colors"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {hasMore && (
                <div className="flex justify-center pt-4">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 24)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-zinc-100 text-[#9b111e] text-xs font-extrabold tracking-wide shadow-md transition-colors cursor-pointer"
                  >
                    <span>
                      Carregar mais categorias ({displayedCategories.length} de{' '}
                      {filteredCategories.length})
                    </span>
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}

export default function CategoriasPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
          Carregando categorias...
        </div>
      }
    >
      <CategoriasPageContent />
    </Suspense>
  );
}
