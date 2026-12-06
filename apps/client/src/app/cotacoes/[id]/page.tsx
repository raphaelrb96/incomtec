'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  MessageSquare,
  Download,
  ShoppingBag,
  Clock,
} from 'lucide-react';
import {
  getQuoteById,
  updateQuoteStatus,
  type QuoteRecord,
} from '@/lib/firestore/consumerService';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';

export default function DetalheCotacaoPage() {
  const params = useParams<{ id: string }>();
  const [quote, setQuote] = useState<(QuoteRecord & { id: string }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [counterOffer, setCounterOffer] = useState('');
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.id) return;
    getQuoteById(params.id)
      .then(setQuote)
      .finally(() => setLoading(false));
  }, [params?.id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Carregando cotação...
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <p className="text-slate-600 text-sm">Cotação não encontrada.</p>
        <Link href="/cotacoes" className="mt-3 text-sm font-semibold text-blue-600 hover:underline">
          Voltar para cotações
        </Link>
      </div>
    );
  }

  const quotedItems = quote.items ?? [];
  const subtotal = quotedItems.reduce(
    (acc, item) => acc + item.quantity * (item.unitPrice ?? 0),
    0
  );
  const freight = quote.freight ?? 0;
  const total = quote.totalValue ?? subtotal + freight;

  const handleApprove = async () => {
    await updateQuoteStatus(quote.id, { status: 'Aprovada' });
    setQuote({ ...quote, status: 'Aprovada' });
    setActionMessage('Orçamento aprovado! Redirecionando itens com preço travado para o Checkout...');
  };

  const handleSendCounterOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterOffer.trim()) return;
    await updateQuoteStatus(quote.id, { counterOffer });
    setActionMessage('Contraproposta enviada ao vendedor! Você será notificado assim que houver retorno.');
    setCounterOffer('');
  };

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />
        <div className="max-w-4xl w-full mx-auto py-8 px-4 sm:px-6 flex-1 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Link
              href="/cotacoes"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar para cotações
            </Link>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-slate-900">{quote.code}</h1>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                {quote.status}
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {quote.title} {quote.validUntil ? `· Válida até ${quote.validUntil}` : ''}
            </p>
          </div>

          <button
            type="button"
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:border-amber-400 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Baixar Proposta (PDF)
          </button>
        </div>

        {actionMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {actionMessage}
          </div>
        )}

        {/* Tabela de Itens Orçados */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Produto / MPN</th>
                  <th className="py-3 px-4 text-center">Qtd</th>
                  <th className="py-3 px-4 text-right">Preço Unit.</th>
                  <th className="py-3 px-4 text-center">Desconto</th>
                  <th className="py-3 px-4 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {quotedItems.map((item, idx) => (
                  <tr key={`${item.partNumber}-${idx}`}>
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-xs font-semibold text-slate-500 block">
                        {item.partNumber}
                      </span>
                      <span className="font-semibold text-slate-900">{item.description || 'Item solicitado'}</span>
                      {item.leadTime && (
                        <span className="flex items-center gap-1 text-[11px] text-emerald-600 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {item.leadTime}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center font-medium">{item.quantity}</td>
                    <td className="py-3.5 px-4 text-right">
                      {item.unitPrice
                        ? `R$ ${item.unitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                        : 'Aguardando'}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {item.discount ? (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                          -{item.discount}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                      {item.unitPrice
                        ? `R$ ${(item.quantity * item.unitPrice).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-600 space-y-1">
              <p>Subtotal dos itens: <strong>R$ {subtotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></p>
              <p>Frete (Transportadora): <strong>R$ {freight.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong></p>
              <p className="text-base text-slate-900 font-bold pt-1">
                Total da Proposta: R$ {total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>

            <button
              type="button"
              onClick={handleApprove}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              Aprovar e Converter em Pedido
            </button>
          </div>
        </div>

        {/* Contraproposta */}
        <form
          onSubmit={handleSendCounterOffer}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3"
        >
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-600" />
            Solicitar Revisão ou Contraproposta
          </h2>
          <textarea
            rows={2}
            placeholder="Ex: Conseguimos fechar hoje se o frete for CIF ou com prazo D+30..."
            value={counterOffer}
            onChange={(e) => setCounterOffer(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:border-amber-400 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Enviar contraproposta
            </button>
          </div>
        </form>
      </div>
      <DynamicFooter />
    </div>
    </ThemeTokenInjector>
  );
}
