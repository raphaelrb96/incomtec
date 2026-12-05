'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Boxes,
  Search,
  Warehouse,
  AlertTriangle,
  CheckCircle2,
  ArrowDownUp,
  History,
  Download,
  X,
  Database,
  Sparkles,
  PackageCheck,
  Lock,
  TrendingUp,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { inventoryRepo } from '@/lib/firestore/repository';
import type { AdminMockData } from '@/contexts/MockModeContext';
import { cn } from '@/lib/utils';

type InventoryItem = AdminMockData['inventoryItems'][number];
type InventoryLocation = InventoryItem['locations'][number];
type MovementRecord = AdminMockData['inventoryMovements'][number];

const MOVEMENT_LABELS: Record<string, { label: string; tone: string }> = {
  purchase_entry: { label: 'Entrada Compra', tone: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30' },
  sales_reservation: { label: 'Reserva Pedido', tone: 'text-amber-300 bg-amber-500/15 border-amber-500/30' },
  sales_dispatch: { label: 'Expedição NF-e', tone: 'text-amber-300 bg-amber-500/15 border-amber-500/30' },
  manual_adjustment: { label: 'Ajuste Inventário', tone: 'text-orange-300 bg-orange-500/15 border-orange-500/30' },
  rma_return: { label: 'Retorno RMA', tone: 'text-orange-300 bg-orange-500/15 border-orange-500/30' },
};

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<MovementRecord[]>([]);

  // Filtros
  const [search, setSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState<string>('all');
  const [healthFilter, setHealthFilter] = useState<
    'all' | 'healthy' | 'supplier_only' | 'low' | 'rupture'
  >('all');
  const [abcFilter, setAbcFilter] = useState<'all' | 'A' | 'B' | 'C'>('all');

  // Modais / Drawers
  const [kardexSku, setKardexSku] = useState<string | null>(null);
  const [moveTargetItem, setMoveTargetItem] = useState<InventoryItem | null>(null);
  const [moveType, setMoveType] = useState<'purchase_entry' | 'sales_dispatch' | 'manual_adjustment'>('purchase_entry');
  const [moveQty, setMoveQty] = useState<number>(10);
  const [moveReason, setMoveReason] = useState<string>('');
  const [moveWarehouseId, setMoveWarehouseId] = useState<string>('wh-jvl');

  const warehouses = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((it) =>
      it.locations.forEach((loc) => map.set(loc.warehouseId, loc.warehouseName))
    );
    return Array.from(map.entries()).map(([id, name]) => ({ id, name, code: id.toUpperCase() }));
  }, [items]);

  useEffect(() => {
    const unsub = inventoryRepo.subscribe(
      (docs) => {
        setItems(
          docs.map((d) => ({
            ...(d as unknown as InventoryItem),
            sku: String(d.sku || d.id),
            partNumber: String(d.partNumber || d.sku || '—'),
            name: String(d.name || 'Item sem nome'),
            manufacturer: String(d.manufacturer || d.manufacturerName || 'Diversos'),
            abcClass: String(d.abcClass || d.abcCurve || 'C'),
            minStock: Number(d.minStock ?? 0),
            supplierStock: Number(d.supplierStock ?? 0),
            supplierLeadTimeDays: Number(d.supplierLeadTimeDays ?? 7),
            locations: Array.isArray(d.locations)
              ? (d.locations as InventoryLocation[])
              : [
                  {
                    warehouseId: 'wh-jvl',
                    warehouseName: 'CD Principal',
                    bin: String(d.bin || 'A1'),
                    onHand: Number(d.onHand ?? d.available ?? 0),
                    reserved: Number(d.reserved ?? 0),
                    available: Number(d.available ?? 0),
                  },
                ],
          }))
        );
      },
      () => setItems([])
    );
    return () => unsub();
  }, []);

  const enrichedItems = useMemo(() => {
    return items
      .map((item) => {
        const relevantLocations =
          warehouseFilter === 'all'
            ? item.locations
            : item.locations.filter((l) => l.warehouseId === warehouseFilter);

        const totalOnHand = relevantLocations.reduce((acc, l) => acc + l.onHand, 0);
        const totalReserved = relevantLocations.reduce((acc, l) => acc + l.reserved, 0);
        const totalAvailable = relevantLocations.reduce((acc, l) => acc + l.available, 0);

        const health: 'healthy' | 'supplier_only' | 'low' | 'rupture' =
          totalAvailable === 0
            ? item.supplierStock > 0
              ? 'supplier_only'
              : 'rupture'
            : totalAvailable <= item.minStock
            ? 'low'
            : 'healthy';

        return {
          ...item,
          relevantLocations,
          totalOnHand,
          totalReserved,
          totalAvailable,
          health,
        };
      })
      .filter((item) => {
        if (warehouseFilter !== 'all' && item.relevantLocations.length === 0) return false;
        if (healthFilter !== 'all' && item.health !== healthFilter) return false;
        if (abcFilter !== 'all' && item.abcClass !== abcFilter) return false;

        const term = search.trim().toLowerCase();
        if (!term) return true;
        return (
          item.sku.toLowerCase().includes(term) ||
          item.partNumber.toLowerCase().includes(term) ||
          item.name.toLowerCase().includes(term) ||
          item.manufacturer.toLowerCase().includes(term)
        );
      });
  }, [items, warehouseFilter, healthFilter, abcFilter, search]);

  const totals = useMemo(() => {
    const onHand = enrichedItems.reduce((acc, i) => acc + i.totalOnHand, 0);
    const reserved = enrichedItems.reduce((acc, i) => acc + i.totalReserved, 0);
    const available = enrichedItems.reduce((acc, i) => acc + i.totalAvailable, 0);
    const supplierTotal = enrichedItems.reduce((acc, i) => acc + i.supplierStock, 0);
    const supplierOnlyCount = enrichedItems.filter((i) => i.health === 'supplier_only').length;
    const critical = enrichedItems.filter(
      (i) => i.health === 'rupture' || i.health === 'low'
    ).length;
    return { onHand, reserved, available, supplierTotal, supplierOnlyCount, critical };
  }, [enrichedItems]);

  const kardexHistory = useMemo(() => {
    if (!kardexSku) return [];
    return movements.filter((m) => m.sku === kardexSku);
  }, [movements, kardexSku]);

  const handleOpenMoveModal = (item: InventoryItem) => {
    setMoveTargetItem(item);
    setMoveWarehouseId(item.locations[0]?.warehouseId ?? warehouses[0]?.id ?? 'wh-jvl');
    setMoveType('purchase_entry');
    setMoveQty(10);
    setMoveReason('');
  };

  const handleConfirmMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTargetItem || moveQty <= 0) return;

    const delta = moveType === 'sales_dispatch' ? -moveQty : moveQty;
    const whName =
      warehouses.find((w) => w.id === moveWarehouseId)?.name ?? 'CD Principal – Joinville / SC';

    let prevTotal = 0;
    let nextTotal = 0;

    setItems((prev) =>
      prev.map((item) => {
        if (item.sku !== moveTargetItem.sku) return item;
        prevTotal = item.locations.reduce((acc, l) => acc + l.available, 0);

        const exists = item.locations.some((l) => l.warehouseId === moveWarehouseId);
        const updatedLocations = exists
          ? item.locations.map((loc) => {
              if (loc.warehouseId !== moveWarehouseId) return loc;
              const newOnHand = Math.max(0, loc.onHand + delta);
              const newAvailable = Math.max(0, newOnHand - loc.reserved);
              return { ...loc, onHand: newOnHand, available: newAvailable };
            })
          : [
              ...item.locations,
              {
                warehouseId: moveWarehouseId,
                warehouseName: whName,
                bin: 'NOVO-01',
                onHand: Math.max(0, delta),
                reserved: 0,
                available: Math.max(0, delta),
              },
            ];

        nextTotal = updatedLocations.reduce((acc, l) => acc + l.available, 0);
        return { ...item, locations: updatedLocations };
      })
    );

    const newMovement: MovementRecord = {
      id: `mov-${Date.now()}`,
      sku: moveTargetItem.sku,
      type: moveType,
      quantity: delta,
      previousQty: prevTotal,
      newQty: nextTotal,
      warehouseName: whName,
      reference: moveReason.trim() || 'Ajuste operacional manual',
      performedBy: 'Operador Central',
      timestamp: 'Agora',
    };

    setMovements((prev) => [newMovement, ...prev]);
    setMoveTargetItem(null);
    toast.success(`Movimentação registrada para ${moveTargetItem.sku}`, {
      description: `${delta > 0 ? '+' : ''}${delta} un. em ${whName}. Kardex atualizado.`,
    });
  };

  const handleExportAbcCsv = () => {
    if (enrichedItems.length === 0) {
      toast.info('Nenhum item para exportar.');
      return;
    }
    const header = 'SKU,PartNumber,Produto,CurvaABC,Fisico,Reservado,Disponivel,EstoqueMinimo,Status\n';
    const rows = enrichedItems
      .map(
        (i) =>
          `"${i.sku}","${i.partNumber}","${i.name}","${i.abcClass}",${i.totalOnHand},${i.totalReserved},${i.totalAvailable},${i.minStock},"${i.health}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'incomtec-estoque-curva-abc.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Relatório Curva ABC exportado em CSV');
  };

  return (
    <AdminShell
      title="Controle de Estoque"
      subtitle="Saldos por depósito, itens reservados, atendimento via fornecedor e histórico de movimentações"
      actions={
        <button
          type="button"
          onClick={handleExportAbcCsv}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 text-xs font-semibold transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-emerald-400" />
          <span>Exportar Planilha</span>
        </button>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {/* KPIs Consolidados de Estoque */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Saldo Físico Total
              </p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {totals.onHand.toLocaleString('pt-BR')} un.
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Boxes className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Reservado p/ Pedidos
              </p>
              <p className="text-xl font-black font-mono text-amber-300 mt-1">
                {totals.reserved.toLocaleString('pt-BR')} un.
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Lock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Disponível p/ Venda
              </p>
              <p className="text-xl font-black font-mono text-emerald-300 mt-1">
                {totals.available.toLocaleString('pt-BR')} un.
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <PackageCheck className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Via Fornecedor (Venda Ativa)
              </p>
              <p className="text-xl font-black font-mono text-orange-300 mt-1">
                {totals.supplierTotal.toLocaleString('pt-BR')} un.
              </p>
              <p className="text-[10px] text-zinc-500 mt-0.5">
                {totals.supplierOnlyCount} itens com envio direto do fornecedor
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-orange-500/10 text-orange-400">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* Barra de Filtros: Depósito, Saúde, Curva ABC e Busca */}
        <section className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código, produto ou fabricante..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="relative flex items-center">
              <Warehouse className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 pointer-events-none" />
              <select
                value={warehouseFilter}
                onChange={(e) => setWarehouseFilter(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-6 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="all">Todos os Depósitos</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={abcFilter}
              onChange={(e) => setAbcFilter(e.target.value as 'all' | 'A' | 'B' | 'C')}
              className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="all">Curva ABC: Todas</option>
              <option value="A">Classe A (Alto Giro)</option>
              <option value="B">Classe B (Giro Médio)</option>
              <option value="C">Classe C (Baixo Giro)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'healthy', label: 'Pronta Entrega' },
                { id: 'supplier_only', label: 'Via Fornecedor' },
                { id: 'low', label: 'Ressuprimento' },
                { id: 'rupture', label: 'Ruptura Total' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setHealthFilter(opt.id)}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg border transition cursor-pointer',
                  healthFilter === opt.id
                    ? opt.id === 'rupture'
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      : opt.id === 'supplier_only'
                      ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
                      : opt.id === 'low'
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Lista de Cards de Estoque Multi-CD */}
        {enrichedItems.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhum saldo de estoque encontrado no Firestore
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Os itens cadastrados na coleção <code className="text-zinc-300">inventory</code> aparecerão aqui em tempo real.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {enrichedItems.map((item) => (
              <div
                key={item.sku}
                className={cn(
                  'bg-zinc-950 hover:bg-zinc-900/90 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col justify-between space-y-4 shadow-xs',
                  item.health === 'rupture' && 'border-rose-500/40 bg-rose-950/10',
                  item.health === 'low' && 'border-amber-500/40 bg-amber-950/10'
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-sm text-white truncate">
                        {item.partNumber}
                      </div>
                      <p className="text-xs text-zinc-300 font-medium line-clamp-1 mt-0.5">
                        {item.name}
                      </p>
                      <div className="text-[10px] font-mono text-zinc-400 mt-0.5">
                        {item.sku} • {item.manufacturer}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border',
                          item.health === 'rupture' &&
                            'bg-rose-500/15 text-rose-300 border-rose-500/30',
                          item.health === 'supplier_only' &&
                            'bg-orange-500/15 text-orange-300 border-orange-500/30',
                          item.health === 'low' &&
                            'bg-amber-500/15 text-amber-300 border-amber-500/30',
                          item.health === 'healthy' &&
                            'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        )}
                      >
                        {item.health === 'rupture'
                          ? 'Ruptura Total'
                          : item.health === 'supplier_only'
                          ? 'Via Fornecedor'
                          : item.health === 'low'
                          ? 'Repor CD'
                          : 'Pronta Entrega'}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center justify-center w-5 h-5 rounded font-mono text-[10px] font-black border',
                          item.abcClass === 'A' &&
                            'bg-amber-500/15 text-amber-300 border-amber-500/30',
                          item.abcClass === 'B' &&
                            'bg-zinc-800 text-zinc-300 border-zinc-700',
                          item.abcClass === 'C' &&
                            'bg-zinc-900 text-zinc-500 border-zinc-800'
                        )}
                        title={`Curva ${item.abcClass}`}
                      >
                        {item.abcClass}
                      </span>
                    </div>
                  </div>

                  {/* Grid de Saldos do Item */}
                  <div className="grid grid-cols-3 gap-2 bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800/70 text-center text-xs">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Físico</span>
                      <span className="font-mono text-xs font-bold text-zinc-300">
                        {item.totalOnHand}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Reservado</span>
                      <span className="font-mono text-xs font-bold text-amber-300">
                        {item.totalReserved}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">Disponível</span>
                      <span className="font-mono text-sm font-black text-white">
                        {item.totalAvailable}
                      </span>
                    </div>
                  </div>

                  {/* Depósitos e Endereçamento */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                      Localização nos Depósitos:
                    </span>
                    <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                      {item.relevantLocations.map((loc) => (
                        <div
                          key={loc.warehouseId}
                          className="text-[11px] bg-zinc-900/50 p-1.5 rounded border border-zinc-800/60 flex items-center justify-between gap-1.5"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-mono px-1.5 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-amber-300 text-[10px] font-bold">
                              {loc.bin}
                            </span>
                            <span className="truncate text-zinc-300">
                              {loc.warehouseName}
                            </span>
                          </div>
                          <span className="font-mono text-white font-bold shrink-0">
                            {loc.available} un.
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Fornecedor / Fábrica */}
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-1 border-t border-zinc-800/70">
                    <span>Estoque Fornecedor: <strong className="text-zinc-200 font-mono">{item.supplierStock} un.</strong></span>
                    <span>Prazo: <strong className="text-zinc-200 font-mono">{item.leadTimeDays}d úteis</strong></span>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setKardexSku(item.sku)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold transition cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Histórico</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenMoveModal(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition cursor-pointer shadow-sm"
                  >
                    <ArrowDownUp className="w-3.5 h-3.5" />
                    <span>Movimentar</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal: Movimentação Rápida de Estoque */}
      {moveTargetItem && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmMovement}
            className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-md shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Movimentar Estoque</h3>
                <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {moveTargetItem.sku} • {moveTargetItem.partNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoveTargetItem(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-zinc-300 block">Tipo de Movimentação</label>
                <select
                  value={moveType}
                  onChange={(e) =>
                    setMoveType(
                      e.target.value as 'purchase_entry' | 'sales_dispatch' | 'manual_adjustment'
                    )
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200"
                >
                  <option value="purchase_entry">Entrada por Compra / Recebimento (+)</option>
                  <option value="sales_dispatch">Saída Manual / Expedição (-)</option>
                  <option value="manual_adjustment">Ajuste Positivo de Inventário (+)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-semibold text-zinc-300 block">Depósito</label>
                  <select
                    value={moveWarehouseId}
                    onChange={(e) => setMoveWarehouseId(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-2 text-zinc-200"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-zinc-300 block">Quantidade (un.)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={moveQty}
                    onChange={(e) => setMoveQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 font-mono font-bold text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-zinc-300 block">
                  Justificativa / Documento (NF-e ou OC)
                </label>
                <input
                  type="text"
                  value={moveReason}
                  onChange={(e) => setMoveReason(e.target.value)}
                  placeholder="Ex: OC-2026-0415 Recebimento Siemens"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMoveTargetItem(null)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Confirmar Lançamento</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Drawer Lateral: Kardex Digital (Histórico de Movimentações) */}
      {kardexSku && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-zinc-950 border-l border-zinc-800 h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-amber-400" />
                  Histórico de Movimentações — {kardexSku}
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Registro completo de entradas, reservas e saídas deste produto
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKardexSku(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {kardexHistory.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-500">
                  Nenhuma movimentação registrada ainda para este SKU.
                </div>
              ) : (
                kardexHistory.map((mov) => {
                  const meta = MOVEMENT_LABELS[mov.type] ?? {
                    label: mov.type,
                    tone: 'text-zinc-300 bg-zinc-800 border-zinc-700',
                  };
                  return (
                    <div
                      key={mov.id}
                      className="p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            'text-[10px] font-bold px-2 py-0.5 rounded-full border',
                            meta.tone
                          )}
                        >
                          {meta.label}
                        </span>
                        <span
                          className={cn(
                            'font-mono font-black text-sm',
                            mov.quantity > 0 ? 'text-emerald-400' : 'text-rose-400'
                          )}
                        >
                          {mov.quantity > 0 ? `+${mov.quantity}` : mov.quantity} un.
                        </span>
                      </div>
                      <p className="text-zinc-200 font-medium">{mov.reference}</p>
                      <div className="flex items-center justify-between text-[10px] text-zinc-400">
                        <span>{mov.warehouseName}</span>
                        <span className="font-mono">
                          Saldo: {mov.previousQty} → <strong className="text-white">{mov.newQty}</strong>
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-1 border-t border-zinc-800/70">
                        <span>Por: {mov.performedBy}</span>
                        <span>{mov.timestamp}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
