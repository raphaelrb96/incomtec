'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Send,
  FileDown,
  ShoppingCart,
  XCircle,
  AlertTriangle,
  CheckCircle2,
  Building2,
  Mail,
  Phone,
  MapPin,
  Clock,
  Plus,
  Trash2,
  MessageSquare,
  Lock,
  Sparkles,
  Percent,
  Truck,
  CreditCard,
  Calendar,
  X,
  Printer,
  Database,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { useMockMode } from '@/contexts/MockModeContext';
import { formatCurrency, cn } from '@/lib/utils';

interface EditableProposalLine {
  id: string;
  sku: string;
  partNumber: string;
  productName: string;
  manufacturer: string;
  categoryName: string;
  requestedQty: number;
  targetPrice: number;
  offeredSku: string;
  offeredPartNumber: string;
  isAlternative: boolean;
  unitCost: number;
  unitPrice: number;
  leadTimeDays: number;
}

interface ChatMessage {
  id: string;
  senderName: string;
  senderRole: 'client' | 'admin';
  text: string;
  sentAt: string;
  isInternal: boolean;
}

const MIN_MARGIN_FLOOR = 18;

const STATUS_LABELS: Record<string, { label: string; style: string }> = {
  submitted: { label: 'Nova', style: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  under_review: { label: 'Em Análise', style: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  awaiting_supplier: {
    label: 'Aguard. Fornecedor',
    style: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  responded: { label: 'Enviada', style: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  negotiating: {
    label: 'Em Negociação',
    style: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  approved: {
    label: 'Aprovada',
    style: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  rejected: { label: 'Perdida', style: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

const LOSS_REASONS = [
  'Preço acima do concorrente',
  'Prazo de entrega elevado',
  'Indisponibilidade no fornecedor',
  'Projeto cancelado ou adiado pelo cliente',
  'Sem retorno do comprador',
];

function QuoteDetailEditorContent() {
  const params = useParams<{ id: string }>();
  const quoteId = params?.id;
  const { useMockData, setUseMockData, mockData } = useMockMode();

  const sourceQuote = useMemo(() => {
    if (!useMockData) return null;
    return mockData.rfqList.find((q) => q.id === quoteId) ?? null;
  }, [useMockData, mockData.rfqList, quoteId]);

  const [status, setStatus] = useState<string>('under_review');
  const [lines, setLines] = useState<EditableProposalLine[]>([]);
  const [shippingTerms, setShippingTerms] = useState<string>('CIF');
  const [paymentTerms, setPaymentTerms] = useState<string>('Boleto 28/56 dias');
  const [validityDays, setValidityDays] = useState<number>(15);
  const [commercialNotes, setCommercialNotes] = useState<string>(
    'Valores em Reais (BRL) com impostos inclusos conforme NCM. Faturamento sujeito à aprovação de limite de crédito B2B.'
  );

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);

  // Modals
  const [previewOpen, setPreviewOpen] = useState(false);
  const [lossModalOpen, setLossModalOpen] = useState(false);
  const [lossReason, setLossReason] = useState(LOSS_REASONS[0]);

  useEffect(() => {
    if (!sourceQuote) return;
    setStatus(sourceQuote.status);
    setLines(sourceQuote.items.map((item) => ({ ...item })));
    setShippingTerms(sourceQuote.shippingTerms);
    setPaymentTerms(sourceQuote.paymentTermsRequested);
    setValidityDays(sourceQuote.validityDays);
    setMessages(
      sourceQuote.messages.map((m) => ({
        ...m,
        senderRole: m.senderRole === 'client' ? 'client' : 'admin',
      }))
    );
  }, [sourceQuote]);

  // Cálculos de margem e totais em tempo real
  const totals = useMemo(() => {
    const totalCost = lines.reduce((acc, l) => acc + l.unitCost * l.requestedQty, 0);
    const totalPrice = lines.reduce((acc, l) => acc + l.unitPrice * l.requestedQty, 0);
    const grossProfit = totalPrice - totalCost;
    const grossMarginPercent = totalPrice > 0 ? (grossProfit / totalPrice) * 100 : 0;
    const belowFloor = totalPrice > 0 && grossMarginPercent < MIN_MARGIN_FLOOR;
    return { totalCost, totalPrice, grossProfit, grossMarginPercent, belowFloor };
  }, [lines]);

  const updateLine = <K extends keyof EditableProposalLine>(
    id: string,
    field: K,
    value: EditableProposalLine[K]
  ) => {
    setLines((prev) => prev.map((line) => (line.id === id ? { ...line, [field]: value } : line)));
  };

  const handleApplyTargetMargin = (marginPercent: number) => {
    setLines((prev) =>
      prev.map((line) => {
        if (line.unitCost <= 0) return line;
        const computedPrice = Number((line.unitCost / (1 - marginPercent / 100)).toFixed(2));
        return { ...line, unitPrice: computedPrice };
      })
    );
    toast.success(`Margem alvo de ${marginPercent}% aplicada em todos os itens`);
  };

  const handleAddLine = () => {
    const newId = `custom-${Date.now()}`;
    setLines((prev) => [
      ...prev,
      {
        id: newId,
        sku: 'INC-CUSTOM',
        partNumber: 'ITEM-ADICIONAL',
        productName: 'Componente adicional / acessório recomendado',
        manufacturer: 'GENÉRICO',
        categoryName: 'Acessórios',
        requestedQty: 1,
        targetPrice: 0,
        offeredSku: 'INC-CUSTOM',
        offeredPartNumber: 'ITEM-ADICIONAL',
        isAlternative: false,
        unitCost: 100,
        unitPrice: 135,
        leadTimeDays: 5,
      },
    ]);
  };

  const handleRemoveLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-${Date.now()}`,
        senderName: sourceQuote?.assignedToName ?? 'Operador Central',
        senderRole: 'admin',
        text: newMessage.trim(),
        sentAt: 'Agora',
        isInternal: isInternalNote,
      },
    ]);
    setNewMessage('');
    toast.success(isInternalNote ? 'Nota interna salva' : 'Mensagem enviada ao comprador');
  };

  const handleSendProposal = () => {
    if (totals.belowFloor) {
      toast.warning('Margem abaixo do piso corporativo (18%)', {
        description:
          'A proposta foi enviada para fila de aprovação do Gerente Comercial antes do disparo.',
      });
      return;
    }
    setStatus('responded');
    toast.success(`Proposta ${sourceQuote?.quoteNumber} enviada!`, {
      description: `PDF disparado para ${sourceQuote?.buyerEmail} e disponibilizado no portal do cliente.`,
    });
  };

  const handleConvertOrder = () => {
    setStatus('approved');
    toast.success('Cotação convertida em Pedido de Venda!', {
      description: `Pedido gerado no valor de ${formatCurrency(totals.totalPrice)} para ${sourceQuote?.companyName}.`,
    });
  };

  const handleConfirmLoss = () => {
    setStatus('rejected');
    setLossModalOpen(false);
    toast.info(`${sourceQuote?.quoteNumber} marcada como Perdida`, {
      description: `Motivo registrado: ${lossReason}.`,
    });
  };

  if (!useMockData || !sourceQuote) {
    return (
      <AdminShell
        title="Editor de Proposta"
        subtitle="Montagem de orçamento, preços e cálculo de margem"
      >
        <div className="max-w-xl mx-auto mt-10 bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-10 text-center space-y-4">
          <Database className="w-10 h-10 text-zinc-600 mx-auto" />
          <h2 className="text-sm font-bold text-white">
            {!useMockData
              ? 'Modo Demonstração desativado — Cotação não localizada'
              : `Cotação "${quoteId}" não encontrada`}
          </h2>
          <p className="text-xs text-zinc-400">
            {!useMockData
              ? 'Ative o Modo Demonstração para visualizar e editar propostas de exemplo ou retorne para a listagem de cotações.'
              : 'Verifique o número da cotação na listagem principal.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/cotacoes"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-200 hover:text-white text-xs font-semibold transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar às Cotações</span>
            </Link>
            {!useMockData && (
              <button
                type="button"
                onClick={() => setUseMockData(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-xs font-semibold transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ativar Demonstração</span>
              </button>
            )}
          </div>
        </div>
      </AdminShell>
    );
  }

  const currentStatusBadge = STATUS_LABELS[status] ?? STATUS_LABELS.under_review;

  return (
    <AdminShell
      title={`${sourceQuote.quoteNumber} — Editor de Proposta`}
      subtitle={`${sourceQuote.companyName} • ${sourceQuote.projectReference}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/cotacoes"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-semibold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Voltar</span>
          </Link>

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 text-xs font-semibold transition cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5 text-amber-400" />
            <span>Espelho PDF</span>
          </button>

          <button
            type="button"
            onClick={handleSendProposal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Enviar Proposta</span>
          </button>

          <button
            type="button"
            onClick={handleConvertOrder}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>Converter em Pedido</span>
          </button>

          <button
            type="button"
            onClick={() => setLossModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold transition cursor-pointer"
            title="Marcar cotação como perdida"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Perdida</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto">
        {/* Cabeçalho Resumo do Cliente B2B & Status */}
        <section className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'px-2.5 py-1 rounded-full text-[11px] font-bold border',
                  currentStatusBadge.style
                )}
              >
                {currentStatusBadge.label}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 font-semibold">
                {sourceQuote.departmentName}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-zinc-300">
              <Building2 className="w-3.5 h-3.5 text-zinc-500" />
              <strong className="text-white">{sourceQuote.companyName}</strong>
              <span className="font-mono text-zinc-400">({sourceQuote.companyCnpj})</span>
            </div>

            <div className="flex items-center gap-1.5 text-zinc-400">
              <Mail className="w-3.5 h-3.5 text-zinc-500" />
              <span>{sourceQuote.buyerEmail}</span>
            </div>

            <div className="flex items-center gap-1.5 text-zinc-400">
              <Phone className="w-3.5 h-3.5 text-zinc-500" />
              <span>{sourceQuote.buyerPhone}</span>
            </div>

            <div className="flex items-center gap-1.5 text-zinc-400">
              <MapPin className="w-3.5 h-3.5 text-zinc-500" />
              <span>{sourceQuote.deliveryCity}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold border',
                sourceQuote.slaStatus === 'critical' &&
                  'bg-rose-500/15 text-rose-300 border-rose-500/30',
                sourceQuote.slaStatus === 'warning' &&
                  'bg-amber-500/15 text-amber-300 border-amber-500/30',
                sourceQuote.slaStatus === 'ok' &&
                  'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              )}
            >
              <Clock className="w-3.5 h-3.5" />
              Prazo: {sourceQuote.slaLabel}
            </span>
          </div>
        </section>

        {/* Alerta de Margem Abaixo do Piso Corporativo */}
        {totals.belowFloor && (
          <div className="bg-rose-500/10 border border-rose-500/35 rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs text-rose-200">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
              <div>
                <strong className="font-bold">
                  Margem Bruta ({totals.grossMarginPercent.toFixed(1)}%) abaixo do piso corporativo
                  de {MIN_MARGIN_FLOOR}%!
                </strong>
                <p className="text-[11px] text-rose-300/90 mt-0.5">
                  Propostas abaixo do piso exigem aprovação prévia do Gerente Comercial ou ajuste de
                  preço unitário.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleApplyTargetMargin(22)}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition cursor-pointer"
            >
              Ajustar p/ 22%
            </button>
          </div>
        )}

        {/* Grid Principal: Editor de Itens (Esquerda 8 cols) + Chat & Negociação (Direita 4 cols) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Coluna Esquerda: Tabela Comparativa + Resumo de Margem + Condições Comerciais */}
          <div className="xl:col-span-8 space-y-5">
            {/* Tabela Comparativa Solicitado x Ofertado */}
            <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Itens Solicitados × Proposta Comercial
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Edite custos, preços ofertados, equivalentes (substitutos) e prazos em tempo
                    real
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyTargetMargin(25)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 text-[11px] font-semibold text-zinc-200 transition cursor-pointer"
                  >
                    <Percent className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Aplicar Margem 25%</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddLine}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 hover:bg-amber-500/25 text-[11px] font-semibold text-amber-300 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar Item</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-400 bg-zinc-900/50">
                      <th className="py-2.5 px-3">Item Solicitado / Oferta</th>
                      <th className="py-2.5 px-2 text-center">Qtd</th>
                      <th className="py-2.5 px-2">Alvo Cliente</th>
                      <th className="py-2.5 px-2">Custo Unit.</th>
                      <th className="py-2.5 px-2">Preço Ofertado</th>
                      <th className="py-2.5 px-2 text-center">Prazo (d)</th>
                      <th className="py-2.5 px-2 text-right">Margem</th>
                      <th className="py-2.5 px-3 text-right">Total Linha</th>
                      <th className="py-2.5 px-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {lines.map((line) => {
                      const lineTotal = line.unitPrice * line.requestedQty;
                      const lineMargin =
                        line.unitPrice > 0
                          ? ((line.unitPrice - line.unitCost) / line.unitPrice) * 100
                          : 0;

                      return (
                        <tr key={line.id} className="hover:bg-zinc-900/40 align-top">
                          <td className="py-3 px-3 min-w-[240px]">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold text-amber-400 uppercase">
                                {line.manufacturer}
                              </span>
                              <span className="text-[10px] text-zinc-500">•</span>
                              <span className="text-[10px] text-zinc-400">{line.categoryName}</span>
                            </div>
                            <p className="text-xs font-semibold text-white mt-0.5 leading-snug">
                              {line.productName}
                            </p>
                            <div className="flex items-center gap-2 mt-1.5">
                              <input
                                type="text"
                                value={line.offeredPartNumber}
                                onChange={(e) =>
                                  updateLine(line.id, 'offeredPartNumber', e.target.value)
                                }
                                aria-label="Part Number ofertado"
                                className="bg-zinc-900 border border-zinc-800 rounded px-2 py-0.5 font-mono text-[11px] text-zinc-200 focus:outline-none focus:border-amber-500 w-40"
                              />
                              <label className="inline-flex items-center gap-1 text-[10px] text-zinc-400 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={line.isAlternative}
                                  onChange={(e) =>
                                    updateLine(line.id, 'isAlternative', e.target.checked)
                                  }
                                  className="rounded border-zinc-700 bg-zinc-900 text-amber-500"
                                />
                                <span
                                  className={cn(line.isAlternative && 'text-amber-300 font-bold')}
                                >
                                  Substituto
                                </span>
                              </label>
                            </div>
                          </td>

                          <td className="py-3 px-2 text-center">
                            <input
                              type="number"
                              min={1}
                              value={line.requestedQty}
                              onChange={(e) =>
                                updateLine(
                                  line.id,
                                  'requestedQty',
                                  Math.max(1, Number(e.target.value) || 1)
                                )
                              }
                              className="w-16 text-center bg-zinc-900 border border-zinc-800 rounded px-1.5 py-1 font-mono text-xs text-white focus:outline-none focus:border-amber-500"
                            />
                          </td>

                          <td className="py-3 px-2 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                            {line.targetPrice > 0 ? formatCurrency(line.targetPrice) : '—'}
                          </td>

                          <td className="py-3 px-2">
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={line.unitCost}
                              onChange={(e) =>
                                updateLine(line.id, 'unitCost', Number(e.target.value) || 0)
                              }
                              className="w-24 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 font-mono text-xs text-zinc-300 focus:outline-none focus:border-amber-500"
                            />
                          </td>

                          <td className="py-3 px-2">
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={line.unitPrice}
                              onChange={(e) =>
                                updateLine(line.id, 'unitPrice', Number(e.target.value) || 0)
                              }
                              className="w-24 bg-zinc-900 border border-amber-500/40 rounded px-2 py-1 font-mono text-xs font-bold text-white focus:outline-none focus:border-amber-400"
                            />
                          </td>

                          <td className="py-3 px-2 text-center">
                            <input
                              type="number"
                              min={0}
                              value={line.leadTimeDays}
                              onChange={(e) =>
                                updateLine(line.id, 'leadTimeDays', Number(e.target.value) || 0)
                              }
                              className="w-14 text-center bg-zinc-900 border border-zinc-800 rounded px-1.5 py-1 font-mono text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
                            />
                          </td>

                          <td className="py-3 px-2 text-right whitespace-nowrap">
                            <span
                              className={cn(
                                'inline-block px-2 py-0.5 rounded font-mono text-[11px] font-bold border',
                                lineMargin >= 22 &&
                                  'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
                                lineMargin >= MIN_MARGIN_FLOOR &&
                                  lineMargin < 22 &&
                                  'bg-amber-500/15 text-amber-300 border-amber-500/30',
                                lineMargin < MIN_MARGIN_FLOOR &&
                                  'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              )}
                            >
                              {lineMargin.toFixed(1)}%
                            </span>
                          </td>

                          <td className="py-3 px-3 text-right font-mono font-bold text-white whitespace-nowrap">
                            {formatCurrency(lineTotal)}
                          </td>

                          <td className="py-3 px-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveLine(line.id)}
                              title="Remover linha"
                              className="text-zinc-500 hover:text-rose-400 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Barra Consolidada de Margem & Totais */}
              <div className="bg-zinc-900/80 border-t border-zinc-800 px-5 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold block">
                    Custo Total (Interno)
                  </span>
                  <span className="text-sm font-mono font-bold text-zinc-300">
                    {formatCurrency(totals.totalCost)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold block">
                    Lucro Bruto Estimado
                  </span>
                  <span className="text-sm font-mono font-bold text-emerald-400">
                    {formatCurrency(totals.grossProfit)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold block">
                    Margem Bruta Global
                  </span>
                  <span
                    className={cn(
                      'text-sm font-mono font-black',
                      totals.belowFloor ? 'text-rose-400' : 'text-emerald-400'
                    )}
                  >
                    {totals.grossMarginPercent.toFixed(2)}%
                  </span>
                </div>
                <div className="sm:text-right">
                  <span className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold block">
                    Valor Total da Proposta
                  </span>
                  <span className="text-lg font-mono font-black text-white">
                    {formatCurrency(totals.totalPrice)}
                  </span>
                </div>
              </div>
            </div>

            {/* Condições Comerciais da Proposta */}
            <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-white">Condições Comerciais & Logística</h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-amber-400" />
                    Modalidade de Frete
                  </label>
                  <FilterSelect
                    value={shippingTerms}
                    onChange={setShippingTerms}
                    clearable={false}
                    searchable={false}
                    buttonClassName="w-full justify-between"
                    options={[
                      { value: 'CIF', label: 'CIF (Frete pago pela INCOMTEC)' },
                      { value: 'FOB', label: 'FOB (Por conta do cliente)' },
                      { value: 'client_carrier', label: 'Transportadora indicada pelo cliente' },
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                    Condição de Pagamento
                  </label>
                  <FilterSelect
                    value={paymentTerms}
                    onChange={setPaymentTerms}
                    clearable={false}
                    searchable={false}
                    buttonClassName="w-full justify-between"
                    options={[
                      { value: 'Boleto 28/56 dias', label: 'Boleto 28/56 dias (Faturado B2B)' },
                      { value: 'Boleto 28/56/84 dias', label: 'Boleto 28/56/84 dias' },
                      { value: 'Boleto 30 dias', label: 'Boleto 30 dias' },
                      { value: 'Boleto 45 dias', label: 'Boleto 45 dias' },
                      { value: 'Pix à vista', label: 'Pix à vista (3% desconto)' },
                      { value: 'Cartão Corporativo', label: 'Cartão Corporativo (até 6x)' },
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-400" />
                    Validade da Proposta
                  </label>
                  <FilterSelect
                    value={String(validityDays)}
                    onChange={(val) => setValidityDays(Number(val))}
                    clearable={false}
                    searchable={false}
                    buttonClassName="w-full justify-between"
                    options={[
                      { value: '7', label: '7 dias corridos' },
                      { value: '10', label: '10 dias corridos' },
                      { value: '15', label: '15 dias corridos' },
                      { value: '20', label: '20 dias corridos' },
                      { value: '30', label: '30 dias corridos' },
                    ]}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-zinc-400 block">
                  Observações Comerciais (impressas na proposta PDF)
                </label>
                <textarea
                  rows={2}
                  value={commercialNotes}
                  onChange={(e) => setCommercialNotes(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Coluna Direita: Chat de Negociação & Notas Internas */}
          <div className="xl:col-span-4 bg-zinc-950 border border-zinc-800/90 rounded-xl flex flex-col h-[500px] xl:h-[640px]">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-amber-400" />
                <div>
                  <h3 className="text-xs font-bold text-white">Negociação com o Comprador</h3>
                  <p className="text-[10px] text-zinc-400">{sourceQuote.buyerName}</p>
                </div>
              </div>
              <span className="text-[10px] font-mono text-zinc-400">
                {messages.length} msgs
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-xs text-zinc-500">
                  <MessageSquare className="w-7 h-7 text-zinc-700 mb-2" />
                  <p>Nenhuma mensagem trocada nesta cotação.</p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      'rounded-lg p-3 text-xs space-y-1 border',
                      msg.isInternal
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-100'
                        : msg.senderRole === 'admin'
                        ? 'bg-amber-500/15 border-amber-500/30 text-zinc-100 ml-4'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-200 mr-4'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[11px] flex items-center gap-1">
                        {msg.isInternal && <Lock className="w-3 h-3 text-amber-400" />}
                        {msg.senderName}
                      </span>
                      <span className="text-[10px] text-zinc-400">{msg.sentAt}</span>
                    </div>
                    <p className="text-[11px] leading-relaxed opacity-90">{msg.text}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendMessage} className="p-3 border-t border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isInternalNote}
                    onChange={(e) => setIsInternalNote(e.target.checked)}
                    className="rounded border-zinc-700 bg-zinc-900 text-amber-500"
                  />
                  <Lock className="w-3 h-3 text-amber-400" />
                  <span className={cn(isInternalNote && 'text-amber-300 font-semibold')}>
                    Nota interna (invisível ao cliente)
                  </span>
                </label>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={
                    isInternalNote
                      ? 'Registrar observação interna...'
                      : 'Responder ao comprador...'
                  }
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  className={cn(
                    'p-2 rounded-lg text-white transition cursor-pointer',
                    isInternalNote
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-amber-500 hover:bg-amber-600'
                  )}
                  title="Enviar"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Modal: Espelho / Pré-visualização da Proposta Comercial (PDF) */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-zinc-900 rounded-xl w-full max-w-3xl shadow-2xl overflow-hidden my-8">
            <div className="bg-zinc-900 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded bg-amber-500 flex items-center justify-center font-black text-sm">
                  IN
                </div>
                <div>
                  <h3 className="text-sm font-black tracking-wide">
                    PROPOSTA COMERCIAL — {sourceQuote.quoteNumber}
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    INCOMTEC Componentes e Automação Industrial Ltda.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    toast.success('Preparando impressão / PDF...');
                    window.print();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-600 text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="p-1.5 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-zinc-200">
                <div>
                  <p className="text-[10px] font-bold uppercase text-zinc-400">Cliente B2B</p>
                  <p className="font-bold text-sm text-zinc-900">{sourceQuote.companyName}</p>
                  <p className="font-mono text-zinc-600">CNPJ: {sourceQuote.companyCnpj}</p>
                  <p className="text-zinc-600">
                    A/C: {sourceQuote.buyerName} ({sourceQuote.buyerEmail})
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase text-zinc-400">Condições</p>
                  <p>
                    <strong>Pagamento:</strong> {paymentTerms}
                  </p>
                  <p>
                    <strong>Frete:</strong> {shippingTerms} — {sourceQuote.deliveryCity}
                  </p>
                  <p>
                    <strong>Validade:</strong> {validityDays} dias corridos
                  </p>
                </div>
              </div>

              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b-2 border-zinc-300 text-[10px] uppercase text-zinc-500">
                    <th className="py-2">Part Number</th>
                    <th className="py-2">Descrição / Fabricante</th>
                    <th className="py-2 text-center">Qtd</th>
                    <th className="py-2 text-center">Prazo</th>
                    <th className="py-2 text-right">Unitário</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {lines.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 font-mono font-bold text-zinc-900">
                        {l.offeredPartNumber}
                        {l.isAlternative && (
                          <span className="block text-[9px] text-amber-700 font-sans uppercase">
                            Equivalente
                          </span>
                        )}
                      </td>
                      <td className="py-2">
                        <span className="font-semibold text-zinc-900">{l.productName}</span>
                        <span className="block text-[10px] text-zinc-500">{l.manufacturer}</span>
                      </td>
                      <td className="py-2 text-center font-mono">{l.requestedQty}</td>
                      <td className="py-2 text-center font-mono">{l.leadTimeDays}d</td>
                      <td className="py-2 text-right font-mono">{formatCurrency(l.unitPrice)}</td>
                      <td className="py-2 text-right font-mono font-bold">
                        {formatCurrency(l.unitPrice * l.requestedQty)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex items-center justify-between pt-4 border-t-2 border-zinc-900">
                <p className="text-[11px] text-zinc-600 max-w-md">{commercialNotes}</p>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-zinc-500 block">
                    Total Geral da Proposta
                  </span>
                  <span className="text-xl font-mono font-black text-zinc-900">
                    {formatCurrency(totals.totalPrice)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Motivo de Perda da Cotação */}
      {lossModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Registrar Motivo de Perda</h3>
              <button
                type="button"
                onClick={() => setLossModalOpen(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-zinc-400">
                Selecione o motivo principal da perda de{' '}
                <strong className="text-white">{sourceQuote.quoteNumber}</strong> para alimentar os
                relatórios de inteligência comercial:
              </p>
              <div className="space-y-2">
                {LOSS_REASONS.map((reason) => (
                  <label
                    key={reason}
                    className={cn(
                      'flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition',
                      lossReason === reason
                        ? 'bg-rose-500/15 border-rose-500/40 text-white'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    )}
                  >
                    <input
                      type="radio"
                      name="lossReason"
                      checked={lossReason === reason}
                      onChange={() => setLossReason(reason)}
                    />
                    <span>{reason}</span>
                  </label>
                ))}
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLossModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmLoss}
                  className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white cursor-pointer"
                >
                  Confirmar Perda
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

export default function QuoteDetailEditorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 p-6 flex items-center justify-center">
          <div className="w-full max-w-4xl space-y-4 animate-pulse">
            <div className="h-14 bg-zinc-900 border border-zinc-800 rounded-xl" />
            <div className="h-96 bg-zinc-900 border border-zinc-800 rounded-xl" />
          </div>
        </div>
      }
    >
      <QuoteDetailEditorContent />
    </Suspense>
  );
}
