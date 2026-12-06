'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  Plus,
  AlertCircle,
  ArrowLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getUserQuotes, type QuoteRecord } from '@/lib/firestore/consumerService';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';

type QuoteStatus = QuoteRecord['status'];

const STATUS_BADGE: Record<QuoteStatus, string> = {
  Rascunho: 'bg-slate-100 text-slate-700',
  'Em Análise': 'bg-amber-50 text-amber-700 border border-amber-200',
  'Orçamento Recebido': 'bg-amber-100 text-amber-900 border border-amber-300',
  Aprovada: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Expirada: 'bg-rose-50 text-rose-700 border border-rose-200',
};

export default function CotacoesPage() {
  const { firebaseUser } = useAuth();
  const [quotes, setQuotes] = useState<Array<QuoteRecord & { id: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'Todas' | QuoteStatus>('Todas');

  useEffect(() => {
    if (!firebaseUser) return;
    getUserQuotes(firebaseUser.uid)
      .then(setQuotes)
      .finally(() => setLoading(false));
  }, [firebaseUser]);

  const tabs: Array<'Todas' | QuoteStatus> = [
    'Todas',
    'Orçamento Recebido',
    'Em Análise',
    'Aprovada',
    'Rascunho',
    'Expirada',
  ];

  const filteredQuotes =
    activeTab === 'Todas'
      ? quotes
      : quotes.filter((q) => q.status === activeTab);

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        <main className="max-w-5xl w-full mx-auto py-8 px-4 sm:px-6 flex-1 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-amber-600 mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar para a vitrine
              </Link>
              <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
                <FileText className="w-6 h-6 text-amber-600" />
                Minhas Cotações & Orçamentos
              </h1>
              <p className="text-sm text-slate-500">
                Acompanhe suas solicitações, negocie e aprove orçamentos online.
              </p>
            </div>

            <Link
              href="/cotacoes/nova"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              Nova Cotação
            </Link>
          </div>

          {/* Abas de Status */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {tabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                  activeTab === tab
                    ? 'bg-zinc-900 text-amber-400 border-zinc-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-amber-400'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
              ))}
            </div>
          ) : filteredQuotes.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
              <FileText className="w-8 h-8 text-amber-500 mx-auto" />
              <p className="text-sm font-bold text-slate-800">
                Nenhuma cotação encontrada neste filtro.
              </p>
              <Link
                href="/cotacoes/nova"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-600 hover:underline"
              >
                Solicitar primeira cotação
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredQuotes.map((quote) => (
                <Link
                  key={quote.id}
                  href={`/cotacoes/${quote.id}`}
                  className="block bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-amber-400 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-xs font-mono font-bold text-slate-900">
                          {quote.code}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${STATUS_BADGE[quote.status]}`}
                        >
                          {quote.status}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-1.5">
                        {quote.title}
                      </h3>
                      <div className="flex items-center gap-4 text-xs text-slate-500 mt-1">
                        <span>{quote.items?.length ?? 0} itens</span>
                        {quote.validUntil && quote.status === 'Orçamento Recebido' && (
                          <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Válida até {quote.validUntil}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      {quote.totalValue ? (
                        <div className="text-right">
                          <span className="block text-[11px] text-slate-400">Valor orçado</span>
                          <span className="text-lg font-black text-slate-900">
                            R$ {quote.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">
                          Aguardando precificação
                        </span>
                      )}
                      <ChevronRight className="w-5 h-5 text-slate-400" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
