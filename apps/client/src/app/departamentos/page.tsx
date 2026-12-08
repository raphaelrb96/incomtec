'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  CircuitBoard,
  Cpu,
  FolderTree,
  Layers,
  LayoutGrid,
  Search,
  SlidersHorizontal,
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
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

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
        <section className="bg-[#fafaf9] text-zinc-900 border-b border-[#9b111e]/20 relative overflow-hidden">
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
            <nav className="flex items-center gap-2 text-xs text-zinc-600">
              <Link href="/" className="hover:text-[#9b111e] transition-colors">
                Início
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
              <span className="text-[#9b111e] font-semibold">Departamentos</span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#9b111e]">
                  <FolderTree className="w-3.5 h-3.5" />
                  Estrutura Completa do Catálogo
                </span>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                  Todos os Departamentos Industriais
                </h1>
                <p className="text-sm text-zinc-700">
                  Navegue pelos nossos {departments.length} departamentos divididos por seção técnica, agrupando mais de {totalCategories} categorias especializadas.
                </p>
              </div>

              {/* Navegação cruzada coerente */}
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href="/categorias"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-rose-50 border border-zinc-300 hover:border-[#9b111e]/40 text-xs font-bold text-zinc-800 shadow-sm transition"
                >
                  <Layers className="w-4 h-4 text-[#9b111e]" />
                  Explorar Categorias ({totalCategories})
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

        {/* Barra de Filtros por Seção + Busca */}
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
                {(search || selectedSection !== 'ALL') && (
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
              } flex-col md:items-start justify-between gap-3`}
            >
              <div className="relative w-full md:w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar departamento..."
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

              <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedSection('ALL')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${selectedSection === 'ALL'
                  ? 'bg-white text-[#9b111e] border-zinc-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#9b111e]'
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
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${selectedSection === sec.label
                      ? 'bg-white text-[#9b111e] border-zinc-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#9b111e]'
                      }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {sec.label} ({sec.count})
                  </button>
                );
              })}
              </div>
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
                className="text-xs font-bold text-[#9b111e] hover:underline cursor-pointer"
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
                      <div className="w-8 h-8 rounded-xl bg-white text-[#9b111e] flex items-center justify-center">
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
                      className="text-xs font-bold text-[#9b111e] hover:text-[#9b111e] inline-flex items-center gap-1"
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
                        className="group bg-white rounded-2xl overflow-hidden border border-[#9b111e]/25 shadow-[0_6px_20px_rgba(155,17,30,0.10)] hover:shadow-[0_14px_32px_rgba(155,17,30,0.22)] hover:border-[#9b111e] hover:-translate-y-0.5 transition-all duration-300 flex flex-col"
                      >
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
                          <span className="absolute top-2.5 left-2.5 text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-md bg-white/95 text-[#9b111e] border border-rose-200/80 backdrop-blur-sm shadow-sm">
                            {dept.categoryCount} categorias
                          </span>
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between gap-2 bg-white">
                          <div className="space-y-1">
                            {dept.code && (
                              <span className="text-[10px] font-mono text-zinc-400 block">
                                {dept.code}
                              </span>
                            )}
                            <h3 className="text-base font-extrabold text-zinc-900 leading-snug line-clamp-2 group-hover:text-[#9b111e] transition-colors">
                              {dept.name}
                            </h3>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9b111e] pt-1">
                            Ver categorias do departamento
                            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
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
