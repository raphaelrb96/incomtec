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
  LayoutGrid,
  Wallet,
  Package,
  Layers,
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
    setActiveDropdown((prev) => (prev === target ? null : target));
  };

  return (
    <header
      style={{
        backgroundColor: header.bgColor,
        borderColor: header.accentBorderColor || 'rgba(245, 158, 11, 0.22)',
      }}
      className={`w-full border-b z-50 backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.35)] ${
        header.isSticky ? 'sticky top-0' : 'relative'
      }`}
    >
      {isPreviewDraft && (
        <div
          style={{ backgroundColor: theme.goldPrimary }}
          className="text-zinc-950 text-[11px] font-extrabold tracking-wide text-center py-1 px-4"
        >
          MODO PREVIEW (RASCUNHO) — Alterações sincronizadas em tempo real com o Admin
        </div>
      )}

      <DynamicTopbar />

      {/* Barra Principal */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 shrink-0 group">
          <div
            style={{
              background: `linear-gradient(135deg, ${theme.goldGradientFrom}, ${theme.goldPrimary}, ${theme.goldHover})`,
            }}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-950 font-black text-lg tracking-tighter shadow-lg shadow-amber-500/20 ring-1 ring-amber-300/40 group-hover:scale-105 transition-transform"
          >
            {header.logoText.slice(0, 2).toUpperCase()}
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-lg sm:text-xl font-black text-white tracking-tight">
                {header.logoText}
              </span>
              {header.logoBadgeText && header.logoBadgeText !== 'B2B HEAVY-DUTY' && (
                <span className="hidden sm:inline-block text-[9px] px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/30 text-amber-300 font-bold uppercase tracking-widest font-mono">
                  {header.logoBadgeText}
                </span>
              )}
            </div>
            <p className="text-[10px] text-zinc-400 font-medium tracking-wider uppercase">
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
              <Search className="w-4 h-4 text-zinc-400 group-focus-within:text-amber-400 absolute left-3.5 transition-colors pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={header.searchPlaceholder}
                className="w-full pl-10 pr-28 py-2.5 text-xs sm:text-sm bg-white/[0.04] hover:bg-white/[0.06] focus:bg-zinc-950 border border-white/10 focus:border-amber-500/70 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-zinc-100 placeholder:text-zinc-500 transition-all"
              />
              <button
                type="submit"
                style={{
                  background: `linear-gradient(135deg, ${theme.goldGradientFrom}, ${theme.goldPrimary})`,
                }}
                className="absolute right-1.5 top-1.5 bottom-1.5 px-4 rounded-lg text-zinc-950 text-xs font-extrabold tracking-wide hover:brightness-110 transition cursor-pointer"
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
              style={{
                borderColor: 'rgba(245, 158, 11, 0.4)',
                color: theme.goldGradientFrom,
              }}
              className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border bg-amber-500/10 hover:bg-amber-500/20 text-xs font-bold transition-colors"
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
              className="p-2.5 text-zinc-400 hover:text-amber-400 hover:bg-white/[0.06] rounded-xl transition-colors relative cursor-pointer"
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
              className="p-2.5 text-zinc-400 hover:text-amber-400 hover:bg-white/[0.06] rounded-xl transition-colors relative cursor-pointer"
            >
              <ShoppingCart className="w-4.5 h-4.5" />
              <span
                style={{ backgroundColor: theme.goldPrimary }}
                className="absolute top-1 right-1 w-4 h-4 text-zinc-950 rounded-full text-[9px] font-black flex items-center justify-center"
              >
                {cartCount}
              </span>
            </button>
          )}

          <div className="h-5 w-px bg-white/10 mx-1 hidden sm:block" />

          {firebaseUser ? (
            <Link
              href="/perfil"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-300 text-xs font-bold transition-colors"
            >
              <User className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline max-w-[110px] truncate">
                {profile?.displayName?.split(' ')[0] || 'Meu Perfil'}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-100 text-xs font-bold transition-colors cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-amber-400" />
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
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar produto, MPN, SKU ou marca..."
              className="w-full pl-9 pr-20 py-2 text-xs bg-white/[0.05] focus:bg-zinc-950 border border-white/10 focus:border-amber-500/70 rounded-xl focus:outline-none text-zinc-100 placeholder:text-zinc-500"
            />
            <button
              type="submit"
              style={{
                background: `linear-gradient(135deg, ${theme.goldGradientFrom}, ${theme.goldPrimary})`,
              }}
              className="absolute right-1 top-1 bottom-1 px-3 rounded-lg text-zinc-950 text-[11px] font-extrabold cursor-pointer"
            >
              Buscar
            </button>
          </form>
        </div>
      )}

      {/* Barra Secundária: Todos os Departamentos + Todas as Marcas + Links do Portal */}
      {showDeptBar && (
        <div
          style={{ backgroundColor: header.departmentBarBgColor || 'rgba(0,0,0,0.4)' }}
          className="border-t border-white/[0.06] relative"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-11 flex items-center justify-between gap-2 sm:gap-4">
            {/* Botões de Ação Principais do Catálogo */}
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
              <button
                type="button"
                onClick={() => toggleDropdown('departments')}
                className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeDropdown === 'departments'
                    ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/40'
                    : 'text-amber-400 hover:text-amber-300 hover:bg-white/[0.05]'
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

              <span className="h-4 w-px bg-white/10 shrink-0" />

              <button
                type="button"
                onClick={() => toggleDropdown('brands')}
                className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeDropdown === 'brands'
                    ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/40'
                    : 'text-zinc-200 hover:text-amber-300 hover:bg-white/[0.05]'
                }`}
              >
                <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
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
            <div className="flex items-center gap-2.5 sm:gap-4 text-[11px] font-semibold text-zinc-400 shrink-0">
              <Link
                href="/cotacoes"
                title="Minhas Cotações"
                className="hover:text-amber-300 inline-flex items-center gap-1 transition-colors p-1 sm:p-0"
              >
                <FileText className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Cotações</span>
              </Link>
              <Link
                href="/carteira"
                title="Carteira Digital"
                className="hover:text-amber-300 inline-flex items-center gap-1 transition-colors p-1 sm:p-0"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Carteira</span>
              </Link>
              <Link
                href="/pedidos"
                title="Meus Pedidos"
                className="hover:text-amber-300 inline-flex items-center gap-1 transition-colors p-1 sm:p-0"
              >
                <Package className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Pedidos</span>
              </Link>
            </div>
          </div>

          {/* Backdrop para fechar clicando fora */}
          {activeDropdown && (
            <div
              onClick={() => setActiveDropdown(null)}
              className="fixed inset-0 top-[156px] bg-black/60 backdrop-blur-[2px] z-40"
            />
          )}

          {/* MEGA-MENU DE DEPARTAMENTOS DIVIDIDO POR SECTIONS */}
          {activeDropdown === 'departments' && (
            <div className="absolute left-0 right-0 top-full bg-[#0a0a0e] border-b border-amber-500/30 shadow-[0_24px_60px_rgba(0,0,0,0.8)] z-50">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-widest text-amber-400">
                      Departamentos do Catálogo ({departments.length})
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Organizados por seção industrial para navegação rápida
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Link
                      href="/departamentos"
                      onClick={() => setActiveDropdown(null)}
                      className="text-[11px] font-bold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1"
                    >
                      Página de Departamentos <ArrowRight className="w-3 h-3" />
                    </Link>
                    <span className="h-3 w-px bg-white/10 hidden sm:inline-block" />
                    <Link
                      href="/categorias"
                      onClick={() => setActiveDropdown(null)}
                      className="hidden sm:inline-flex text-[11px] font-bold text-zinc-300 hover:text-amber-300 items-center gap-1"
                    >
                      Todas as Categorias <ArrowRight className="w-3 h-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveDropdown(null)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {departments.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-8 text-center">
                    Carregando departamentos do Firestore...
                  </p>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5">
                    {/* Sidebar Esquerda (Desktop) / Seletor Topo (Mobile): Sections */}
                    <div className="lg:col-span-3 space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 px-2 pb-1">
                        Seções ({sectionsGrouped.length})
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedSection('ALL')}
                          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-left text-xs font-bold transition-all cursor-pointer border ${
                            selectedSection === 'ALL'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                              : 'bg-white/[0.02] text-zinc-300 border-white/[0.05] hover:bg-white/[0.06] hover:text-white'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2.5 truncate">
                            <LayoutGrid className="w-4 h-4 shrink-0 text-amber-400" />
                            <span className="truncate">Todas as Seções</span>
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-zinc-300">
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
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                                  : 'bg-white/[0.02] text-zinc-300 border-white/[0.05] hover:bg-white/[0.06] hover:text-white'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2.5 truncate">
                                <Icon className="w-4 h-4 shrink-0 text-amber-400" />
                                <span className="truncate">{sec.label}</span>
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-zinc-300">
                                {sec.items.length}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Coluna Direita: Departamentos agrupados por Section */}
                    <div className="lg:col-span-9 max-h-[60vh] overflow-y-auto pr-1 space-y-6">
                      {visibleSections.map((sec) => {
                        const SecIcon = getSectionIcon(sec.label);
                        return (
                          <div key={sec.label} className="space-y-3">
                            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.07]">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                                  <SecIcon className="w-3.5 h-3.5 text-amber-400" />
                                </div>
                                <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-100">
                                  {sec.label}
                                </h3>
                              </div>
                              <span className="text-[11px] font-mono text-zinc-500">
                                {sec.items.length} departamentos
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                              {sec.items.map((dept) => (
                                <Link
                                  key={dept.id}
                                  href={`/categorias?departamento=${encodeURIComponent(dept.slug)}`}
                                  onClick={() => setActiveDropdown(null)}
                                  className="group flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] hover:bg-amber-500/10 border border-white/[0.06] hover:border-amber-500/40 transition-all"
                                >
                                  <div className="w-11 h-11 rounded-lg bg-zinc-900 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                                    {dept.coverImageUrl ? (
                                      <img
                                        src={dept.coverImageUrl}
                                        alt={dept.name}
                                        className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                                      />
                                    ) : (
                                      <Layers className="w-4 h-4 text-amber-400/80" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold text-zinc-100 group-hover:text-amber-300 truncate">
                                      {dept.name}
                                    </p>
                                    <p className="text-[10px] text-zinc-500">
                                      {dept.categoryCount} categorias
                                    </p>
                                  </div>
                                  <ArrowRight className="w-3.5 h-3.5 text-zinc-600 group-hover:text-amber-400 shrink-0" />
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
            </div>
          )}

          {/* MEGA-MENU DE TODAS AS MARCAS */}
          {activeDropdown === 'brands' && (
            <div className="absolute left-0 right-0 top-full bg-[#0a0a0e] border-b border-amber-500/30 shadow-[0_24px_60px_rgba(0,0,0,0.8)] z-50">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
                      <Award className="w-4 h-4" />
                      Todas as Marcas & Fabricantes ({brandsList.length})
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Fabricantes homologados com procedência garantida e suporte técnico
                    </p>
                  </div>

                  <div className="flex items-center gap-3 flex-wrap">
                    <Link
                      href="/marcas"
                      onClick={() => setActiveDropdown(null)}
                      className="text-[11px] font-bold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1 shrink-0"
                    >
                      Diretório A–Z de Marcas <ArrowRight className="w-3 h-3" />
                    </Link>
                    <div className="relative w-full sm:w-56">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={brandSearch}
                        onChange={(e) => setBrandSearch(e.target.value)}
                        placeholder="Filtrar marca..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveDropdown(null)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {filteredBrands.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-6 text-center">
                    Nenhuma marca encontrada para &ldquo;{brandSearch}&rdquo;.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 max-h-[58vh] overflow-y-auto pr-1">
                    {filteredBrands.map((brand) => (
                      <Link
                        key={brand.id}
                        href={`/cotacoes/nova?marca=${encodeURIComponent(brand.name)}`}
                        onClick={() => setActiveDropdown(null)}
                        className="group p-2.5 rounded-xl bg-white/[0.03] hover:bg-amber-500/10 border border-white/[0.07] hover:border-amber-500/50 transition-all flex flex-col items-center justify-between text-center gap-2"
                      >
                        <BrandLogo name={brand.name} logoUrl={brand.logoUrl} size="sm" />
                        <div className="w-full space-y-0.5">
                          <span className="block text-[11px] font-bold tracking-wide text-zinc-100 group-hover:text-amber-300 truncate">
                            {brand.name}
                          </span>
                          {brand.isAuthorizedDistributor && (
                            <span className="inline-flex items-center justify-center gap-1 text-[9px] font-semibold text-emerald-400">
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
          )}
        </div>
      )}
    </header>
  );
}
