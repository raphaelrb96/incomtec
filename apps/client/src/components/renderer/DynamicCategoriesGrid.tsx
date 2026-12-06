'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FolderTree, Layers } from 'lucide-react';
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getRealTaxonomy()
      .then(({ departments: depts, categories: cats }) => {
        setDepartments(depts);
        setCategories(cats);
      })
      .finally(() => setLoading(false));
  }, []);

  // Exibe apenas departamentos marcados como destaque (isFeatured); fallback para os 16 mais recentes
  const recentDepartments = useMemo(() => {
    const featured = departments.filter((d) => d.isFeatured);
    const source = featured.length > 0 ? featured : departments;
    return [...source].sort((a, b) => b.sortTimestamp - a.sortTimestamp).slice(0, 16);
  }, [departments]);

  // Exibe apenas categorias marcadas como destaque (isFeatured); fallback para as 16 mais recentes
  const recentCategories = useMemo(() => {
    const featured = categories.filter((c) => c.isFeatured);
    const source = featured.length > 0 ? featured : categories;
    return [...source].sort((a, b) => b.sortTimestamp - a.sortTimestamp).slice(0, 16);
  }, [categories]);

  if (!visualCategories.isVisible) return null;
  if (!loading && departments.length === 0 && categories.length === 0) return null;

  const showDeptCovers = visualCategories.showDepartmentCovers !== false;
  const showCatCovers = visualCategories.showCategoryCovers !== false;

  return (
    <section
      id="departamentos-catalogo"
      className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-14 space-y-16"
    >
      {/* BLOCO 1: 16 DEPARTAMENTOS MAIS RECENTES */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-600">
              <FolderTree className="w-3.5 h-3.5" />
              Navegação por Setor
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
              Departamentos
            </h2>
          </div>

          <Link
            href="/departamentos"
            className="text-xs sm:text-sm font-bold text-amber-600 hover:text-amber-700 inline-flex items-center gap-1.5 shrink-0"
          >
            Ver todos os departamentos ({departments.length})
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div
                key={n}
                className="aspect-[16/10] rounded-2xl bg-slate-200/70 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {recentDepartments.map((dept) => (
                <Link
                  key={dept.id}
                  href={`/categorias?departamento=${encodeURIComponent(dept.slug)}`}
                  className={`group relative rounded-2xl overflow-hidden text-left transition-all duration-300 border border-slate-200/80 shadow-sm hover:shadow-xl hover:-translate-y-0.5 ${
                    showDeptCovers ? 'aspect-[16/10]' : 'min-h-[116px]'
                  }`}
                >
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
                        className="absolute inset-0"
                        style={{
                          background: 'linear-gradient(145deg, #18181b 0%, #09090b 100%)',
                        }}
                      />
                      <div
                        className="absolute -right-8 -top-8 w-28 h-28 rounded-full blur-2xl opacity-20 group-hover:opacity-40 transition-opacity"
                        style={{ backgroundColor: theme.goldPrimary }}
                      />
                    </>
                  )}

                  <div className="relative h-full p-4 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md backdrop-blur-md border bg-zinc-950/70 text-amber-300 border-amber-400/25">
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
                        Explorar departamento
                        <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {departments.length > 16 && (
              <div className="flex justify-center pt-2">
                <Link
                  href="/departamentos"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-amber-400 text-xs font-extrabold tracking-wide shadow-md transition-colors"
                >
                  <span>Ver todos os departamentos ({departments.length})</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </>
        )}
      </div>

      {/* BLOCO 2: 16 CATEGORIAS MAIS RECENTES */}
      {!loading && recentCategories.length > 0 && (
        <div className="space-y-6 pt-8 border-t border-slate-200/80">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-600">
                <Layers className="w-3.5 h-3.5" />
                Catálogo Técnico
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
                Categorias
              </h2>
            </div>

            <Link
              href="/categorias"
              className="text-xs sm:text-sm font-bold text-amber-600 hover:text-amber-700 inline-flex items-center gap-1.5 shrink-0"
            >
              Ver todas as categorias ({categories.length})
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentCategories.map((cat) => (
              <Link
                key={cat.id}
                href={`/categorias/${encodeURIComponent(cat.slug)}`}
                className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-lg hover:border-amber-400 transition-all duration-200 flex flex-col"
              >
                {showCatCovers && cat.coverImageUrl && (
                  <div className="relative h-32 w-full bg-zinc-900 overflow-hidden border-b border-slate-100">
                    <img
                      src={cat.coverImageUrl}
                      alt={cat.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                )}

                <div className="p-4 flex-1 flex items-center gap-3">
                  {(!showCatCovers || !cat.coverImageUrl) && (
                    <div className="w-10 h-10 shrink-0 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center">
                      <Layers className="w-4 h-4 text-amber-600" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-0.5">
                    {cat.departmentName && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block truncate">
                        {cat.departmentName}
                      </span>
                    )}
                    <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-amber-700 transition-colors truncate">
                      {cat.name}
                    </h3>
                  </div>

                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              </Link>
            ))}
          </div>

          {categories.length > 16 && (
            <div className="flex justify-center pt-2">
              <Link
                href="/categorias"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-amber-400 text-xs font-extrabold tracking-wide shadow-md transition-colors"
              >
                <span>Ver todas as categorias ({categories.length})</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
