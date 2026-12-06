'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  FolderTree,
  Layers,
  Search,
  X,
  ChevronDown,
  Sparkles,
} from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import {
  getRealTaxonomy,
  type RealCategoryItem,
  type RealDepartmentItem,
} from '@/lib/firestore/catalogService';

export function DynamicCategoriesGrid() {
  const { config } = useSiteConfig();
  const { visualCategories, theme } = config;
  const [departments, setDepartments] = useState<RealDepartmentItem[]>([]);
  const [categories, setCategories] = useState<RealCategoryItem[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [categorySearch, setCategorySearch] = useState('');
  const [visibleCount, setVisibleCount] = useState<number>(
    visualCategories.initialVisibleCategories ?? 12
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setVisibleCount(visualCategories.initialVisibleCategories ?? 12);
  }, [visualCategories.initialVisibleCategories, selectedDeptId, categorySearch]);

  useEffect(() => {
    getRealTaxonomy()
      .then(({ departments: depts, categories: cats }) => {
        setDepartments(depts);
        setCategories(cats);
      })
      .finally(() => setLoading(false));
  }, []);

  const selectedDepartment = useMemo(
    () => departments.find((d) => d.id === selectedDeptId) ?? null,
    [departments, selectedDeptId]
  );

  const filteredCategories = useMemo(() => {
    const term = categorySearch.trim().toLowerCase();
    return categories.filter((c) => {
      if (selectedDeptId && c.departmentId !== selectedDeptId) return false;
      if (!term) return true;
      return (
        c.name.toLowerCase().includes(term) ||
        (c.departmentName?.toLowerCase().includes(term) ?? false) ||
        (c.code?.toLowerCase().includes(term) ?? false)
      );
    });
  }, [categories, selectedDeptId, categorySearch]);

  if (!visualCategories.isVisible) return null;
  if (!loading && departments.length === 0 && categories.length === 0) return null;

  const colsClass =
    visualCategories.columnsDesktop === 2
      ? 'lg:grid-cols-2'
      : visualCategories.columnsDesktop === 4
        ? 'lg:grid-cols-4'
        : 'lg:grid-cols-3';

  const showDeptCovers = visualCategories.showDepartmentCovers !== false;
  const showCatCovers = visualCategories.showCategoryCovers !== false;
  const showSearch = visualCategories.showCategorySearch !== false;

  const displayedCategories = filteredCategories.slice(0, visibleCount);
  const hasMore = filteredCategories.length > visibleCount;

  return (
    <section
      id="departamentos-catalogo"
      className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-14 space-y-14"
    >
      {/* BLOCO 1: DEPARTAMENTOS COM CARDS DE CAPA */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-600">
              <FolderTree className="w-3.5 h-3.5" />
              {visualCategories.eyebrowText}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
              {visualCategories.departmentsTitle || 'Departamentos Industriais'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {visualCategories.departmentsSubtitle ||
                `${departments.length} departamentos especializados com ${categories.length} categorias técnicas`}
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <Link
              href="/departamentos"
              className="text-xs sm:text-sm font-bold text-slate-700 hover:text-amber-700 inline-flex items-center gap-1"
            >
              Ver todos os departamentos
              <ArrowRight className="w-4 h-4" />
            </Link>
            <span className="h-3.5 w-px bg-slate-300 hidden sm:inline-block" />
            <Link
              href="/categorias"
              className="text-xs sm:text-sm font-bold text-amber-600 hover:text-amber-700 inline-flex items-center gap-1.5"
            >
              Explorar categorias
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div
                key={n}
                className="aspect-[16/10] rounded-2xl bg-slate-200/70 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {departments.map((dept) => {
              const isSelected = selectedDeptId === dept.id;
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() =>
                    setSelectedDeptId((prev) => (prev === dept.id ? null : dept.id))
                  }
                  className={`group relative rounded-2xl overflow-hidden text-left transition-all duration-300 cursor-pointer ${
                    showDeptCovers ? 'aspect-[16/10]' : 'min-h-[116px]'
                  } ${
                    isSelected
                      ? 'ring-2 ring-amber-500 ring-offset-2 shadow-xl scale-[1.01]'
                      : 'border border-slate-200/80 shadow-sm hover:shadow-xl hover:-translate-y-0.5'
                  }`}
                >
                  {/* Imagem de Capa ou Fundo Arquitetural Obsidian + Gold */}
                  {showDeptCovers && dept.coverImageUrl ? (
                    <>
                      <img
                        src={dept.coverImageUrl}
                        alt={dept.name}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/60 to-zinc-950/15" />
                    </>
                  ) : (
                    <>
                      <div
                        className="absolute inset-0 transition-opacity"
                        style={{
                          background: isSelected
                            ? 'linear-gradient(135deg, #18181b 0%, #27200e 100%)'
                            : 'linear-gradient(145deg, #18181b 0%, #09090b 100%)',
                        }}
                      />
                      <div
                        className="absolute inset-0 opacity-[0.12] group-hover:opacity-20 transition-opacity"
                        style={{
                          backgroundImage:
                            'linear-gradient(to right, rgba(251, 191, 36, 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(251, 191, 36, 0.5) 1px, transparent 1px)',
                          backgroundSize: '24px 24px',
                        }}
                      />
                      <div
                        className="absolute -right-8 -top-8 w-28 h-28 rounded-full blur-2xl opacity-25 group-hover:opacity-45 transition-opacity"
                        style={{ backgroundColor: theme.goldPrimary }}
                      />
                    </>
                  )}

                  {/* Conteúdo do Card */}
                  <div className="relative h-full p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md backdrop-blur-md border ${
                          isSelected
                            ? 'bg-amber-500 text-zinc-950 border-amber-400'
                            : 'bg-zinc-950/70 text-amber-300 border-amber-400/25'
                        }`}
                      >
                        {dept.categoryCount} categorias
                      </span>
                      {dept.code && (
                        <span className="text-[10px] font-mono text-zinc-400/90">
                          {dept.code}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-sm sm:text-base font-extrabold text-white leading-snug line-clamp-2 group-hover:text-amber-300 transition-colors">
                        {dept.name}
                      </h3>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400/90">
                        {isSelected ? 'Filtrando categorias' : 'Ver categorias'}
                        <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* BLOCO 2: EXPLORADOR DE CATEGORIAS COM CAPA + BUSCA INSTANTÂNEA */}
      <div className="space-y-6 pt-6 border-t border-slate-200/80">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {selectedDepartment
                  ? `Categorias de ${selectedDepartment.name}`
                  : visualCategories.title}
              </h3>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                {filteredCategories.length}
              </span>
            </div>

            {selectedDepartment && (
              <button
                type="button"
                onClick={() => setSelectedDeptId(null)}
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 hover:text-amber-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Mostrar categorias de todos os departamentos
              </button>
            )}
          </div>

          {showSearch && (
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                placeholder={`Filtrar entre ${categories.length} categorias...`}
                className="w-full pl-10 pr-9 py-2.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 shadow-sm"
              />
              {categorySearch && (
                <button
                  type="button"
                  onClick={() => setCategorySearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {displayedCategories.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
            <Sparkles className="w-6 h-6 text-amber-500 mx-auto" />
            <p className="text-sm font-bold text-slate-800">
              Nenhuma categoria encontrada para o filtro atual.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedDeptId(null);
                setCategorySearch('');
              }}
              className="text-xs font-bold text-amber-600 hover:underline cursor-pointer"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className={`grid grid-cols-1 sm:grid-cols-2 ${colsClass} gap-4`}>
              {displayedCategories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/categorias/${encodeURIComponent(cat.slug)}`}
                  className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-lg hover:border-amber-400 transition-all duration-200 flex flex-col"
                >
                  {showCatCovers && cat.coverImageUrl && (
                    <div className="relative h-36 w-full bg-zinc-900 overflow-hidden border-b border-slate-100">
                      <img
                        src={cat.coverImageUrl}
                        alt={cat.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                    </div>
                  )}

                  <div className="p-4 flex-1 flex items-center gap-3.5">
                    {(!showCatCovers || !cat.coverImageUrl) && (
                      <div className="w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br from-amber-50 to-amber-100/80 border border-amber-200/70 flex items-center justify-center">
                        <Layers className="w-5 h-5 text-amber-600" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-0.5">
                      {cat.departmentName && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block truncate">
                          {cat.departmentName}
                        </span>
                      )}
                      <h4 className="text-sm font-extrabold text-slate-900 group-hover:text-amber-700 transition-colors truncate">
                        {cat.name}
                      </h4>
                      {cat.description ? (
                        <p className="text-xs text-slate-500 line-clamp-1">{cat.description}</p>
                      ) : (
                        <p className="text-[11px] text-slate-400">
                          Solicitar cotação técnica ou consultar disponibilidade
                        </p>
                      )}
                    </div>

                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                </Link>
              ))}
            </div>

            {hasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 12)}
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
          </div>
        )}
      </div>
    </section>
  );
}
