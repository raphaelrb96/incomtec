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
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#9b111e]">
              <FolderTree className="w-3.5 h-3.5" />
              Navegação por Setor
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
              Departamentos
            </h2>
          </div>

          <Link
            href="/departamentos"
            className="text-xs sm:text-sm font-bold text-[#9b111e] hover:text-[#9b111e] inline-flex items-center gap-1.5 shrink-0"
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
                  className="group bg-white rounded-2xl overflow-hidden text-left transition-all duration-300 border border-[#9b111e]/25 shadow-[0_6px_20px_rgba(155,17,30,0.10)] hover:shadow-[0_14px_32px_rgba(155,17,30,0.22)] hover:border-[#9b111e] hover:-translate-y-0.5 flex flex-col"
                >
                  {showDeptCovers && (
                    <div className="relative h-36 w-full bg-rose-100/60 overflow-hidden border-b border-rose-100">
                      {dept.coverImageUrl ? (
                        <>
                          <img
                            src={dept.coverImageUrl}
                            alt={dept.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#9b111e]/22 via-transparent to-transparent pointer-events-none" />
                        </>
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-rose-100/80 via-rose-50/50 to-white flex items-center justify-center">
                          <FolderTree className="w-9 h-9 text-[#9b111e]/45" />
                        </div>
                      )}
                      <span className="absolute top-2.5 left-2.5 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-white/95 backdrop-blur-sm border border-rose-200/80 text-[#9b111e] shadow-sm">
                        {dept.categoryCount} categorias
                      </span>
                    </div>
                  )}

                  <div className="p-4 flex-1 flex flex-col justify-between gap-2 bg-white">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        {!showDeptCovers && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200/80 text-[#9b111e]">
                            {dept.categoryCount} categorias
                          </span>
                        )}
                        {dept.code && (
                          <span className="text-[10px] font-mono text-zinc-400">
                            {dept.code}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-zinc-900 leading-snug line-clamp-2 group-hover:text-[#9b111e] transition-colors">
                        {dept.name}
                      </h3>
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9b111e] pt-1">
                      Explorar departamento
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            {departments.length > 16 && (
              <div className="flex justify-center pt-2">
                <Link
                  href="/departamentos"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-zinc-100 text-[#9b111e] text-xs font-extrabold tracking-wide shadow-md transition-colors"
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
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#9b111e]">
                <Layers className="w-3.5 h-3.5" />
                Catálogo Técnico
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
                Categorias
              </h2>
            </div>

            <Link
              href="/categorias"
              className="text-xs sm:text-sm font-bold text-[#9b111e] hover:text-[#9b111e] inline-flex items-center gap-1.5 shrink-0"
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
                className="group bg-white rounded-2xl border border-[#9b111e]/20 overflow-hidden shadow-[0_4px_16px_rgba(155,17,30,0.08)] hover:shadow-[0_12px_28px_rgba(155,17,30,0.20)] hover:border-[#9b111e] transition-all duration-200 flex flex-col"
              >
                {showCatCovers && cat.coverImageUrl && (
                  <div className="relative h-32 w-full bg-rose-50/50 overflow-hidden border-b border-rose-100">
                    <img
                      src={cat.coverImageUrl}
                      alt={cat.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#9b111e]/18 via-transparent to-transparent pointer-events-none" />
                  </div>
                )}

                <div className="p-4 flex-1 flex items-center gap-3">
                  {(!showCatCovers || !cat.coverImageUrl) && (
                    <div className="w-10 h-10 shrink-0 rounded-xl bg-rose-50 border border-rose-200/70 flex items-center justify-center">
                      <Layers className="w-4 h-4 text-[#9b111e]" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-0.5">
                    {cat.departmentName && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#9b111e] block truncate">
                        {cat.departmentName}
                      </span>
                    )}
                    <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-[#9b111e] transition-colors truncate">
                      {cat.name}
                    </h3>
                  </div>

                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#9b111e] group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              </Link>
            ))}
          </div>

          {categories.length > 16 && (
            <div className="flex justify-center pt-2">
              <Link
                href="/categorias"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-zinc-100 text-[#9b111e] text-xs font-extrabold tracking-wide shadow-md transition-colors"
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
