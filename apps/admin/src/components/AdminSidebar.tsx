'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Package,
  Layers,
  Download,
  FileText,
  ShoppingCart,
  Users,
  UserPlus,
  Kanban,
  Boxes,
  DollarSign,
  Wallet,
  LifeBuoy,
  Settings,
  ShieldAlert,
  BarChart3,
  LogOut,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutTemplate,
  BookOpen,
  FolderOpen,
  Award,
  Globe,
  X,
  Sparkles,
  Activity,
  Cpu,
  Receipt,
} from 'lucide-react';
import { quotesRepo, inventoryRepo } from '@/lib/firestore/repository';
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
  const [collapsed, setCollapsed] = useState(false);
  const [pendingQuotesCount, setPendingQuotesCount] = useState(0);
  const [rupturesCount, setRupturesCount] = useState(0);

  useEffect(() => {
    const unsubQuotes = quotesRepo.subscribe(
      (items) => {
        const pending = items.filter((q) => q.status === 'new' || q.status === 'in_review').length;
        setPendingQuotesCount(pending);
      },
      () => setPendingQuotesCount(0)
    );
    const unsubInventory = inventoryRepo.subscribe(
      (items) => {
        const ruptures = items.filter((i) => Number(i.available ?? 0) <= Number(i.minStock ?? 0)).length;
        setRupturesCount(ruptures);
      },
      () => setRupturesCount(0)
    );
    return () => {
      unsubQuotes();
      unsubInventory();
    };
  }, []);

  const navGroups: NavGroup[] = [
    {
      title: 'Vendas e Atendimento',
      items: [
        { label: 'Painel Principal', href: '/', icon: LayoutDashboard },
        { label: 'CRM e Funil', href: '/crm', icon: Kanban },
        { label: 'Leads e Contatos', href: '/leads', icon: UserPlus },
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
        { label: 'Marcas', href: '/marcas', icon: Award },
        { label: 'Departamentos e Categorias', href: '/catalogo/categorias', icon: Layers },
        { label: 'Importação de Produtos', href: '/catalogo/importacao', icon: Download },
        // { label: 'Universo 3D', href: '/catalogo/universo-3d', icon: Sparkles, badge: '3D', badgeTone: 'rose' },
        {
          label: 'Estoque',
          href: '/estoque',
          icon: Boxes,
          badge: rupturesCount > 0 ? `${rupturesCount}` : undefined,
          badgeTone: 'rose',
        },
        { label: 'Vitrine e Conteúdo', href: '/conteudo', icon: LayoutTemplate },
        { label: 'Conteúdo Informativo', href: '/conteudo/guias', icon: BookOpen },
        { label: 'Biblioteca de Mídia', href: '/midia', icon: FolderOpen },
      ],
    },
    {
      title: 'Inteligência Artificial',
      items: [
        { label: 'Métricas de IA', href: '/ia/analise', icon: Sparkles },
        { label: 'Extrato Completo', href: '/ia/extrato', icon: Receipt },
        { label: 'Registros de Uso', href: '/ia/logs', icon: Activity },
        { label: 'Modelos & Preços', href: '/ia/modelos', icon: Cpu },
      ],
    },
    {
      title: 'Gestão e Sistema',
      items: [
        { label: 'Financeiro', href: '/financeiro', icon: DollarSign },
        { label: 'Controle de Caixa', href: '/controle-de-caixa', icon: Wallet },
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
    if (href === '/conteudo' && pathname.startsWith('/conteudo/guias')) return false;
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
              className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-red-600/60 flex items-center justify-center text-zinc-300 hover:text-white transition cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          ) : (
            <>
              <Link href="/" onClick={onCloseMobile} className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/incomtec-logo.svg"
                  alt="INCOMTEC"
                  className="w-8 h-8 rounded-lg shadow-md shadow-red-600/25 shrink-0 object-cover"
                />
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
                        ? 'bg-gradient-to-r from-red-600/20 via-red-600/15 to-red-700/10 text-white font-semibold border border-red-600/35 shadow-xs sidebar-item-active'
                        : 'text-zinc-300 hover:text-zinc-100 hover:bg-zinc-900/80 border border-transparent'
                    )}
                  >
                    {active && !isCompact && (
                      <span className="hidden dark:block absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-gradient-to-b from-red-400 to-red-600" />
                    )}

                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={cn(
                          'w-4 h-4 shrink-0 transition',
                          active ? 'text-red-400' : 'text-zinc-400 group-hover:text-red-400'
                        )}
                      />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </div>

                    {!isCompact && item.badge && (
                      <span
                        className={cn(
                          'text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold border shrink-0',
                          item.badgeTone === 'amber' &&
                            'bg-red-600/15 text-red-300 border-red-600/30',
                          item.badgeTone === 'rose' &&
                            'bg-rose-500/15 text-rose-300 border-rose-500/30',
                          (!item.badgeTone || item.badgeTone === 'blue') &&
                            'bg-red-600/15 text-red-300 border-red-600/30'
                        )}
                      >
                        {item.badge}
                      </span>
                    )}

                    {isCompact && item.badge && (
                      <span
                        className={cn(
                          'w-2 h-2 rounded-full absolute top-1.5 right-1.5',
                          item.badgeTone === 'rose' ? 'bg-rose-500' : 'bg-[#9b111e]'
                        )}
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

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
              className="w-8 h-8 rounded-full bg-red-600/15 border border-red-600/40 flex items-center justify-center font-bold text-xs text-red-400 hover:border-rose-400 transition"
            >
              AD
            </Link>
          ) : (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-red-600/15 border border-red-600/40 flex items-center justify-center font-bold text-xs text-red-400 shrink-0">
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
