'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  Plus,
  Clock,
  AlertCircle,
  ArrowLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getUserQuotes, type QuoteRecord } from '@/lib/firestore/consumerService';
import { Button } from '@/components/ui/Button';

type QuoteStatus = QuoteRecord['status'];

const STATUS_BADGE: Record<QuoteStatus, string> = {
  Rascunho: 'bg-slate-100 text-slate-700',
  'Em Análise': 'bg-amber-50 text-amber-700 border border-amber-200',
  'Orçamento Recebido': 'bg-blue-50 text-blue-700 border border-blue-200',
  Aprovada: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Expirada: 'bg-red-50 text-red-700 border border-red-200',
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
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar para a vitrine
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-6 h-6 text-blue-600" />
              Minhas Cotações & Orçamentos
            </h1>
            <p className="text-sm text-slate-500">
              Acompanhe suas solicitações (RFQ), negocie e aprove orçamentos online.
            </p>
          </div>

          <Link href="/cotacoes/nova">
            <Button className="inline-flex items-center gap-2 text-xs">
              <Plus className="w-4 h-4" />
              Nova Cotação (RFQ)
            </Button>
          </Link>
        </div>

        {/* Abas de Status */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                activeTab === tab
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Lista */}
        <div className="space-y-3">
          {filteredQuotes.map((quote) => (
            <Link
              key={quote.id}
              href={`/cotacoes/${quote.id}`}
              className="block bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-blue-400 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-xs font-mono font-bold text-slate-900">
                      {quote.code}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${STATUS_BADGE[quote.status]}`}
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
                      <span className="text-lg font-bold text-slate-900">
                        R$ {quote.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400 italic">Aguardando precificação</span>
                  )}
                  <ChevronRight className="w-5 h-5 text-slate-400" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
