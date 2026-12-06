'use client';

import React, {
  Suspense,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Bell, X, Menu, Sun, Moon, Search } from 'lucide-react';
import { AdminSidebar } from './AdminSidebar';
import { auditRepo } from '@/lib/firestore/repository';
import { limit, orderBy } from 'firebase/firestore';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/lib/utils';

interface AdminPageTitleContextValue {
  hasPersistentShell: boolean;
  title: string;
  setTitle: (title: string) => void;
}

const AdminPageTitleContext = createContext<AdminPageTitleContextValue>({
  hasPersistentShell: false,
  title: 'Painel Administrativo',
  setTitle: () => {},
});

interface AdminShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

function AdminChrome({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const mainRef = useRef<HTMLElement | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [notifications, setNotifications] = useState<
    Array<{
      id: string;
      title: string;
      description: string;
      severity: string;
      time: string;
      unread: boolean;
      href?: string;
    }>
  >([]);

  useEffect(() => {
    const unsub = auditRepo.subscribe(
      (items) => {
        setNotifications(
          items.map((item) => ({
            id: item.id,
            title: String(item.action || item.title || 'Evento do sistema'),
            description: String(item.details || item.summary || item.actor || ''),
            severity: String(item.severity || 'info'),
            time: String(item.createdAtLabel || item.timestamp || ''),
            unread: Boolean(item.unread),
            href: item.href ? String(item.href) : '/auditoria',
          }))
        );
      },
      () => setNotifications([]),
      orderBy('createdAt', 'desc'),
      limit(8)
    );
    return () => unsub();
  }, []);

  // Ao trocar de rota, rola apenas a área de conteúdo principal para o topo,
  // mantendo o sidebar intacto e na mesma posição de rolagem.
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    setNotifOpen(false);
  }, [pathname]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      router.push(`/pesquisa?q=${encodeURIComponent(searchTerm.trim())}`);
    } else {
      router.push('/pesquisa');
    }
  };

  return (
    <div className="flex h-screen w-full tech-canvas text-zinc-100 overflow-hidden font-sans">
      {/* Sidebar 100% Fixo e Persistente */}
      <Suspense
        fallback={
          <aside className="hidden lg:block w-64 bg-zinc-950 border-r border-zinc-800/90 shrink-0 h-screen" />
        }
      >
        <AdminSidebar
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      </Suspense>

      {/* Coluna Direita: Navbar Fixo + Conteúdo com Rolagem Independente */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Navbar Limpo, Tecnológico e Responsivo */}
        <header className="h-14 bg-zinc-950/90 backdrop-blur-md border-b border-zinc-800/90 px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-4 shrink-0 z-30">
          {/* Lado Esquerdo: Botão Mobile (hambúrguer) + Título da Página */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <h1 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
              {title}
            </h1>
          </div>

          {/* Centro: Barra de Pesquisa no Desktop com Redirecionamento Direto */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex items-center flex-1 max-w-md mx-3"
          >
            <div className="relative w-full">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Pesquisar pedidos, cotações, produtos, clientes..."
                className="w-full bg-zinc-900/80 hover:bg-zinc-900 focus:bg-zinc-900 border border-zinc-800 focus:border-amber-500/60 rounded-lg pl-9 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-amber-500/40 transition"
              />
            </div>
          </form>

          {/* Lado Direito: Ações Globais (Botão de Busca Mobile + Tema + Alertas) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Botão de Busca Dedicado para Telas Mobile */}
            <Link
              href="/pesquisa"
              title="Pesquisar no sistema"
              aria-label="Pesquisar no sistema"
              className="md:hidden p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-amber-500/50 transition cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </Link>

            {/* Alternador de Tema (Claro / Escuro) */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}
              aria-label="Alternar tema claro e escuro"
              className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-amber-500/50 transition cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-amber-500" />
              )}
            </button>

            {/* Central de Avisos */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700 transition cursor-pointer"
                title="Avisos e notificações"
                aria-label="Avisos e notificações"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-zinc-950 border border-zinc-800 rounded-xl shadow-2xl shadow-black/60 z-50 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Avisos Recentes</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-zinc-500">
                      Nenhum aviso pendente no momento.
                    </div>
                  ) : (
                    <div className="divide-y divide-zinc-800/80 max-h-72 overflow-y-auto">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={cn(
                            'p-3 text-xs hover:bg-zinc-900/80 transition',
                            n.unread && 'bg-zinc-900/40'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={cn(
                                'font-semibold',
                                n.severity === 'critical'
                                  ? 'text-rose-300'
                                  : n.severity === 'warning'
                                  ? 'text-amber-300'
                                  : 'text-amber-300'
                              )}
                            >
                              {n.title}
                            </span>
                            <span className="text-[10px] text-zinc-500 shrink-0">{n.time}</span>
                          </div>
                          <p className="text-[11px] text-zinc-400 mt-1">{n.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Área Principal Rolável */}
        <main
          ref={mainRef}
          className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-5 lg:p-6 min-w-0"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

/**
 * Montado uma única vez no RootLayout para manter Sidebar e Navbar fixos
 * entre todas as navegações do painel administrativo.
 */
export function AdminPersistentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [title, setTitle] = useState('Painel Administrativo');

  const isAuthRoute = pathname === '/login' || pathname.startsWith('/login/');

  return (
    <AdminPageTitleContext.Provider
      value={{
        hasPersistentShell: true,
        title,
        setTitle,
      }}
    >
      {isAuthRoute ? children : <AdminChrome title={title}>{children}</AdminChrome>}
    </AdminPageTitleContext.Provider>
  );
}

export function AdminShell({ title, subtitle, actions, children }: AdminShellProps) {
  const { hasPersistentShell, setTitle } = useContext(AdminPageTitleContext);

  useEffect(() => {
    if (hasPersistentShell) {
      setTitle(title);
    }
  }, [hasPersistentShell, title, setTitle]);

  const pageBody = (
    <>
      {(subtitle || actions) && (
        <div className="max-w-[1680px] mx-auto mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {subtitle ? (
            <p className="text-xs text-zinc-400 leading-relaxed">{subtitle}</p>
          ) : (
            <div />
          )}
          {actions && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
          )}
        </div>
      )}
      {children}
    </>
  );

  if (hasPersistentShell) {
    return pageBody;
  }

  return <AdminChrome title={title}>{pageBody}</AdminChrome>;
}
