'use client';

import React, { Suspense, useState, useMemo, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Search,
  FileText,
  ShoppingBag,
  Package,
  Users,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { quotesRepo, ordersRepo, productsRepo, customersRepo } from '@/lib/firestore/repository';
import { cn, formatCurrency } from '@/lib/utils';

type DepartmentKey = 'todos' | 'cotacoes' | 'pedidos' | 'produtos' | 'clientes';

interface DepartmentOption {
  key: DepartmentKey;
  label: string;
  description: string;
  icon: React.ElementType;
  color: string;
  borderColor: string;
  badgeBg: string;
}

const DEPARTMENTS: DepartmentOption[] = [
  {
    key: 'todos',
    label: 'Todos os Departamentos',
    description: 'Pesquisar simultaneamente em todas as áreas do sistema',
    icon: Layers,
    color: 'text-amber-400',
    borderColor: 'border-amber-500/40',
    badgeBg: 'bg-amber-500/15 text-amber-300',
  },
  {
    key: 'cotacoes',
    label: 'Cotações de Preços',
    description: 'Propostas comerciais, cotações abertas e negociações',
    icon: FileText,
    color: 'text-orange-400',
    borderColor: 'border-orange-500/40',
    badgeBg: 'bg-orange-500/15 text-orange-300',
  },
  {
    key: 'pedidos',
    label: 'Pedidos Fechados',
    description: 'Ordens de compra, faturamentos, entregas e notas fiscais',
    icon: ShoppingBag,
    color: 'text-emerald-400',
    borderColor: 'border-emerald-500/40',
    badgeBg: 'bg-emerald-500/15 text-emerald-300',
  },
  {
    key: 'produtos',
    label: 'Produtos e Catálogo',
    description: 'Itens em estoque ou fornecedor, SKUs, marcas e categorias',
    icon: Package,
    color: 'text-orange-400',
    borderColor: 'border-orange-500/40',
    badgeBg: 'bg-orange-500/15 text-orange-300',
  },
  {
    key: 'clientes',
    label: 'Clientes Corporativos',
    description: 'Cadastros de empresas, CNPJs, contatos e limites de compra',
    icon: Users,
    color: 'text-orange-400',
    borderColor: 'border-orange-500/40',
    badgeBg: 'bg-orange-500/15 text-orange-300',
  },
];

function SearchPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const initialDept = (searchParams.get('dept') as DepartmentKey) || 'todos';

  const [query, setQuery] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [selectedDept, setSelectedDept] = useState<DepartmentKey>(initialDept);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [allQuotes, setAllQuotes] = useState<any[]>([]);
  const [allOrders, setAllOrders] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [allCustomers, setAllCustomers] = useState<any[]>([]);

  useEffect(() => {
    const u1 = quotesRepo.subscribe(setAllQuotes, () => setAllQuotes([]));
    const u2 = ordersRepo.subscribe(setAllOrders, () => setAllOrders([]));
    const u3 = productsRepo.subscribe(setAllProducts, () => setAllProducts([]));
    const u4 = customersRepo.subscribe(setAllCustomers, () => setAllCustomers([]));
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, []);

  // Sincroniza se os parâmetros da URL mudarem externamente
  useEffect(() => {
    if (initialQuery !== activeQuery) {
      setQuery(initialQuery);
      setActiveQuery(initialQuery);
    }
  }, [initialQuery]);

  // Ao clicar no botão principal de pesquisar
  const handleSearchClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    // Abre a gaveta de departamentos para o usuário escolher onde buscar
    setDrawerOpen(true);
  };

  // Ao selecionar um departamento no submenu em gaveta
  const handleSelectDepartment = (deptKey: DepartmentKey) => {
    setSelectedDept(deptKey);
    setActiveQuery(query.trim());
    setDrawerOpen(false);

    const term = encodeURIComponent(query.trim());
    router.push(`/pesquisa?q=${term}&dept=${deptKey}`);
  };

  const cleanQuery = activeQuery.toLowerCase().trim();

  // Busca em Cotações
  const matchingQuotes = useMemo(() => {
    if (!cleanQuery) return [];
    return allQuotes.filter(
      (q) =>
        String(q.id || '').toLowerCase().includes(cleanQuery) ||
        String(q.quoteNumber || q.rfqNumber || '').toLowerCase().includes(cleanQuery) ||
        String(q.companyName || '').toLowerCase().includes(cleanQuery) ||
        String(q.buyerName || '').toLowerCase().includes(cleanQuery) ||
        String(q.companyCnpj || '').replace(/\D/g, '').includes(cleanQuery.replace(/\D/g, ''))
    );
  }, [cleanQuery, allQuotes]);

  // Busca em Pedidos
  const matchingOrders = useMemo(() => {
    if (!cleanQuery) return [];
    return allOrders.filter(
      (o) =>
        String(o.id || '').toLowerCase().includes(cleanQuery) ||
        String(o.orderNumber || '').toLowerCase().includes(cleanQuery) ||
        String(o.companyName || '').toLowerCase().includes(cleanQuery) ||
        String(o.buyerName || '').toLowerCase().includes(cleanQuery) ||
        String(o.companyCnpj || '').replace(/\D/g, '').includes(cleanQuery.replace(/\D/g, '')) ||
        (Array.isArray(o.invoices) && o.invoices.some((inv: { nfeNumber?: string }) => String(inv.nfeNumber || '').includes(cleanQuery)))
    );
  }, [cleanQuery, allOrders]);

  // Busca em Produtos
  const matchingProducts = useMemo(() => {
    if (!cleanQuery) return [];
    return allProducts.filter(
      (p) =>
        String(p.id || '').toLowerCase().includes(cleanQuery) ||
        String(p.sku || '').toLowerCase().includes(cleanQuery) ||
        String(p.partNumber || '').toLowerCase().includes(cleanQuery) ||
        String(p.name || p.title || '').toLowerCase().includes(cleanQuery) ||
        String(p.manufacturerName || p.manufacturer || '').toLowerCase().includes(cleanQuery) ||
        String(p.categoryName || p.category || '').toLowerCase().includes(cleanQuery)
    );
  }, [cleanQuery, allProducts]);

  // Busca em Clientes
  const matchingCustomers = useMemo(() => {
    if (!cleanQuery) return [];
    return allCustomers.filter(
      (c) =>
        String(c.id || '').toLowerCase().includes(cleanQuery) ||
        String(c.tradeName || '').toLowerCase().includes(cleanQuery) ||
        String(c.corporateName || c.companyName || '').toLowerCase().includes(cleanQuery) ||
        String(c.cnpj || '').replace(/\D/g, '').includes(cleanQuery.replace(/\D/g, '')) ||
        (Array.isArray(c.contacts) &&
          c.contacts.some(
            (contact: { name?: string; email?: string }) =>
              String(contact.name || '').toLowerCase().includes(cleanQuery) ||
              String(contact.email || '').toLowerCase().includes(cleanQuery)
          ))
    );
  }, [cleanQuery, allCustomers]);

  const totalResults =
    matchingQuotes.length +
    matchingOrders.length +
    matchingProducts.length +
    matchingCustomers.length;

  const currentDeptConfig = DEPARTMENTS.find((d) => d.key === selectedDept) || DEPARTMENTS[0];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Container Principal da Barra de Busca */}
      <div className="bg-zinc-950 p-4 sm:p-6 rounded-xl border border-zinc-800/90 shadow-sm space-y-4">
        <form onSubmit={handleSearchClick} className="relative">
          <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
            placeholder="Digite o código, cliente, CNPJ, produto, SKU ou NF-e..."
            className="w-full bg-zinc-900 border border-zinc-700/80 focus:border-amber-500 rounded-xl pl-11 pr-28 py-3 text-sm text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition"
            autoFocus
          />
          {/* Botão de Pesquisar que aciona o submenu em gaveta */}
          <button
            type="submit"
            className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
          >
            <span>Pesquisar</span>
            {drawerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </form>

        {/* Submenu em Gaveta de Departamentos */}
        {drawerOpen && (
          <div className="pt-2 border-t border-zinc-800/80 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Selecione o departamento para pesquisar &quot;{query}&quot;:
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="text-[11px] text-zinc-400 hover:text-white cursor-pointer"
              >
                Fechar gaveta
              </button>
            </div>

            {/* Grade com os botões de departamento em estilo gaveta interativa */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {DEPARTMENTS.map((dept) => {
                const Icon = dept.icon;
                const isSelected = selectedDept === dept.key;

                return (
                  <button
                    key={dept.key}
                    type="button"
                    onClick={() => handleSelectDepartment(dept.key)}
                    className={cn(
                      'p-3 rounded-xl border text-left transition flex items-start gap-3 cursor-pointer group',
                      isSelected
                        ? 'bg-amber-500/15 border-amber-500/50 shadow-xs'
                        : 'bg-zinc-900/90 border-zinc-800 hover:bg-zinc-900 hover:border-zinc-700'
                    )}
                  >
                    <div
                      className={cn(
                        'p-2 rounded-lg shrink-0 transition',
                        isSelected ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-800 text-zinc-400 group-hover:text-amber-400'
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-white tracking-tight truncate">
                          {dept.label}
                        </span>
                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-1">
                        {dept.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Indicador do Departamento Ativo quando a gaveta estiver fechada */}
        {!drawerOpen && cleanQuery && (
          <div className="flex items-center justify-between text-xs pt-1">
            <div className="flex items-center gap-2">
              <span className="text-zinc-400">Departamento ativo:</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 text-zinc-200 font-semibold cursor-pointer transition"
              >
                <currentDeptConfig.icon className={cn('w-3.5 h-3.5', currentDeptConfig.color)} />
                <span>{currentDeptConfig.label}</span>
                <ChevronDown className="w-3 h-3 text-zinc-400" />
              </button>
            </div>

            <span className="text-zinc-400">
              {selectedDept === 'todos'
                ? `${totalResults} resultados encontrados`
                : selectedDept === 'cotacoes'
                ? `${matchingQuotes.length} cotações`
                : selectedDept === 'pedidos'
                ? `${matchingOrders.length} pedidos`
                : selectedDept === 'produtos'
                ? `${matchingProducts.length} produtos`
                : `${matchingCustomers.length} clientes`}
            </span>
          </div>
        )}
      </div>

      {/* Exibição dos Containers de Conteúdo por Departamento */}
      {!cleanQuery ? (
        <div className="bg-zinc-950 p-8 rounded-xl border border-zinc-800/90 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-zinc-900 flex items-center justify-center mx-auto text-zinc-400">
            <Search className="w-6 h-6" />
          </div>
          <h2 className="text-sm font-bold text-white">Pesquisa Inteligente por Departamento</h2>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Digite um termo e clique em <strong>Pesquisar</strong> para escolher em qual
            departamento deseja pesquisar (Cotações, Pedidos, Produtos, Clientes ou Todos).
          </p>
        </div>
      ) : totalResults === 0 ? (
        <div className="bg-zinc-950 p-8 rounded-xl border border-zinc-800/90 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-zinc-900 flex items-center justify-center mx-auto text-zinc-500">
            <Search className="w-6 h-6" />
          </div>
          <h2 className="text-sm font-bold text-white">Nenhum resultado encontrado</h2>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Não encontramos nenhum registro correspondente a &quot;{cleanQuery}&quot; no departamento selecionado ({currentDeptConfig.label}).
          </p>
          <button
            type="button"
            onClick={() => handleSelectDepartment('todos')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition cursor-pointer"
          >
            <span>Buscar em Todos os Departamentos</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Container de Conteúdo: Cotações */}
          {(selectedDept === 'todos' || selectedDept === 'cotacoes') && (
            <div className="bg-zinc-950 rounded-xl border border-zinc-800/90 overflow-hidden shadow-xs">
              <div className="px-4 py-3.5 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/40">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-400">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white">
                      Departamento de Cotações
                    </h3>
                    <p className="text-[10px] text-zinc-400">
                      {matchingQuotes.length} proposta(s) encontrada(s)
                    </p>
                  </div>
                </div>
                <Link
                  href="/cotacoes"
                  className="text-[11px] text-orange-400 hover:text-orange-300 font-medium flex items-center gap-1"
                >
                  Abrir painel de cotações <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {matchingQuotes.length === 0 ? (
                <div className="p-4 text-center text-xs text-zinc-500">
                  Nenhuma cotação localizada para esta busca.
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/80">
                  {matchingQuotes.map((q) => (
                    <Link
                      key={q.id}
                      href={`/cotacoes/${q.id}`}
                      className="p-3.5 hover:bg-zinc-900/60 transition flex items-center justify-between gap-3 block"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-white">
                            {q.quoteNumber}
                          </span>
                          <span className="text-xs text-zinc-200 font-medium truncate">
                            {q.companyName}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          {q.items.length} itens • Solicitante: {q.buyerName} • CNPJ: {q.companyCnpj}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono font-bold text-white">
                          {formatCurrency(q.estimatedAmount)}
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-300 border border-orange-500/30 capitalize">
                          {q.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Container de Conteúdo: Pedidos */}
          {(selectedDept === 'todos' || selectedDept === 'pedidos') && (
            <div className="bg-zinc-950 rounded-xl border border-zinc-800/90 overflow-hidden shadow-xs">
              <div className="px-4 py-3.5 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/40">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white">
                      Departamento de Pedidos
                    </h3>
                    <p className="text-[10px] text-zinc-400">
                      {matchingOrders.length} pedido(s) encontrado(s)
                    </p>
                  </div>
                </div>
                <Link
                  href="/pedidos"
                  className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1"
                >
                  Abrir painel de pedidos <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {matchingOrders.length === 0 ? (
                <div className="p-4 text-center text-xs text-zinc-500">
                  Nenhum pedido localizado para esta busca.
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/80">
                  {matchingOrders.map((o) => (
                    <Link
                      key={o.id}
                      href={`/pedidos/${o.id}`}
                      className="p-3.5 hover:bg-zinc-900/60 transition flex items-center justify-between gap-3 block"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-white">
                            {o.orderNumber}
                          </span>
                          <span className="text-xs text-zinc-200 font-medium truncate">
                            {o.companyName}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          {o.items.length} itens • {o.shippingTerms}
                          {o.invoices?.[0] && ` • NF-e ${o.invoices[0].nfeNumber}`}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono font-bold text-white">
                          {formatCurrency(o.grandTotal)}
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 capitalize">
                          {o.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Container de Conteúdo: Produtos */}
          {(selectedDept === 'todos' || selectedDept === 'produtos') && (
            <div className="bg-zinc-950 rounded-xl border border-zinc-800/90 overflow-hidden shadow-xs">
              <div className="px-4 py-3.5 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/40">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-400">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white">
                      Departamento de Produtos e Estoque
                    </h3>
                    <p className="text-[10px] text-zinc-400">
                      {matchingProducts.length} item(ns) encontrado(s)
                    </p>
                  </div>
                </div>
                <Link
                  href="/produtos"
                  className="text-[11px] text-orange-400 hover:text-orange-300 font-medium flex items-center gap-1"
                >
                  Abrir catálogo <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {matchingProducts.length === 0 ? (
                <div className="p-4 text-center text-xs text-zinc-500">
                  Nenhum produto localizado para esta busca.
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/80">
                  {matchingProducts.map((p) => (
                    <Link
                      key={p.id}
                      href={`/produtos/${p.id}`}
                      className="p-3.5 hover:bg-zinc-900/60 transition flex items-center justify-between gap-3 block"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-semibold text-zinc-300">
                            {p.sku}
                          </span>
                          <span className="text-xs font-bold text-white truncate">{p.name}</span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          {p.manufacturerName} • {p.categoryName} • Cód. Fabricante: {p.partNumber}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono font-bold text-white">
                          {formatCurrency(p.basePrice)}
                        </div>
                        <span className="text-[10px] text-zinc-400">
                          Disponível: {p.stockAvailable} un
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Container de Conteúdo: Clientes */}
          {(selectedDept === 'todos' || selectedDept === 'clientes') && (
            <div className="bg-zinc-950 rounded-xl border border-zinc-800/90 overflow-hidden shadow-xs">
              <div className="px-4 py-3.5 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/40">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-400">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white">
                      Departamento de Clientes
                    </h3>
                    <p className="text-[10px] text-zinc-400">
                      {matchingCustomers.length} cliente(s) encontrado(s)
                    </p>
                  </div>
                </div>
                <Link
                  href="/clientes"
                  className="text-[11px] text-orange-400 hover:text-orange-300 font-medium flex items-center gap-1"
                >
                  Abrir painel de clientes <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {matchingCustomers.length === 0 ? (
                <div className="p-4 text-center text-xs text-zinc-500">
                  Nenhum cliente corporativo localizado para esta busca.
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/80">
                  {matchingCustomers.map((c) => (
                    <Link
                      key={c.id}
                      href={`/clientes/${c.id}`}
                      className="p-3.5 hover:bg-zinc-900/60 transition flex items-center justify-between gap-3 block"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white truncate">
                            {c.tradeName}
                          </span>
                          <span className="text-[11px] text-zinc-400 truncate">
                            ({c.corporateName})
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          CNPJ: {c.cnpj} • Contato: {c.contacts[0]?.name || c.assignedSalesperson}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-medium">
                          {c.status}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <AdminShell
      title="Pesquisa Geral"
      subtitle="Localize registros divididos por departamento"
    >
      <Suspense
        fallback={
          <div className="p-8 text-center text-xs text-zinc-500">Carregando pesquisa...</div>
        }
      >
        <SearchPageContent />
      </Suspense>
    </AdminShell>
  );
}
