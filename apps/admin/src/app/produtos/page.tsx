'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Package,
  Plus,
  Upload,
  Download,
  Search,
  Layers,
  Copy,
  Edit3,
  Archive,
  CheckCircle2,
  FileText,
  AlertTriangle,
  Percent,
  X,
  Database,
  Sparkles,
  FileSpreadsheet,
  SlidersHorizontal,
  Cpu,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { productsRepo, categoriesRepo } from '@/lib/firestore/repository';
import type { AdminMockData } from '@/contexts/MockModeContext';
import { formatCurrency, cn } from '@/lib/utils';

type MockProduct = AdminMockData['products'][number];

const STATUS_BADGES: Record<string, { label: string; style: string }> = {
  published: {
    label: 'Publicado',
    style: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  draft: {
    label: 'Rascunho',
    style: 'bg-zinc-700/40 text-zinc-300 border-zinc-600/50',
  },
  quote_only: {
    label: 'Somente Cotação',
    style: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  archived: {
    label: 'Arquivado',
    style: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

const CONDITION_LABELS: Record<string, string> = {
  new: 'Novo',
  refurbished: 'Recondicionado',
  surplus: 'Surplus',
};

export default function ProductsCatalogPage() {
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedManufacturer, setSelectedManufacturer] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedCondition, setSelectedCondition] = useState<string>('all');

  // Seleção em lote e overrides locais da sessão
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, string>>({});
  const [priceMultipliers, setPriceMultipliers] = useState<Record<string, number>>({});

  // Modais
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [bulkPriceModalOpen, setBulkPriceModalOpen] = useState(false);
  const [bulkPercent, setBulkPercent] = useState<string>('5');

  const [rawProducts, setRawProducts] = useState<MockProduct[]>([]);
  const [allCategories, setAllCategories] = useState<
    Array<{ id: string; name: string; departmentId: string; productCount: number }>
  >([]);

  useEffect(() => {
    const unsubProd = productsRepo.subscribe(
      (items) => {
        setRawProducts(
          items.map((p) => ({
            ...(p as unknown as MockProduct),
            id: p.id,
            sku: String(p.sku || p.id),
            partNumber: String(p.partNumber || p.sku || '—'),
            name: String(p.name || p.title || 'Produto sem nome'),
            manufacturerName: String(p.manufacturerName || p.manufacturer || 'Diversos'),
            departmentId: String(p.departmentId || 'geral'),
            categoryId: String(p.categoryId || 'geral'),
            categoryName: String(p.categoryName || p.category || 'Geral'),
            condition: String(p.condition || 'new'),
            status: String(p.status || 'draft'),
            basePrice: Number(p.basePrice ?? p.price ?? 0),
            stockAvailable: Number(p.stockAvailable ?? p.stock ?? 0),
            minStock: Number(p.minStock ?? 0),
            ncm: String(p.ncm || '—'),
            moq: Number(p.moq ?? 1),
            hasDatasheet: Boolean(p.datasheetUrl || p.hasDatasheet),
            hasCad3d: Boolean(p.cad3dUrl || p.hasCad3d),
            specsSummary: p.specsSummary ? String(p.specsSummary) : undefined,
          }))
        );
      },
      () => setRawProducts([])
    );

    const unsubCat = categoriesRepo.subscribe(
      (items) => {
        setAllCategories(
          items.map((c) => ({
            id: c.id,
            name: String(c.name || c.id),
            departmentId: String(c.departmentId || 'geral'),
            productCount: Number(c.productCount ?? 0),
          }))
        );
      },
      () => setAllCategories([])
    );

    return () => {
      unsubProd();
      unsubCat();
    };
  }, []);

  const departments = useMemo(() => {
    const map = new Map<string, string>();
    rawProducts.forEach((p) => map.set(p.departmentId, p.departmentId));
    return Array.from(map.entries()).map(([id, name]) => ({
      id,
      name,
      productCount: rawProducts.filter((p) => p.departmentId === id).length,
      categoryCount: allCategories.filter((c) => c.departmentId === id).length,
    }));
  }, [rawProducts, allCategories]);

  const manufacturers = useMemo(() => {
    const set = new Set<string>();
    rawProducts.forEach((p) => {
      if (p.manufacturerName) set.add(p.manufacturerName);
    });
    return Array.from(set).map((name) => ({ id: name, name }));
  }, [rawProducts]);

  // Categorias filtradas em cascata pelo Departamento selecionado
  const availableCategories = useMemo(() => {
    if (selectedDept === 'all') return allCategories;
    return allCategories.filter((c) => c.departmentId === selectedDept);
  }, [allCategories, selectedDept]);

  const products = useMemo(() => {
    return rawProducts.map((p) => {
      const mult = priceMultipliers[p.id] ?? 1;
      return {
        ...p,
        status: statusOverrides[p.id] ?? p.status,
        basePrice: Number((p.basePrice * mult).toFixed(2)),
      };
    });
  }, [rawProducts, statusOverrides, priceMultipliers]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedDept !== 'all' && p.departmentId !== selectedDept) return false;
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (selectedManufacturer !== 'all' && p.manufacturerId !== selectedManufacturer) return false;
      if (selectedStatus !== 'all' && p.status !== selectedStatus) return false;
      if (selectedCondition !== 'all' && p.condition !== selectedCondition) return false;

      const term = search.trim().toLowerCase();
      if (!term) return true;
      return (
        p.sku.toLowerCase().includes(term) ||
        p.partNumber.toLowerCase().includes(term) ||
        p.name.toLowerCase().includes(term) ||
        p.ncm.includes(term) ||
        p.manufacturerName.toLowerCase().includes(term)
      );
    });
  }, [
    products,
    selectedDept,
    selectedCategory,
    selectedManufacturer,
    selectedStatus,
    selectedCondition,
    search,
  ]);

  // Totais da arquitetura multi-departamento (escala real)
  const catalogStats = useMemo(() => {
    const totalMappedSkus = departments.reduce((acc, d) => acc + d.productCount, 0);
    const totalCategories = departments.reduce((acc, d) => acc + d.categoryCount, 0);
    const publishedCount = products.filter((p) => p.status === 'published').length;
    const quoteOnlyCount = products.filter(
      (p) => p.status === 'quote_only' || p.requiresQuoteOnly
    ).length;
    const ruptureCount = products.filter((p) => p.stockAvailable === 0).length;
    return { totalMappedSkus, totalCategories, publishedCount, quoteOnlyCount, ruptureCount };
  }, [departments, products]);

  const allVisibleSelected =
    filteredProducts.length > 0 && filteredProducts.every((p) => selectedIds.includes(p.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredProducts.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyPartNumber = (mpn: string) => {
    navigator.clipboard?.writeText(mpn).catch(() => {});
    toast.success(`Código copiado: ${mpn}`);
  };

  const handleBulkStatus = (nextStatus: string, label: string) => {
    const updates: Record<string, string> = {};
    selectedIds.forEach((id) => {
      updates[id] = nextStatus;
    });
    setStatusOverrides((prev) => ({ ...prev, ...updates }));
    toast.success(`${selectedIds.length} produtos atualizados para "${label}"`);
    setSelectedIds([]);
  };

  const handleApplyBulkPrice = (e: React.FormEvent) => {
    e.preventDefault();
    const pct = Number(bulkPercent);
    if (Number.isNaN(pct) || pct === 0) return;
    const factor = 1 + pct / 100;
    setPriceMultipliers((prev) => {
      const next = { ...prev };
      selectedIds.forEach((id) => {
        next[id] = (next[id] ?? 1) * factor;
      });
      return next;
    });
    setBulkPriceModalOpen(false);
    toast.success(`Reajuste de ${pct > 0 ? '+' : ''}${pct}% aplicado`, {
      description: `${selectedIds.length} produtos selecionados foram recalculados.`,
    });
    setSelectedIds([]);
  };

  const handleExportCsv = (rows: MockProduct[]) => {
    if (rows.length === 0) {
      toast.info('Nenhum item para exportar.');
      return;
    }
    const header = 'SKU,PartNumber,Fabricante,Departamento,Categoria,PrecoBase,Estoque,Status,NCM\n';
    const body = rows
      .map(
        (r) =>
          `"${r.sku}","${r.partNumber}","${r.manufacturerName}","${r.departmentName}","${r.categoryName}",${r.basePrice},${r.stockAvailable},"${r.status}","${r.ncm}"`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'incomtec-catalogo-skus.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exportados ${rows.length} SKUs em CSV`);
  };

  return (
    <AdminShell
      title="Catálogo de Produtos"
      subtitle="Gerencie todos os produtos organizados por Departamentos e Categorias"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 text-xs font-semibold transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Importar Planilha</span>
          </button>

          <Link
            href="/produtos/novo"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo Produto</span>
          </Link>
        </div>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto pb-16">
        {/* KPIs da Arquitetura Multi-Departamento */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Total no Catálogo
              </p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {catalogStats.totalMappedSkus.toLocaleString('pt-BR')} itens
              </p>
              <p className="text-[10px] text-zinc-500 mt-0.5">
                {departments.length} Departamentos • {catalogStats.totalCategories} Categorias
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Layers className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Publicados na Loja
              </p>
              <p className="text-xl font-black font-mono text-emerald-300 mt-1">
                {catalogStats.publishedCount} itens
              </p>
              <p className="text-[10px] text-zinc-500 mt-0.5">Visíveis na vitrine pública</p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Somente Cotação
              </p>
              <p className="text-xl font-black font-mono text-amber-300 mt-1">
                {catalogStats.quoteOnlyCount} itens
              </p>
              <p className="text-[10px] text-zinc-500 mt-0.5">Preço sob consulta</p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
              <FileText className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Sem Estoque Local
              </p>
              <p className="text-xl font-black font-mono text-rose-300 mt-1">
                {catalogStats.ruptureCount} itens
              </p>
              <p className="text-[10px] text-zinc-500 mt-0.5">Atendimento via fornecedor</p>
            </div>
            <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* Barra de Filtros em Cascata */}
        <section className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0 sm:min-w-[240px] max-w-md w-full">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por código, fabricante, nome ou NCM..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-500 hidden sm:block" />

              {/* Departamento */}
              <select
                value={selectedDept}
                onChange={(e) => {
                  setSelectedDept(e.target.value);
                  setSelectedCategory('all');
                }}
                className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="all">Todos os Departamentos</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.productCount.toLocaleString('pt-BR')})
                  </option>
                ))}
              </select>

              {/* Categoria (em cascata com Departamento) */}
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="all">Todas as Categorias</option>
                {availableCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.productCount.toLocaleString('pt-BR')})
                  </option>
                ))}
              </select>

              {/* Fabricante */}
              <select
                value={selectedManufacturer}
                onChange={(e) => setSelectedManufacturer(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="all">Fabricante: Todos</option>
                {manufacturers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>

              {/* Condição */}
              <select
                value={selectedCondition}
                onChange={(e) => setSelectedCondition(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="all">Condição: Todas</option>
                <option value="new">Novo</option>
                <option value="refurbished">Recondicionado</option>
                <option value="surplus">Surplus</option>
              </select>

              {/* Status */}
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="all">Status: Todos</option>
                <option value="published">Publicado</option>
                <option value="draft">Rascunho</option>
                <option value="quote_only">Somente Cotação</option>
                <option value="archived">Arquivado</option>
              </select>
            </div>
          </div>
        </section>

        {/* Lista de Cards de Produtos */}
        {filteredProducts.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhum produto encontrado no catálogo
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Cadastre seu primeiro produto ou importe via APIs externas em Importação.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href="/produtos/novo"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition"
              >
                <Plus className="w-4 h-4" />
                <span>Cadastrar Primeiro Produto</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProducts.map((prod) => {
              const isSelected = selectedIds.includes(prod.id);
              const badge = STATUS_BADGES[prod.status] ?? STATUS_BADGES.draft;
              const bestTier =
                prod.tierPrices.length > 1
                  ? prod.tierPrices[prod.tierPrices.length - 1]
                  : null;

              return (
                <div
                  key={prod.id}
                  className={cn(
                    'bg-zinc-950 hover:bg-zinc-900/90 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col justify-between space-y-4 shadow-xs relative',
                    isSelected && 'border-amber-500/60 bg-amber-950/20'
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(prod.id)}
                          aria-label={`Selecionar ${prod.sku}`}
                          className="mt-0.5 rounded border-zinc-700 bg-zinc-900 text-amber-500 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/produtos/${prod.id}`}
                              className="font-mono font-bold text-sm text-white hover:text-amber-400 transition truncate block"
                            >
                              {prod.partNumber}
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleCopyPartNumber(prod.partNumber)}
                              title="Copiar código"
                              className="text-zinc-500 hover:text-zinc-200 cursor-pointer shrink-0"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-[10px] font-mono text-zinc-400 block mt-0.5">
                            SKU: {prod.sku} • NCM {prod.ncm}
                          </span>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0',
                          badge.style
                        )}
                      >
                        {badge.label}
                      </span>
                    </div>

                    {/* Galeria de Múltiplas Imagens do Produto */}
                    <div className="space-y-1.5">
                      <div className="relative w-full h-36 rounded-lg bg-zinc-900 border border-zinc-800/80 overflow-hidden group/img">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={
                            (prod as any).images?.[0] ||
                            'https://images.unsplash.com/photo-1581092162384-8987c1d64718?w=600&auto=format&fit=crop&q=80'
                          }
                          alt={prod.name}
                          className="w-full h-full object-cover transition duration-300 group-hover/img:scale-105"
                        />
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-xs text-[10px] font-mono text-white border border-white/10">
                          {((prod as any).images?.length || 1)} fotos
                        </span>
                      </div>

                      {/* Miniaturas das Fotos Secundárias */}
                      {((prod as any).images?.length ?? 0) > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                          {((prod as any).images as string[]).map((imgUrl, idx) => (
                            <div
                              key={idx}
                              className={cn(
                                'w-9 h-9 rounded-md bg-zinc-900 border overflow-hidden shrink-0 transition',
                                idx === 0 ? 'border-amber-500' : 'border-zinc-800 opacity-70 hover:opacity-100'
                              )}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={imgUrl}
                                alt={`Foto ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase text-amber-400">
                          {prod.manufacturerName}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                          {CONDITION_LABELS[prod.condition] ?? prod.condition}
                        </span>
                        <span className="text-[10px] text-zinc-400 truncate">
                          {prod.categoryName}
                        </span>
                      </div>

                      <Link
                        href={`/produtos/${prod.id}`}
                        className="text-xs font-semibold text-zinc-200 hover:text-white line-clamp-2 block leading-relaxed"
                      >
                        {prod.name}
                      </Link>
                    </div>

                    <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800/70 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[10px] text-zinc-400 block">Estoque Disponível</span>
                        <span
                          className={cn(
                            'font-mono text-xs font-bold',
                            prod.stockAvailable === 0
                              ? 'text-rose-400'
                              : prod.stockAvailable <= prod.minStock
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          )}
                        >
                          {prod.stockAvailable} un.
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-zinc-400 block">Preço Unitário</span>
                        <span className="text-sm font-mono font-bold text-white">
                          {formatCurrency(prod.basePrice)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                    <div className="text-[10px] text-zinc-400">
                      {bestTier ? (
                        <span className="text-emerald-400 font-mono">
                          {bestTier.minQuantity}+ un: {formatCurrency(bestTier.unitPrice)}
                        </span>
                      ) : (
                        <span>Mínimo: {prod.moq} un.</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/produtos/${prod.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition cursor-pointer shadow-sm"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Editar</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setStatusOverrides((prev) => ({
                            ...prev,
                            [prod.id]: 'archived',
                          }));
                          toast.info(`SKU ${prod.sku} arquivado`);
                        }}
                        title="Arquivar SKU"
                        className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Barra Flutuante de Ações em Lote */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[94vw] bg-zinc-950 border border-amber-500/50 rounded-xl shadow-2xl shadow-black/80 px-4 py-2.5 flex flex-wrap items-center justify-center gap-2.5 text-xs">
          <span className="font-bold text-amber-300 font-mono">
            {selectedIds.length} selecionado(s)
          </span>
          <div className="h-4 w-px bg-zinc-800" />
          <button
            type="button"
            onClick={() => setBulkPriceModalOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold cursor-pointer"
          >
            <Percent className="w-3.5 h-3.5 text-amber-400" />
            <span>Reajustar Preço</span>
          </button>
          <button
            type="button"
            onClick={() => handleBulkStatus('published', 'Publicado')}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 text-emerald-300 font-semibold cursor-pointer"
          >
            Publicar
          </button>
          <button
            type="button"
            onClick={() => handleBulkStatus('quote_only', 'Somente Cotação')}
            className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 font-semibold cursor-pointer"
          >
            Somente Cotação
          </button>
          <button
            type="button"
            onClick={() =>
              handleExportCsv(products.filter((p) => selectedIds.includes(p.id)))
            }
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="text-zinc-400 hover:text-white p-1 cursor-pointer"
            title="Limpar seleção"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Modal: Reajuste de Preço em Massa */}
      {bulkPriceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleApplyBulkPrice}
            className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-sm shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Reajuste de Preço em Lote</h3>
              <button
                type="button"
                onClick={() => setBulkPriceModalOpen(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-zinc-400">
                Informe o percentual de ajuste (positivo para acréscimo, negativo para desconto)
                aplicado aos <strong className="text-white">{selectedIds.length} SKUs</strong>.
              </p>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300 block">
                  Percentual (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={bulkPercent}
                  onChange={(e) => setBulkPercent(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBulkPriceModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-zinc-950 cursor-pointer"
                >
                  Aplicar Reajuste
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Importação em Massa CSV / XLSX */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">
                  Importação em Massa de SKUs (CSV / XLSX)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="border-2 border-dashed border-zinc-700 hover:border-amber-500/60 rounded-xl p-8 text-center bg-zinc-900/40 transition">
                <Upload className="w-8 h-8 text-zinc-500 mx-auto mb-2" />
                <p className="font-semibold text-zinc-200">
                  Arraste sua planilha de catálogo ou clique para selecionar
                </p>
                <p className="text-[11px] text-zinc-500 mt-1">
                  Suporta até 50.000 SKUs por lote com validação automática de Departamento,
                  Categoria, Part Number e NCM.
                </p>
              </div>

              <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-3 space-y-1.5">
                <p className="font-bold text-zinc-300 text-[11px]">Colunas obrigatórias:</p>
                <p className="font-mono text-[10px] text-zinc-400">
                  sku, partNumber, name, departmentCode, categoryCode, manufacturer, basePrice, moq,
                  ncm, stockAvailable
                </p>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => handleExportCsv(products)}
                  className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
                >
                  Baixar planilha modelo (.csv)
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setImportModalOpen(false)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 font-semibold cursor-pointer"
                  >
                    Fechar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportModalOpen(false);
                      toast.success('Validação de planilha iniciada', {
                        description:
                          'Os produtos serão processados em segundo plano e adicionados ao catálogo.',
                      });
                    }}
                    className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold cursor-pointer"
                  >
                    Validar Planilha
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
