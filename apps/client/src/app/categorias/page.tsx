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
  X,
} from 'lucide-react';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';
import {
  getRealTaxonomy,
  normalizeSectionLabel,
  type RealCategoryItem,
  type RealDepartmentItem,
} from '@/lib/firestore/catalogService';

function CategoriasPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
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
        <section className="bg-zinc-950 text-white border-b border-amber-500/20 relative overflow-hidden">
          {activeDepartment?.coverImageUrl && (
            <>
              <img
                src={activeDepartment.coverImageUrl}
                alt={activeDepartment.name}
                className="absolute inset-0 w-full h-full object-cover opacity-20"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-zinc-950 via-zinc-950/90 to-zinc-950/70" />
            </>
          )}
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-5">
            <nav className="flex items-center gap-2 text-xs text-zinc-400 flex-wrap">
              <Link href="/" className="hover:text-amber-400 transition-colors">
                Início
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
              <Link href="/departamentos" className="hover:text-amber-400 transition-colors">
                Departamentos
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
              {activeDepartment ? (
                <>
                  <button
                    type="button"
                    onClick={() => updateUrlFilter(selectedSection, 'ALL')}
                    className="hover:text-amber-400 transition-colors cursor-pointer"
                  >
                    Categorias
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
                  <span className="text-amber-400 font-semibold">{activeDepartment.name}</span>
                </>
              ) : (
                <span className="text-amber-400 font-semibold">Categorias</span>
              )}
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-400">
                  <Layers className="w-3.5 h-3.5" />
                  {activeDepartment
                    ? normalizeSectionLabel(activeDepartment.sectionType)
                    : 'Diretório Técnico de Categorias'}
                </span>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                  {activeDepartment ? activeDepartment.name : 'Todas as Categorias do Catálogo'}
                </h1>
                <p className="text-sm text-zinc-300">
                  {filteredCategories.length} categorias técnicas encontradas. Selecione qualquer categoria para solicitar cotação (RFQ) ou consultar disponibilidade.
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
                  href="/marcas"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold transition"
                >
                  <Award className="w-4 h-4" />
                  Ver Todas as Marcas
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Barra de Filtros: Seção + Departamento + Busca */}
        <section className="bg-white border-b border-slate-200 sticky top-[112px] z-30 shadow-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-3">
              <select
                value={selectedSection}
                onChange={(e) => updateUrlFilter(e.target.value, 'ALL')}
                className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">Todas as Seções</option>
                {sectionOptions.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <select
                value={selectedDeptSlug}
                onChange={(e) => updateUrlFilter(selectedSection, e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">
                  Todos os Departamentos ({departmentsInSection.length})
                </option>
                {departmentsInSection.map((dept) => (
                  <option key={dept.id} value={dept.slug}>
                    {dept.name} ({dept.categoryCount})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setVisibleCount(24);
                }}
                placeholder={`Buscar entre ${categories.length} categorias por nome ou código...`}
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
                className="text-xs font-bold text-amber-600 hover:underline cursor-pointer"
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
                    className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-lg hover:border-amber-400 transition-all flex flex-col"
                  >
                    {cat.coverImageUrl && (
                      <div className="relative h-36 w-full bg-zinc-900 overflow-hidden border-b border-slate-100">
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
                          <div className="w-11 h-11 shrink-0 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center">
                            <Layers className="w-5 h-5 text-amber-600" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            {cat.departmentName && (
                              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 truncate">
                                {cat.departmentName}
                              </span>
                            )}
                            {cat.code && (
                              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                {cat.code}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-amber-700 transition-colors">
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
                          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-600 hover:text-amber-700"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          Ver produtos & filtros
                        </Link>
                        <Link
                          href={`/categorias/${encodeURIComponent(cat.slug)}`}
                          className="p-1.5 rounded-lg bg-slate-50 group-hover:bg-amber-500 group-hover:text-zinc-950 text-slate-500 transition-colors"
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
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-amber-400 text-xs font-extrabold tracking-wide shadow-md transition-colors cursor-pointer"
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
