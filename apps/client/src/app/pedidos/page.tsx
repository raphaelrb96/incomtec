'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Package,
  ArrowLeft,
  Download,
  RefreshCw,
  Truck,
  FileText,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getUserOrders, type OrderRecord } from '@/lib/firestore/consumerService';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';

type OrderStatus = OrderRecord['status'];

export default function PedidosPage() {
  const { firebaseUser } = useAuth();
  const [orders, setOrders] = useState<Array<OrderRecord & { id: string }>>([]);
  const [filter, setFilter] = useState<'Todos' | OrderStatus>('Todos');

  useEffect(() => {
    if (!firebaseUser) return;
    getUserOrders(firebaseUser.uid).then(setOrders);
  }, [firebaseUser]);

  const filtered =
    filter === 'Todos' ? orders : orders.filter((o) => o.status === filter);

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-[#fafaf9] flex flex-col text-zinc-900">
        <DynamicHeader />
        <div className="max-w-5xl w-full mx-auto py-8 px-4 sm:px-6 flex-1 space-y-6">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para a vitrine
          </Link>
          <h1 className="text-2xl font-bold text-zinc-900 flex items-center gap-2">
            <Package className="w-6 h-6 text-[#9b111e]" />
            Meus Pedidos & Notas Fiscais
          </h1>
          <p className="text-sm text-zinc-500">
            Acompanhe entregas, baixe DANFE/XML e faça recompras rápidas.
          </p>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(['Todos', 'Em Separação', 'Faturado / NF-e', 'Em Transporte', 'Entregue'] as const).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                  filter === tab
                    ? 'bg-[#9b111e] text-white border-[#9b111e] shadow-sm'
                    : 'bg-white text-zinc-700 border-zinc-200 hover:border-[#9b111e]/40 hover:text-[#9b111e]'
                }`}
              >
                {tab}
              </button>
            )
          )}
        </div>

        <div className="space-y-4">
          {filtered.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-mono font-bold text-zinc-900">
                    #{order.code}
                  </span>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-[#9b111e] border border-rose-200 inline-flex items-center gap-1">
                    <Truck className="w-3 h-3" />
                    {order.status}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-1">
                  Realizado em {order.date} · {order.payment}
                </p>
                <p className="text-base font-bold text-zinc-900 mt-1.5">
                  R$ {order.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {order.hasNfe && (
                  <>
                    <button
                      type="button"
                      className="px-3.5 py-2 rounded-xl border border-zinc-300 bg-white hover:border-[#9b111e] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      DANFE (PDF)
                    </button>
                    <button
                      type="button"
                      className="px-3.5 py-2 rounded-xl border border-zinc-300 bg-white hover:border-[#9b111e] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      XML
                    </button>
                  </>
                )}
                <Link
                  href="/carrinho"
                  className="px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Comprar novamente
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
      <DynamicFooter />
    </div>
    </ThemeTokenInjector>
  );
}
