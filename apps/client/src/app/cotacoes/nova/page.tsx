'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2, Upload, Send, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { createQuote } from '@/lib/firestore/consumerService';
import { Button } from '@/components/ui/Button';

interface RfqItem {
  id: string;
  partNumber: string;
  description: string;
  quantity: number;
}

export default function NovaCotacaoPage() {
  const { firebaseUser } = useAuth();
  const [title, setTitle] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [notes, setNotes] = useState('');
  const [bomFileName, setBomFileName] = useState<string | null>(null);
  const [items, setItems] = useState<RfqItem[]>([
    { id: '1', partNumber: '', description: '', quantity: 1 },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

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
    if (!firebaseUser) return;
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
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-slate-900">Cotação (RFQ) enviada!</h2>
          <p className="text-sm text-slate-600 mt-2">
            Nossa equipe técnica recebeu sua solicitação e enviará o orçamento com condições comerciais em breve.
          </p>
          <Link
            href="/cotacoes"
            className="mt-6 inline-block w-full py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            Acompanhar minhas cotações
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <Link
            href="/cotacoes"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para cotações
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">Nova Solicitação de Cotação (RFQ)</h1>
          <p className="text-sm text-slate-500">
            Informe os Part Numbers ou anexe sua lista de materiais (BOM) para receber um orçamento personalizado.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Título / Projeto *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Painel de Automação Linha 3"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prazo de entrega desejado
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Upload de Lista de Materiais (BOM / CSV / Excel / PDF)
              </label>
              <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:border-blue-500 hover:bg-blue-50/30 transition-colors">
                <Upload className="w-4 h-4 text-slate-500" />
                <span className="text-xs font-medium text-slate-600">
                  {bomFileName ? `Arquivo selecionado: ${bomFileName}` : 'Clique para anexar planilha BOM ou especificação técnica'}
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

          {/* Itens */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Itens da Cotação</h2>
              <Button type="button" variant="outline" onClick={addItem} className="text-xs inline-flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" />
                Adicionar item
              </Button>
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
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      placeholder="Descrição ou item especial"
                      value={item.description}
                      onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      min={1}
                      required
                      value={item.quantity}
                      onChange={(e) => updateItem(item.id, 'quantity', Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-2 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Observações técnicas / Condições comerciais desejadas
              </label>
              <textarea
                rows={3}
                placeholder="Ex: Necessito faturamento para 30 dias e certificado de calibração..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" className="inline-flex items-center gap-2 px-6 py-2.5">
              <Send className="w-4 h-4" />
              Enviar Solicitação de Cotação
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
