'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Package,
  Layers,
  FileText,
  ShoppingCart,
  Users,
  Boxes,
  DollarSign,
  LifeBuoy,
  Settings,
  ShieldAlert,
  BarChart3,
  LogOut,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutTemplate,
  Globe,
  X,
} from 'lucide-react';
import { useMockMode } from '@/contexts/MockModeContext';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeTone?: 'amber' | 'rose' | 'blue';
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

interface AdminSidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function AdminSidebar({ mobileOpen = false, onCloseMobile }: AdminSidebarProps) {
  const pathname = usePathname();
  const { useMockData, toggleMockData, mockData } = useMockMode();
  const [collapsed, setCollapsed] = useState(false);

  const pendingQuotesCount = useMockData ? mockData.kpisByPeriod.today.pendingQuotes : 0;
  const rupturesCount = useMockData ? mockData.kpisByPeriod.today.stockRuptures : 0;

  const navGroups: NavGroup[] = [
    {
      title: 'Vendas e Atendimento',
      items: [
        { label: 'Painel Principal', href: '/', icon: LayoutDashboard },
        {
          label: 'Cotações',
          href: '/cotacoes',
          icon: FileText,
          badge: pendingQuotesCount > 0 ? `${pendingQuotesCount}` : undefined,
          badgeTone: 'amber',
        },
        { label: 'Pedidos', href: '/pedidos', icon: ShoppingCart },
        { label: 'Clientes', href: '/clientes', icon: Users },
      ],
    },
    {
      title: 'Catálogo e Estoque',
      items: [
        { label: 'Produtos', href: '/produtos', icon: Package },
        { label: 'Categorias e Filtros', href: '/catalogo/categorias', icon: Layers },
        { label: 'Importação (APIs)', href: '/catalogo/importacao', icon: Layers },
        {
          label: 'Estoque',
          href: '/estoque',
          icon: Boxes,
          badge: rupturesCount > 0 ? `${rupturesCount}` : undefined,
          badgeTone: 'rose',
        },
        { label: 'Vitrine e Conteúdo', href: '/conteudo', icon: LayoutTemplate },
      ],
    },
    {
      title: 'Gestão e Sistema',
      items: [
        { label: 'Financeiro', href: '/financeiro', icon: DollarSign },
        { label: 'Relatórios', href: '/relatorios', icon: BarChart3 },
        { label: 'Atendimento', href: '/suporte', icon: LifeBuoy },
        { label: 'Histórico de Ações', href: '/auditoria', icon: ShieldAlert },
        { label: 'Integrações & APIs', href: '/integracoes', icon: Settings },
        { label: 'Configurações', href: '/configuracoes', icon: Settings },
      ],
    },
  ];

  const isRouteActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const sidebarContent = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <aside
        className={cn(
          'bg-zinc-950 text-zinc-300 flex flex-col h-screen border-r border-zinc-800/90 shrink-0 transition-all duration-200 select-none overflow-hidden',
          isCompact ? 'w-[72px]' : 'w-64'
        )}
      >
        {/* Cabeçalho da Marca — sem sobreposição ao recolher */}
        <div
          className={cn(
            'h-14 border-b border-zinc-800/90 flex items-center shrink-0',
            isCompact ? 'justify-center px-2' : 'justify-between px-3.5 gap-2'
          )}
        >
          {isCompact ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              title="Expandir menu lateral"
              aria-label="Expandir menu lateral"
              className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-amber-500/60 flex items-center justify-center text-zinc-300 hover:text-white transition cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          ) : (
            <>
              <Link href="/" onClick={onCloseMobile} className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 flex items-center justify-center text-zinc-950 font-black text-sm tracking-tight shadow-md shadow-amber-500/25 shrink-0">
                  IN
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black text-white tracking-wider flex items-center gap-1.5">
                    INCOMTEC
                  </div>
                  <p className="text-[10px] text-zinc-400 truncate">Painel Administrativo</p>
                </div>
              </Link>

              {isMobileDrawer ? (
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Fechar menu"
                  className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-900 transition shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  title="Recolher menu lateral"
                  aria-label="Recolher menu lateral"
                  className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-900 transition shrink-0 cursor-pointer"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              )}
            </>
          )}
        </div>

        {/* Navegação com rolagem própria */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-3 space-y-5 text-xs font-medium">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              {!isCompact && (
                <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onCloseMobile}
                    title={isCompact ? item.label : undefined}
                    className={cn(
                      'flex items-center rounded-lg transition group relative',
                      isCompact ? 'justify-center p-2.5' : 'justify-between px-2.5 py-2',
                      active
                        ? 'bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-amber-600/10 text-white font-semibold border border-amber-500/35 shadow-xs sidebar-item-active'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/80 border border-transparent'
                    )}
                  >
                    {active && !isCompact && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-gradient-to-b from-amber-400 to-orange-500" />
                    )}

                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={cn(
                          'w-4 h-4 shrink-0 transition',
                          active ? 'text-amber-400' : 'text-zinc-400 group-hover:text-amber-400'
                        )}
                      />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </div>

                    {!isCompact && item.badge && (
                      <span
                        className={cn(
                          'text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold border shrink-0',
                          item.badgeTone === 'amber' &&
                            'bg-amber-500/15 text-amber-300 border-amber-500/30',
                          item.badgeTone === 'rose' &&
                            'bg-rose-500/15 text-rose-300 border-rose-500/30',
                          (!item.badgeTone || item.badgeTone === 'blue') &&
                            'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        )}
                      >
                        {item.badge}
                      </span>
                    )}

                    {isCompact && item.badge && (
                      <span
                        className={cn(
                          'w-2 h-2 rounded-full absolute top-1.5 right-1.5',
                          item.badgeTone === 'rose' ? 'bg-rose-500' : 'bg-amber-400'
                        )}
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Botão Inferior: Modo Demonstração */}
        <div className="px-2.5 py-2.5 border-t border-zinc-800/90 bg-zinc-950 shrink-0">
          <button
            type="button"
            onClick={toggleMockData}
            aria-pressed={useMockData}
            title={
              useMockData
                ? 'Modo demonstração ativo (clique para desativar)'
                : 'Modo demonstração desativado (clique para visualizar dados de exemplo)'
            }
            className={cn(
              'w-full flex items-center rounded-lg border text-xs font-semibold transition cursor-pointer',
              useMockData
                ? 'bg-amber-500/10 border-amber-500/35 text-amber-200 hover:bg-amber-500/20'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700',
              isCompact ? 'justify-center p-2.5' : 'justify-between gap-2 px-2.5 py-2'
            )}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Database
                className={cn(
                  'w-4 h-4 shrink-0',
                  useMockData ? 'text-amber-400' : 'text-zinc-500'
                )}
              />
              {!isCompact && (
                <div className="text-left min-w-0">
                  <div className="text-[11px] font-bold leading-tight truncate">Demonstração</div>
                  <div className="text-[10px] font-normal opacity-80 leading-tight truncate">
                    {useMockData ? 'Dados de Exemplo' : 'Desativado'}
                  </div>
                </div>
              )}
            </div>

            {!isCompact && (
              <span
                className={cn(
                  'w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center shrink-0',
                  useMockData ? 'bg-amber-500 justify-end' : 'bg-zinc-700 justify-start'
                )}
              >
                <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs block" />
              </span>
            )}
          </button>
        </div>

        {/* Rodapé do Operador */}
        <div
          className={cn(
            'p-3 border-t border-zinc-800/90 bg-zinc-900/40 flex items-center shrink-0',
            isCompact ? 'justify-center' : 'justify-between gap-2'
          )}
        >
          {isCompact ? (
            <Link
              href="/login"
              title="Administrador — Sair"
              className="w-8 h-8 rounded-full bg-amber-950 border border-amber-500/50 flex items-center justify-center font-bold text-xs text-amber-300 hover:border-rose-400 transition"
            >
              AD
            </Link>
          ) : (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-amber-950 border border-amber-500/50 flex items-center justify-center font-bold text-xs text-amber-300 shrink-0">
                  AD
                </div>
                <div className="text-[11px] min-w-0">
                  <p className="font-bold text-white truncate">Administrador</p>
                  <p className="text-zinc-400 text-[10px] truncate">Acesso Total</p>
                </div>
              </div>
              <Link
                href="/login"
                onClick={onCloseMobile}
                title="Sair do sistema"
                className="text-zinc-400 hover:text-rose-400 transition p-1.5 rounded hover:bg-zinc-900"
              >
                <LogOut className="w-4 h-4" />
              </Link>
            </>
          )}
        </div>
      </aside>
    );
  };

  return (
    <>
      {/* Desktop Fixo — nunca desaparece ao rolar o conteúdo */}
      <div className="hidden lg:block h-screen shrink-0">{sidebarContent(false)}</div>

      {/* Mobile / Tablet Overlay Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent(true)}</div>
        </div>
      )}
    </>
  );
}
