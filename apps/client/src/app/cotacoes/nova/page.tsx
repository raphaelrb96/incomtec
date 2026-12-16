'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Plus, Trash2, Upload, Send, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { createQuote } from '@/lib/firestore/consumerService';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';

interface RfqItem {
  id: string;
  partNumber: string;
  description: string;
  quantity: number;
}

function NovaCotacaoContent() {
  const searchParams = useSearchParams();
  const mpnParam = searchParams?.get('mpn') || '';
  const categoriaParam = searchParams?.get('categoria') || '';
  const marcaParam = searchParams?.get('marca') || '';

  const { firebaseUser, openAuthModal } = useAuth();
  const [title, setTitle] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [bomFileName, setBomFileName] = useState<string | null>(null);
  const [items, setItems] = useState<RfqItem[]>([
    { id: '1', partNumber: '', description: '', quantity: 1 },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (mpnParam) {
      setItems([{ id: '1', partNumber: mpnParam, description: '', quantity: 1 }]);
      setTitle((prev) => prev || `Cotação ${mpnParam}`);
    } else if (categoriaParam) {
      setTitle((prev) => prev || `Cotação - ${categoriaParam}`);
    } else if (marcaParam) {
      setTitle((prev) => prev || `Cotação - ${marcaParam}`);
    }
  }, [mpnParam, categoriaParam, marcaParam]);

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { id: String(Date.now()), partNumber: '', description: '', quantity: 1 },
    ]);
  };

  const removeItem = (id: string) => {
    if (items.length === 1) return;
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const updateItem = (id: string, field: keyof RfqItem, value: string | number) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!firebaseUser) {
      openAuthModal();
      return;
    }
    setSubmitting(true);
    try {
      await createQuote({
        userId: firebaseUser.uid,
        code: `RFQ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        title,
        items: items.map(({ partNumber, description, quantity }) => ({
          partNumber,
          description,
          quantity,
        })),
        targetDate,
        notes,
        bomFileName,
        status: 'Em Análise',
      });
      setSubmitted(true);
    } catch {
      setSubmitError('Não foi possível enviar a cotação. Tente novamente em instantes.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-[#fafaf9] flex flex-col text-zinc-900">
        <DynamicHeader />

        <main className="max-w-4xl w-full mx-auto py-8 px-4 sm:px-6 flex-1 space-y-6">
          {submitted ? (
            <div className="max-w-md mx-auto bg-white rounded-2xl border border-zinc-200 p-8 text-center shadow-sm my-8">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
              <h2 className="text-xl font-black text-zinc-900">Cotação enviada!</h2>
              <p className="text-sm text-zinc-600 mt-2">
                Nossa equipe recebeu sua solicitação e enviará o orçamento com valores e prazos em breve.
              </p>
              <Link
                href="/cotacoes"
                className="mt-6 inline-block w-full py-3 px-4 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold"
              >
                Acompanhar minhas cotações
              </Link>
            </div>
          ) : (
            <>
              <div>
                <Link
                  href="/cotacoes"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-[#9b111e] mb-2"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Voltar para cotações
                </Link>
                <h1 className="text-2xl font-black text-zinc-900">
                  Nova Solicitação de Cotação
                </h1>
                <p className="text-sm text-zinc-500">
                  Informe os códigos (Part Number / SKU) ou anexe sua lista de materiais para receber uma proposta comercial.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {submitError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
                    {submitError}
                  </div>
                )}
                <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1">
                        Título / Projeto *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Painel de Automação"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-[#9b111e]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1">
                        Prazo de entrega desejado
                      </label>
                      <input
                        type="date"
                        value={targetDate}
                        onChange={(e) => setTargetDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-[#9b111e]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                      Anexar Lista de Materiais (CSV / Excel / PDF)
                    </label>
                    <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-zinc-300 rounded-xl cursor-pointer hover:border-[#9b111e] hover:bg-rose-50/30 transition-colors">
                      <Upload className="w-4 h-4 text-zinc-500" />
                      <span className="text-xs font-medium text-zinc-600">
                        {bomFileName
                          ? `Arquivo selecionado: ${bomFileName}`
                          : 'Clique para anexar planilha ou especificação técnica'}
                      </span>
                      <input
                        type="file"
                        className="hidden"
                        accept=".csv,.xlsx,.xls,.pdf"
                        onChange={(e) => setBomFileName(e.target.files?.[0]?.name || null)}
                      />
                    </label>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-extrabold text-zinc-900">Itens da Cotação</h2>
                    <button
                      type="button"
                      onClick={addItem}
                      className="px-3 py-1.5 rounded-xl border border-zinc-300 bg-white hover:border-[#9b111e] text-xs font-bold text-zinc-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar item
                    </button>
                  </div>

                  <div className="space-y-3">
                    {items.map((item) => (
                      <div key={item.id} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-4">
                          <input
                            type="text"
                            required
                            placeholder="Part Number / SKU"
                            value={item.partNumber}
                            onChange={(e) => updateItem(item.id, 'partNumber', e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-xl"
                          />
                        </div>
                        <div className="sm:col-span-5">
                          <input
                            type="text"
                            placeholder="Descrição ou observação do item"
                            value={item.description}
                            onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-xl"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <input
                            type="number"
                            min={1}
                            required
                            value={item.quantity}
                            onChange={(e) => updateItem(item.id, 'quantity', Number(e.target.value))}
                            className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-xl"
                          />
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="p-2 text-zinc-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">
                      Observações técnicas
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Ex: Preciso de entrega urgente ou certificado..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-xl"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    {submitting ? 'Enviando...' : 'Enviar Solicitação de Cotação'}
                  </button>
                </div>
              </form>
            </>
          )}
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}

export default function NovaCotacaoPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#fafaf9] flex items-center justify-center text-sm text-zinc-500">
          Carregando formulário de cotação...
        </div>
      }
    >
      <NovaCotacaoContent />
    </Suspense>
  );
}
