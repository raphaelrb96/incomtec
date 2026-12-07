'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  ShoppingCart,
  Heart,
  User,
  FileText,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  Wallet,
  Package,
  Layers,
  ArrowLeft,
  ArrowRight,
  X,
  Award,
  Cpu,
  CircuitBoard,
  Zap,
  ShieldCheck,
} from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { useAuth } from '@/contexts/AuthContext';
import { useCommerce } from '@/contexts/CommerceContext';
import {
  getRealBrands,
  getRealTaxonomy,
  normalizeSectionLabel,
  type RealBrandItem,
  type RealDepartmentItem,
} from '@/lib/firestore/catalogService';
import { DynamicTopbar } from './DynamicTopbar';
import { BrandLogo } from './BrandLogo';

type ActiveDropdown = 'departments' | 'brands' | null;

function getSectionIcon(sectionLabel: string) {
  const lower = sectionLabel.toLowerCase();
  if (lower.includes('eletrônic') || lower.includes('eletronic')) {
    return CircuitBoard;
  }
  if (lower.includes('automaç') || lower.includes('automac')) {
    return Cpu;
  }
  if (lower.includes('energia') || lower.includes('aciona')) {
    return Zap;
  }
  return Layers;
}

export function DynamicHeader() {
  const router = useRouter();
  const { config, isPreviewDraft } = useSiteConfig();
  const { firebaseUser, profile, openAuthModal } = useAuth();
  const { cartCount, favoritesCount, openCartDrawer, openFavoritesDrawer } = useCommerce();
  const { header, theme, partnerBrands } = config;
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDropdown, setActiveDropdown] = useState<ActiveDropdown>(null);
  const [selectedSection, setSelectedSection] = useState<string>('ALL');
  const [mobileDeptStep, setMobileDeptStep] = useState<'sections' | 'departments'>('sections');
  const [brandSearch, setBrandSearch] = useState('');
  const [departments, setDepartments] = useState<RealDepartmentItem[]>([]);
  const [realBrands, setRealBrands] = useState<RealBrandItem[]>([]);

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setActiveDropdown(null);
    router.push(trimmed ? `/pesquisa?q=${encodeURIComponent(trimmed)}` : '/pesquisa');
  };

  useEffect(() => {
    getRealTaxonomy().then(({ departments: depts }) => {
      setDepartments(depts);
    });
    getRealBrands().then(setRealBrands);
  }, []);

  // Agrupa os departamentos dinamicamente por sectionType normalizado
  const sectionsGrouped = useMemo(() => {
    const map = new Map<string, RealDepartmentItem[]>();
    departments.forEach((dept) => {
      const label = normalizeSectionLabel(dept.sectionType);
      const list = map.get(label) ?? [];
      list.push(dept);
      map.set(label, list);
    });

    // Ordena priorizando Automação Industrial e Componentes Eletrônicos primeiro
    const priority = ['Automação Industrial', 'Componentes Eletrônicos'];
    return Array.from(map.entries())
      .map(([label, items]) => ({
        label,
        items: items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
      }))
      .sort((a, b) => {
        const idxA = priority.indexOf(a.label);
        const idxB = priority.indexOf(b.label);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a.label.localeCompare(b.label, 'pt-BR');
      });
  }, [departments]);

  const brandsList: RealBrandItem[] = useMemo(() => {
    if (realBrands.length > 0) return realBrands;
    return partnerBrands.brands.map((b, idx) => ({
      id: `cfg-brand-${idx}`,
      name: b.name,
      slug: b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      logoUrl: b.logoUrl,
    }));
  }, [realBrands, partnerBrands.brands]);

  const filteredBrands = useMemo(() => {
    const term = brandSearch.trim().toLowerCase();
    if (!term) return brandsList;
    return brandsList.filter((b) => b.name.toLowerCase().includes(term));
  }, [brandsList, brandSearch]);

  const visibleSections =
    selectedSection === 'ALL'
      ? sectionsGrouped
      : sectionsGrouped.filter((s) => s.label === selectedSection);

  const showDeptBar = header.showDepartmentBar !== false;

  const toggleDropdown = (target: Exclude<ActiveDropdown, null>) => {
    setActiveDropdown((prev) => {
      const next = prev === target ? null : target;
      if (next === 'departments') {
        setMobileDeptStep('sections');
      }
      return next;
    });
  };

  useEffect(() => {
    if (!activeDropdown) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDropdown(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeDropdown]);

  return (
    <>
    <header
      className={`w-full border-b border-zinc-200 bg-white/95 text-zinc-900 z-50 backdrop-blur-md shadow-sm ${
        header.isSticky ? 'sticky top-0' : 'relative'
      }`}
    >
      {isPreviewDraft && (
        <div
          style={{ backgroundColor: theme.goldPrimary }}
          className="text-white text-[11px] font-extrabold tracking-wide text-center py-1 px-4"
        >
          MODO PREVIEW (RASCUNHO) — Alterações sincronizadas em tempo real com o Admin
        </div>
      )}

      <DynamicTopbar />

      {/* Barra Principal */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 shrink-0 group">
          <img
            src="/incomtec-logo.svg"
            alt={header.logoText || 'INCOMTEC'}
            className="w-10 h-10 rounded-xl shadow-md shadow-rose-900/15 ring-1 ring-rose-200 group-hover:scale-105 transition-transform object-cover"
          />
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-lg sm:text-xl font-black text-[#9b111e] tracking-tight">
                {header.logoText}
              </span>
              {header.logoBadgeText && header.logoBadgeText !== 'B2B HEAVY-DUTY' && (
                <span className="hidden sm:inline-block text-[9px] px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-[#9b111e] font-bold uppercase tracking-widest font-mono">
                  {header.logoBadgeText}
                </span>
              )}
            </div>
            <p className="text-[10px] text-zinc-600 font-medium tracking-wider uppercase">
              {header.logoSubtitle === 'Automação & Peças Industriais' ||
              header.logoSubtitle === 'Soluções Corporativas & Tecnologia'
                ? 'Soluções Corporativas'
                : header.logoSubtitle}
            </p>
          </div>
        </Link>

        {header.showSearchBar && (
          <div className="flex-1 max-w-2xl hidden md:block">
            <form
              onSubmit={handleGlobalSearchSubmit}
              className="relative flex items-center group"
            >
              <Search className="w-4 h-4 text-zinc-600 group-focus-within:text-[#9b111e] absolute left-3.5 transition-colors pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={header.searchPlaceholder}
                className="w-full pl-10 pr-28 py-2.5 text-xs sm:text-sm bg-zinc-50 hover:bg-white focus:bg-white border border-zinc-300 focus:border-[#9b111e] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9b111e]/20 text-zinc-900 placeholder:text-zinc-500 transition-all"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1.5 bottom-1.5 px-4 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold tracking-wide transition cursor-pointer"
              >
                Buscar
              </button>
            </form>
          </div>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2">
          {header.showQuoteButton && (
            <Link
              href="/cotacoes/nova"
              className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#9b111e]/35 text-[#9b111e] bg-rose-50 hover:bg-rose-100/70 text-xs font-bold transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{header.quoteButtonLabel}</span>
            </Link>
          )}

          {header.showFavoritesIcon && (
            <button
              type="button"
              onClick={openFavoritesDrawer}
              title="Favoritos Rápidos"
              className="p-2.5 text-zinc-600 hover:text-[#9b111e] hover:bg-white/[0.06] rounded-xl transition-colors relative cursor-pointer"
            >
              <Heart className="w-4.5 h-4.5" />
              {favoritesCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-rose-500 text-white rounded-full text-[9px] font-black flex items-center justify-center">
                  {favoritesCount}
                </span>
              )}
            </button>
          )}

          {header.showCartIcon && (
            <button
              type="button"
              onClick={openCartDrawer}
              title="Carrinho Rápido"
              className="p-2.5 text-zinc-600 hover:text-[#9b111e] hover:bg-white/[0.06] rounded-xl transition-colors relative cursor-pointer"
            >
              <ShoppingCart className="w-4.5 h-4.5" />
              <span
                style={{ backgroundColor: theme.goldPrimary }}
                className="absolute top-1 right-1 w-4 h-4 text-white rounded-full text-[9px] font-black flex items-center justify-center"
              >
                {cartCount}
              </span>
            </button>
          )}

          <div className="h-5 w-px bg-zinc-200 mx-1 hidden sm:block" />

          {firebaseUser ? (
            <Link
              href="/perfil"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#9b111e]/15 hover:bg-[#9b111e]/25 border border-[#9b111e]/35 text-[#9b111e] text-xs font-bold transition-colors"
            >
              <User className="w-3.5 h-3.5 text-[#9b111e]" />
              <span className="hidden sm:inline max-w-[110px] truncate">
                {profile?.displayName?.split(' ')[0] || 'Meu Perfil'}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-rose-50 border border-zinc-200 hover:border-[#9b111e]/35 text-zinc-900 text-xs font-bold transition-colors cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-[#9b111e]" />
              <span className="hidden sm:inline">Entrar</span>
            </button>
          )}
        </div>
      </div>

      {/* Input de Pesquisa Mobile (visível apenas em mobile, abaixo do header e acima dos menus) */}
      {header.showSearchBar && (
        <div className="md:hidden px-3 pb-3 pt-0.5">
          <form
            onSubmit={handleGlobalSearchSubmit}
            className="relative flex items-center"
          >
            <Search className="w-4 h-4 text-zinc-600 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar produto, MPN, SKU ou marca..."
              className="w-full pl-9 pr-20 py-2 text-xs bg-zinc-50 focus:bg-white border border-zinc-300 focus:border-[#9b111e] rounded-xl focus:outline-none text-zinc-900 placeholder:text-zinc-500"
            />
            <button
              type="submit"
              className="absolute right-1 top-1 bottom-1 px-3 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-[11px] font-extrabold cursor-pointer transition"
            >
              Buscar
            </button>
          </form>
        </div>
      )}

      {/* Barra Secundária: Todos os Departamentos + Todas as Marcas + Links do Portal */}
      {showDeptBar && (
        <div className="bg-[#fafaf9] border-t border-zinc-200 relative">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-11 flex items-center justify-between gap-2 sm:gap-4">
            {/* Botões de Ação Principais do Catálogo */}
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
              <button
                type="button"
                onClick={() => toggleDropdown('departments')}
                className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeDropdown === 'departments'
                    ? 'bg-rose-50 text-[#9b111e] ring-1 ring-[#9b111e]/35'
                    : 'text-[#9b111e] hover:bg-rose-50/70'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Departamentos</span>
                <span className="hidden sm:inline">
                  Todos os Departamentos {departments.length > 0 ? `(${departments.length})` : ''}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    activeDropdown === 'departments' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <span className="h-4 w-px bg-zinc-200 shrink-0" />

              <button
                type="button"
                onClick={() => toggleDropdown('brands')}
                className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeDropdown === 'brands'
                    ? 'bg-rose-50 text-[#9b111e] ring-1 ring-[#9b111e]/35'
                    : 'text-zinc-800 hover:text-[#9b111e] hover:bg-rose-50/70'
                }`}
              >
                <Award className="w-3.5 h-3.5 text-[#9b111e] shrink-0" />
                <span className="sm:hidden">Marcas</span>
                <span className="hidden sm:inline">
                  Todas as Marcas {brandsList.length > 0 ? `(${brandsList.length})` : ''}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    activeDropdown === 'brands' ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {/* Links do Portal do Comprador */}
            <div className="flex items-center gap-2.5 sm:gap-4 text-[11px] font-semibold text-zinc-600 shrink-0">
              <Link
                href="/cotacoes"
                title="Minhas Cotações"
                className="hover:text-[#9b111e] inline-flex items-center gap-1 transition-colors p-1 sm:p-0"
              >
                <FileText className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Cotações</span>
              </Link>
              <Link
                href="/carteira"
                title="Carteira Digital"
                className="hover:text-[#9b111e] inline-flex items-center gap-1 transition-colors p-1 sm:p-0"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Carteira</span>
              </Link>
              <Link
                href="/pedidos"
                title="Meus Pedidos"
                className="hover:text-[#9b111e] inline-flex items-center gap-1 transition-colors p-1 sm:p-0"
              >
                <Package className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Pedidos</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>

    {/* GAVETA IMERSIVA FULLSCREEN (SOBE DE BAIXO PARA CIMA) - DEPARTAMENTOS */}
    {activeDropdown === 'departments' && (
            <div className="fixed inset-0 z-[100] bg-white text-zinc-900 flex flex-col animate-drawer-slide-up">
              {/* Topbar fixa da Gaveta */}
              <div className="border-b border-zinc-200 bg-white shrink-0">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-black uppercase tracking-widest text-[#9b111e] flex items-center gap-2">
                      <LayoutGrid className="w-4 h-4 shrink-0" />
                      Departamentos do Catálogo ({departments.length})
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                      Navegue por seção industrial para encontrar a linha exata de produtos
                    </p>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <Link
                      href="/departamentos"
                      onClick={() => setActiveDropdown(null)}
                      className="hidden sm:inline-flex text-xs font-bold text-[#9b111e] hover:text-[#7d0d18] items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-rose-50 transition"
                    >
                      Página de Departamentos <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      href="/categorias"
                      onClick={() => setActiveDropdown(null)}
                      className="hidden md:inline-flex text-xs font-bold text-zinc-700 hover:text-[#9b111e] items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-zinc-100 transition"
                    >
                      Todas as Categorias <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveDropdown(null)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-[#9b111e] text-[#9b111e] hover:text-white border border-rose-200 text-xs font-bold transition cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      <span className="hidden sm:inline">Fechar</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Conteúdo da Gaveta */}
              <div className="flex-1 overflow-y-auto bg-[#fafaf9]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6">
                  {departments.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-12 text-center">
                      Carregando departamentos do Firestore...
                    </p>
                  ) : (
                    <>
                      {/* VERSÃO MOBILE: 2 ETAPAS (1: Seções -> 2: Departamentos) */}
                      <div className="md:hidden">
                        {mobileDeptStep === 'sections' ? (
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between px-1 pb-1">
                              <p className="text-[11px] font-extrabold uppercase tracking-widest text-zinc-500">
                                Etapa 1 de 2 · Escolha uma Seção ({sectionsGrouped.length})
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSection('ALL');
                                setMobileDeptStep('departments');
                              }}
                              className="w-full flex items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-zinc-200 hover:border-[#9b111e] shadow-sm text-left transition cursor-pointer"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                                  <LayoutGrid className="w-5 h-5 text-[#9b111e]" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-zinc-900 truncate">
                                    Todas as Seções
                                  </p>
                                  <p className="text-[11px] text-zinc-500">
                                    Ver todos os {departments.length} departamentos
                                  </p>
                                </div>
                              </div>
                              <ChevronRight className="w-4 h-4 text-[#9b111e] shrink-0" />
                            </button>

                            {sectionsGrouped.map((sec) => {
                              const Icon = getSectionIcon(sec.label);
                              return (
                                <button
                                  key={sec.label}
                                  type="button"
                                  onClick={() => {
                                    setSelectedSection(sec.label);
                                    setMobileDeptStep('departments');
                                  }}
                                  className="w-full flex items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-zinc-200 hover:border-[#9b111e] shadow-sm text-left transition cursor-pointer"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                                      <Icon className="w-5 h-5 text-[#9b111e]" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-sm font-bold text-zinc-900 truncate">
                                        {sec.label}
                                      </p>
                                      <p className="text-[11px] text-zinc-500">
                                        {sec.items.length} departamentos
                                      </p>
                                    </div>
                                  </div>
                                  <ChevronRight className="w-4 h-4 text-[#9b111e] shrink-0" />
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-200">
                              <button
                                type="button"
                                onClick={() => setMobileDeptStep('sections')}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-zinc-200 hover:border-[#9b111e] text-xs font-bold text-[#9b111e] shadow-sm cursor-pointer transition"
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
                                Voltar para Seções
                              </button>
                              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 truncate">
                                {selectedSection === 'ALL' ? 'Todas as Seções' : selectedSection}
                              </span>
                            </div>

                            <div className="space-y-5">
                              {visibleSections.map((sec) => {
                                const SecIcon = getSectionIcon(sec.label);
                                return (
                                  <div key={sec.label} className="space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2">
                                        <SecIcon className="w-4 h-4 text-[#9b111e]" />
                                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-900">
                                          {sec.label}
                                        </h3>
                                      </div>
                                      <span className="text-[11px] font-mono text-zinc-500">
                                        {sec.items.length}
                                      </span>
                                    </div>

                                    <div className="grid grid-cols-1 gap-2">
                                      {sec.items.map((dept) => (
                                        <Link
                                          key={dept.id}
                                          href={`/categorias?departamento=${encodeURIComponent(dept.slug)}`}
                                          onClick={() => setActiveDropdown(null)}
                                          className="group flex items-center gap-3 p-3 rounded-xl bg-white hover:bg-rose-50/60 border border-zinc-200 hover:border-[#9b111e]/50 shadow-sm transition-all"
                                        >
                                          <div className="w-11 h-11 rounded-lg bg-zinc-50 border border-zinc-200 overflow-hidden shrink-0 flex items-center justify-center">
                                            {dept.coverImageUrl ? (
                                              <img
                                                src={dept.coverImageUrl}
                                                alt={dept.name}
                                                className="w-full h-full object-cover"
                                              />
                                            ) : (
                                              <Layers className="w-4 h-4 text-[#9b111e]" />
                                            )}
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <p className="text-xs font-bold text-zinc-900 group-hover:text-[#9b111e] truncate">
                                              {dept.name}
                                            </p>
                                            <p className="text-[10px] text-zinc-500">
                                              {dept.categoryCount} categorias
                                            </p>
                                          </div>
                                          <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-[#9b111e] shrink-0" />
                                        </Link>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* VERSÃO DESKTOP: SIDEBAR DE SEÇÕES + GRID DE DEPARTAMENTOS */}
                      <div className="hidden md:grid md:grid-cols-12 gap-6">
                        <div className="md:col-span-4 lg:col-span-3 space-y-2">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 px-2 pb-1">
                            Seções ({sectionsGrouped.length})
                          </p>

                          <div className="space-y-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedSection('ALL')}
                              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-left text-xs font-bold transition-all cursor-pointer border ${
                                selectedSection === 'ALL'
                                  ? 'bg-[#9b111e] text-white border-[#9b111e] shadow-sm'
                                  : 'bg-white text-zinc-700 border-zinc-200 hover:border-[#9b111e]/40 hover:text-[#9b111e]'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2.5 truncate">
                                <LayoutGrid
                                  className={`w-4 h-4 shrink-0 ${
                                    selectedSection === 'ALL' ? 'text-white' : 'text-[#9b111e]'
                                  }`}
                                />
                                <span className="truncate">Todas as Seções</span>
                              </span>
                              <span
                                className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                                  selectedSection === 'ALL'
                                    ? 'bg-white/20 text-white'
                                    : 'bg-zinc-100 text-zinc-600'
                                }`}
                              >
                                {departments.length}
                              </span>
                            </button>

                            {sectionsGrouped.map((sec) => {
                              const Icon = getSectionIcon(sec.label);
                              const isCurrent = selectedSection === sec.label;
                              return (
                                <button
                                  key={sec.label}
                                  type="button"
                                  onClick={() => setSelectedSection(sec.label)}
                                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-left text-xs font-bold transition-all cursor-pointer border ${
                                    isCurrent
                                      ? 'bg-[#9b111e] text-white border-[#9b111e] shadow-sm'
                                      : 'bg-white text-zinc-700 border-zinc-200 hover:border-[#9b111e]/40 hover:text-[#9b111e]'
                                  }`}
                                >
                                  <span className="inline-flex items-center gap-2.5 truncate">
                                    <Icon
                                      className={`w-4 h-4 shrink-0 ${
                                        isCurrent ? 'text-white' : 'text-[#9b111e]'
                                      }`}
                                    />
                                    <span className="truncate">{sec.label}</span>
                                  </span>
                                  <span
                                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                                      isCurrent
                                        ? 'bg-white/20 text-white'
                                        : 'bg-zinc-100 text-zinc-600'
                                    }`}
                                  >
                                    {sec.items.length}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="md:col-span-8 lg:col-span-9 space-y-6">
                          {visibleSections.map((sec) => {
                            const SecIcon = getSectionIcon(sec.label);
                            return (
                              <div key={sec.label} className="space-y-3">
                                <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-200">
                                  <div className="flex items-center gap-2">
                                    <div className="w-7 h-7 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center">
                                      <SecIcon className="w-4 h-4 text-[#9b111e]" />
                                    </div>
                                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-900">
                                      {sec.label}
                                    </h3>
                                  </div>
                                  <span className="text-[11px] font-mono text-zinc-500">
                                    {sec.items.length} departamentos
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                                  {sec.items.map((dept) => (
                                    <Link
                                      key={dept.id}
                                      href={`/categorias?departamento=${encodeURIComponent(dept.slug)}`}
                                      onClick={() => setActiveDropdown(null)}
                                      className="group flex items-center gap-3 p-3 rounded-xl bg-white hover:bg-rose-50/50 border border-zinc-200 hover:border-[#9b111e]/50 shadow-sm transition-all"
                                    >
                                      <div className="w-11 h-11 rounded-lg bg-zinc-50 border border-zinc-200 overflow-hidden shrink-0 flex items-center justify-center">
                                        {dept.coverImageUrl ? (
                                          <img
                                            src={dept.coverImageUrl}
                                            alt={dept.name}
                                            className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                                          />
                                        ) : (
                                          <Layers className="w-4 h-4 text-[#9b111e]" />
                                        )}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs font-bold text-zinc-900 group-hover:text-[#9b111e] truncate">
                                          {dept.name}
                                        </p>
                                        <p className="text-[10px] text-zinc-500">
                                          {dept.categoryCount} categorias
                                        </p>
                                      </div>
                                      <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-[#9b111e] shrink-0" />
                                    </Link>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* GAVETA IMERSIVA FULLSCREEN (SOBE DE BAIXO PARA CIMA) - MARCAS */}
          {activeDropdown === 'brands' && (
            <div className="fixed inset-0 z-[100] bg-white text-zinc-900 flex flex-col animate-drawer-slide-up">
              <div className="border-b border-zinc-200 bg-white shrink-0">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs sm:text-sm font-black uppercase tracking-widest text-[#9b111e] flex items-center gap-2">
                      <Award className="w-4 h-4 shrink-0" />
                      Todas as Marcas & Fabricantes ({brandsList.length})
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Fabricantes homologados com procedência garantida e suporte técnico
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap">
                    <Link
                      href="/marcas"
                      onClick={() => setActiveDropdown(null)}
                      className="text-xs font-bold text-[#9b111e] hover:text-[#7d0d18] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-rose-50 transition shrink-0"
                    >
                      Diretório A–Z <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <div className="relative flex-1 sm:w-56">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={brandSearch}
                        onChange={(e) => setBrandSearch(e.target.value)}
                        placeholder="Filtrar marca..."
                        className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-50 border border-zinc-300 text-xs text-zinc-900 placeholder:text-zinc-500 focus:outline-none focus:bg-white focus:border-[#9b111e]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveDropdown(null)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-[#9b111e] text-[#9b111e] hover:text-white border border-rose-200 text-xs font-bold transition cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                      <span className="hidden sm:inline">Fechar</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto bg-[#fafaf9]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
                  {filteredBrands.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-12 text-center">
                      Nenhuma marca encontrada para &ldquo;{brandSearch}&rdquo;.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                      {filteredBrands.map((brand) => (
                        <Link
                          key={brand.id}
                          href={`/cotacoes/nova?marca=${encodeURIComponent(brand.name)}`}
                          onClick={() => setActiveDropdown(null)}
                          className="group p-3 rounded-2xl bg-white hover:bg-rose-50/40 border border-zinc-200 hover:border-[#9b111e]/50 shadow-sm transition-all flex flex-col items-center justify-between text-center gap-2.5"
                        >
                          <BrandLogo name={brand.name} logoUrl={brand.logoUrl} size="sm" />
                          <div className="w-full space-y-0.5">
                            <span className="block text-[11px] font-bold tracking-wide text-zinc-900 group-hover:text-[#9b111e] truncate">
                              {brand.name}
                            </span>
                            {brand.isAuthorizedDistributor && (
                              <span className="inline-flex items-center justify-center gap-1 text-[9px] font-semibold text-emerald-700">
                                <ShieldCheck className="w-3 h-3" /> Autorizado
                              </span>
                            )}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
    </>
  );
}
