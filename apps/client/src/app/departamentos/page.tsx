'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronRight,
  CircuitBoard,
  Cpu,
  FolderTree,
  Layers,
  LayoutGrid,
  Search,
  Award,
  X,
  Zap,
} from 'lucide-react';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';
import {
  getRealTaxonomy,
  normalizeSectionLabel,
  type RealDepartmentItem,
} from '@/lib/firestore/catalogService';

function getSectionIcon(label: string) {
  const lower = label.toLowerCase();
  if (lower.includes('eletrônic') || lower.includes('eletronic')) return CircuitBoard;
  if (lower.includes('automaç') || lower.includes('automac')) return Cpu;
  if (lower.includes('energia') || lower.includes('aciona')) return Zap;
  return Layers;
}

export default function DepartamentosPage() {
  const [departments, setDepartments] = useState<RealDepartmentItem[]>([]);
  const [totalCategories, setTotalCategories] = useState(0);
  const [selectedSection, setSelectedSection] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getRealTaxonomy()
      .then(({ departments: depts, categories: cats }) => {
        setDepartments(depts);
        setTotalCategories(cats.length);
      })
      .finally(() => setLoading(false));
  }, []);

  const sections = useMemo(() => {
    const map = new Map<string, number>();
    departments.forEach((d) => {
      const label = normalizeSectionLabel(d.sectionType);
      map.set(label, (map.get(label) ?? 0) + 1);
    });
    const priority = ['Automação Industrial', 'Componentes Eletrônicos'];
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => {
        const iA = priority.indexOf(a.label);
        const iB = priority.indexOf(b.label);
        if (iA !== -1 && iB !== -1) return iA - iB;
        if (iA !== -1) return -1;
        if (iB !== -1) return 1;
        return a.label.localeCompare(b.label, 'pt-BR');
      });
  }, [departments]);

  const filteredDepartments = useMemo(() => {
    const term = search.trim().toLowerCase();
    return departments.filter((dept) => {
      const secLabel = normalizeSectionLabel(dept.sectionType);
      if (selectedSection !== 'ALL' && secLabel !== selectedSection) return false;
      if (!term) return true;
      return (
        dept.name.toLowerCase().includes(term) ||
        (dept.code?.toLowerCase().includes(term) ?? false) ||
        secLabel.toLowerCase().includes(term)
      );
    });
  }, [departments, selectedSection, search]);

  const groupedVisible = useMemo(() => {
    const map = new Map<string, RealDepartmentItem[]>();
    filteredDepartments.forEach((dept) => {
      const label = normalizeSectionLabel(dept.sectionType);
      const list = map.get(label) ?? [];
      list.push(dept);
      map.set(label, list);
    });
    return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
  }, [filteredDepartments]);

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        {/* Banner Hero da Página */}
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
            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-xs text-zinc-400">
              <Link href="/" className="hover:text-amber-400 transition-colors">
                Início
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
              <span className="text-amber-400 font-semibold">Departamentos</span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-400">
                  <FolderTree className="w-3.5 h-3.5" />
                  Estrutura Completa do Catálogo
                </span>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                  Todos os Departamentos Industriais
                </h1>
                <p className="text-sm text-zinc-300">
                  Navegue pelos nossos {departments.length} departamentos divididos por seção técnica, agrupando mais de {totalCategories} categorias especializadas.
                </p>
              </div>

              {/* Navegação cruzada coerente */}
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href="/categorias"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-bold text-white transition"
                >
                  <Layers className="w-4 h-4 text-amber-400" />
                  Explorar Categorias ({totalCategories})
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

        {/* Barra de Filtros por Seção + Busca */}
        <section className="bg-white border-b border-slate-200 sticky top-[112px] z-30 shadow-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedSection('ALL')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  selectedSection === 'ALL'
                    ? 'bg-zinc-900 text-amber-400 border-zinc-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-amber-400'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Todas as Seções ({departments.length})
              </button>

              {sections.map((sec) => {
                const Icon = getSectionIcon(sec.label);
                return (
                  <button
                    key={sec.label}
                    type="button"
                    onClick={() => setSelectedSection(sec.label)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      selectedSection === sec.label
                        ? 'bg-zinc-900 text-amber-400 border-zinc-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-amber-400'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {sec.label} ({sec.count})
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar departamento..."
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

        {/* Listagem Agrupada por Seção */}
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-10 flex-1 space-y-12">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="aspect-[16/10] rounded-2xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          ) : groupedVisible.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800">
                Nenhum departamento encontrado para o filtro aplicado.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedSection('ALL');
                  setSearch('');
                }}
                className="text-xs font-bold text-amber-600 hover:underline cursor-pointer"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            groupedVisible.map((group) => {
              const GroupIcon = getSectionIcon(group.label);
              return (
                <section key={group.label} className="space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-zinc-900 text-amber-400 flex items-center justify-center">
                        <GroupIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-lg sm:text-xl font-black text-slate-900">
                          {group.label}
                        </h2>
                        <p className="text-xs text-slate-500">
                          {group.items.length} departamentos nesta seção
                        </p>
                      </div>
                    </div>
                    <Link
                      href={`/categorias?secao=${encodeURIComponent(group.label)}`}
                      className="text-xs font-bold text-amber-600 hover:text-amber-700 inline-flex items-center gap-1"
                    >
                      Ver categorias desta seção
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {group.items.map((dept) => (
                      <Link
                        key={dept.id}
                        href={`/categorias?departamento=${encodeURIComponent(dept.slug)}`}
                        className="group relative rounded-2xl overflow-hidden aspect-[16/10] border border-slate-200/80 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between p-4"
                      >
                        {dept.coverImageUrl ? (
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
                              className="absolute inset-0 opacity-15"
                              style={{
                                backgroundImage:
                                  'linear-gradient(to right, rgba(251, 191, 36, 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(251, 191, 36, 0.5) 1px, transparent 1px)',
                                backgroundSize: '24px 24px',
                              }}
                            />
                          </>
                        )}

                        <div className="relative flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-md bg-zinc-950/75 text-amber-300 border border-amber-400/25 backdrop-blur-md">
                            {dept.categoryCount} categorias
                          </span>
                          {dept.code && (
                            <span className="text-[10px] font-mono text-zinc-400">
                              {dept.code}
                            </span>
                          )}
                        </div>

                        <div className="relative space-y-1">
                          <h3 className="text-base font-extrabold text-white leading-snug line-clamp-2 group-hover:text-amber-300 transition-colors">
                            {dept.name}
                          </h3>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400">
                            Ver categorias do departamento
                            <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
