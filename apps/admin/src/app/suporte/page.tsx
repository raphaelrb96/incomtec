'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  LifeBuoy,
  Search,
  Clock,
  Send,
  Lock,
  CheckCircle2,
  Building2,
  ShoppingCart,
  Star,
  Sparkles,
  Database,
  Zap,
  ExternalLink,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { limit } from 'firebase/firestore';
import { supportRepo } from '@/lib/firestore/repository';
import { subscribeGlobalLedger } from '@/lib/ledger/ledgerClient';
import type { GlobalMetricsLedger } from '@/types/ledger';
import type { AdminMockData } from '@/contexts/MockModeContext';
import { cn } from '@/lib/utils';

type SupportTicketItem = AdminMockData['tickets'][number];

const CATEGORY_LABELS: Record<string, string> = {
  technical_application: 'Suporte Técnico',
  commercial: 'Comercial',
  rma_return: 'Troca / Garantia',
  finance: 'Financeiro / NF-e',
};

const PRIORITY_STYLES: Record<string, { label: string; style: string }> = {
  urgent: { label: 'Urgente', style: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  high: { label: 'Alta', style: 'bg-red-600/15 text-red-300 border-red-600/30' },
  medium: { label: 'Média', style: 'bg-red-600/15 text-red-300 border-red-600/30' },
  low: { label: 'Baixa', style: 'bg-zinc-700/40 text-zinc-300 border-zinc-600/50' },
};

const QUICK_MACROS = [
  {
    label: 'Anexar Datasheet',
    text: 'Olá! Encaminhamos o datasheet técnico oficial e a nota de aplicação do fabricante para validação da sua equipe de engenharia.',
  },
  {
    label: 'Instruções Garantia',
    text: 'Protocolo de troca / garantia aberto com sucesso. Enviamos a autorização de envio reverso para o e-mail cadastrado.',
  },
  {
    label: 'Reenvio XML NF-e',
    text: 'O arquivo XML e o DANFE em PDF foram reenviados para o e-mail fiscal cadastrado da empresa.',
  },
];

export default function SupportHelpdeskPage() {
  const [globalLedger, setGlobalLedger] = useState<GlobalMetricsLedger | null>(null);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Composer
  const [replyText, setReplyText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);

  useEffect(() => {
    const unsubLedger = subscribeGlobalLedger(setGlobalLedger, () => setGlobalLedger(null));
    const unsub = supportRepo.subscribe(
      (docs) => {
        const list: SupportTicketItem[] = docs.map((t) => ({
          ...(t as unknown as SupportTicketItem),
          id: t.id,
          ticketNumber: String(t.ticketNumber || t.id),
          subject: String(t.subject || 'Sem assunto'),
          companyName: String(t.companyName || 'Cliente B2B'),
          companyId: String(t.companyId || ''),
          requesterName: String(t.requesterName || 'Solicitante'),
          requesterEmail: String(t.requesterEmail || '—'),
          category: String(t.category || 'technical_application'),
          priority: String(t.priority || 'medium'),
          status: String(t.status || 'open'),
          assignedAgent: String(t.assignedAgent || t.assignedToName || 'Suporte'),
          slaRemaining: String(t.slaRemaining || '4h'),
          orderNumber: String(t.orderNumber || ''),
          orderId: String(t.orderId || ''),
          csat: typeof t.csat === 'number' ? t.csat : null,
          createdAt: String(t.createdAtLabel || '—'),
          messages: Array.isArray(t.messages)
            ? (t.messages as SupportTicketItem['messages'])
            : [],
        }));
        setTickets(list);
        setSelectedTicketId((prev) => prev ?? list[0]?.id ?? null);
      },
      () => {
        setTickets([]);
        setSelectedTicketId(null);
      },
      limit(50)
    );
    return () => {
      unsubLedger();
      unsub();
    };
  }, []);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      const term = search.trim().toLowerCase();
      if (!term) return true;
      return (
        t.ticketNumber.toLowerCase().includes(term) ||
        t.subject.toLowerCase().includes(term) ||
        t.companyName.toLowerCase().includes(term)
      );
    });
  }, [tickets, categoryFilter, search]);

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    setTickets((prev) =>
      prev.map((t) =>
        t.id === activeTicket.id
          ? {
              ...t,
              status: isInternalNote ? t.status : 'waiting_client',
              messages: [
                ...t.messages,
                {
                  id: `tm-${Date.now()}`,
                  senderName: 'Operador Central',
                  senderType: 'agent',
                  isInternal: isInternalNote,
                  text: replyText.trim(),
                  time: 'Agora',
                },
              ],
            }
          : t
      )
    );
    setReplyText('');
    toast.success(isInternalNote ? 'Nota interna adicionada' : 'Resposta enviada ao cliente');
  };

  const handleResolveWithCsat = () => {
    if (!activeTicket) return;
    setTickets((prev) =>
      prev.map((t) => (t.id === activeTicket.id ? { ...t, status: 'resolved' } : t))
    );
    toast.success(`Chamado ${activeTicket.ticketNumber} encerrado!`, {
      description: `Pesquisa de avaliação enviada para ${activeTicket.requesterEmail}.`,
    });
  };

  return (
    <AdminShell
      title="Atendimento ao Cliente"
      subtitle="Central de chamados para dúvidas técnicas, trocas e garantias, comercial e financeiro"
    >
      <div className="max-w-[1680px] mx-auto">
        {tickets.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhum chamado aberto no Firestore
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Chamados técnicos e solicitações de garantia da coleção <code className="text-zinc-300">supportTickets</code> aparecerão aqui em tempo real.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[calc(100vh-145px)]">
            {/* Coluna 1: Caixa de Entrada de Tickets (4 cols) */}
            <div className="lg:col-span-4 bg-zinc-950 border border-zinc-800/90 rounded-xl flex flex-col overflow-hidden">
              <div className="p-3 border-b border-zinc-800 space-y-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar ticket, empresa ou assunto..."
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200"
                  />
                </div>
                <div className="flex flex-wrap gap-1 text-[10px] font-semibold">
                  {[
                    { id: 'all', label: 'Todos' },
                    { id: 'technical_application', label: 'Técnico' },
                    { id: 'rma_return', label: 'Garantia' },
                    { id: 'finance', label: 'Financeiro' },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategoryFilter(c.id)}
                      className={cn(
                        'px-2 py-1 rounded border transition cursor-pointer',
                        categoryFilter === c.id
                          ? 'bg-red-600/20 border-red-600/40 text-red-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                      )}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/70">
                {filteredTickets.map((tk) => {
                  const prio = PRIORITY_STYLES[tk.priority] ?? PRIORITY_STYLES.medium;
                  const selected = tk.id === selectedTicketId;
                  return (
                    <button
                      key={tk.id}
                      type="button"
                      onClick={() => setSelectedTicketId(tk.id)}
                      className={cn(
                        'w-full text-left p-3.5 space-y-1.5 transition cursor-pointer',
                        selected ? 'bg-red-600/15 border-l-2 border-l-red-600' : 'hover:bg-zinc-900/60'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-red-400">
                          {tk.ticketNumber}
                        </span>
                        <span
                          className={cn(
                            'text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border',
                            prio.style
                          )}
                        >
                          {prio.label}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-white line-clamp-1">{tk.subject}</p>
                      <div className="flex items-center justify-between text-[10px] text-zinc-400">
                        <span className="truncate pr-2">{tk.companyName}</span>
                        <span className="inline-flex items-center gap-0.5 font-mono text-red-300 shrink-0">
                          <Clock className="w-2.5 h-2.5" />
                          {tk.slaRemaining}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Coluna 2: Conversa & Macros (5 cols) */}
            <div className="lg:col-span-5 bg-zinc-950 border border-zinc-800/90 rounded-xl flex flex-col overflow-hidden">
              {activeTicket ? (
                <>
                  <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-red-400">
                          {activeTicket.ticketNumber}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                          {CATEGORY_LABELS[activeTicket.category] ?? activeTicket.category}
                        </span>
                      </div>
                      <h2 className="text-xs font-bold text-white truncate mt-0.5">
                        {activeTicket.subject}
                      </h2>
                    </div>

                    {activeTicket.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={handleResolveWithCsat}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Encerrar Chamado</span>
                      </button>
                    )}
                  </div>

                  {/* Mensagens */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {activeTicket.messages.map((m) => (
                      <div
                        key={m.id}
                        className={cn(
                          'rounded-lg p-3 text-xs border space-y-1',
                          m.isInternal
                            ? 'bg-red-600/10 border-red-600/30 text-red-100'
                            : m.senderType === 'agent'
                            ? 'bg-red-600/15 border-red-600/30 text-zinc-100 ml-6'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-200 mr-6'
                        )}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold flex items-center gap-1">
                            {m.isInternal && <Lock className="w-3 h-3 text-red-400" />}
                            {m.senderName}
                          </span>
                          <span className="text-[10px] text-zinc-400">{m.time}</span>
                        </div>
                        <p className="text-[11px] leading-relaxed">{m.text}</p>
                      </div>
                    ))}
                  </div>

                  {/* Macros + Composer */}
                  <form onSubmit={handleSendReply} className="p-3 border-t border-zinc-800 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Zap className="w-3 h-3 text-red-400" />
                      {QUICK_MACROS.map((mac) => (
                        <button
                          key={mac.label}
                          type="button"
                          onClick={() => setReplyText(mac.text)}
                          className="text-[10px] px-2 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 cursor-pointer"
                        >
                          {mac.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-between">
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isInternalNote}
                          onChange={(e) => setIsInternalNote(e.target.checked)}
                          className="rounded border-zinc-700 bg-zinc-900 text-red-600"
                        />
                        <Lock className="w-3 h-3 text-red-400" />
                        <span className={cn(isInternalNote && 'text-red-300 font-semibold')}>
                          Nota interna (privada)
                        </span>
                      </label>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={
                          isInternalNote
                            ? 'Escrever nota interna para a engenharia...'
                            : 'Responder ao cliente...'
                        }
                        className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-red-600"
                      />
                      <button
                        type="submit"
                        className={cn(
                          'px-3 py-2 rounded-lg text-white transition cursor-pointer',
                          isInternalNote
                            ? 'bg-[#7d0d18] hover:bg-[#7d0d18]'
                            : 'bg-[#9b111e] hover:bg-[#660a13]'
                        )}
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-xs text-zinc-500">
                  <LifeBuoy className="w-8 h-8 text-zinc-700 mb-2" />
                  <p>Selecione um ticket para iniciar o atendimento.</p>
                </div>
              )}
            </div>

            {/* Coluna 3: Contexto do Cliente & Vínculos (3 cols) */}
            <div className="lg:col-span-3 bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 space-y-4 overflow-y-auto text-xs">
              {activeTicket ? (
                <>
                  <div className="space-y-1.5 pb-3 border-b border-zinc-800">
                    <span className="text-[10px] uppercase font-bold text-zinc-500">
                      Empresa Solicitante
                    </span>
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                      <span>{activeTicket.companyName}</span>
                    </div>
                    <p className="text-zinc-300">{activeTicket.requesterName}</p>
                    <p className="text-[11px] text-zinc-400">{activeTicket.requesterEmail}</p>
                    <Link
                      href={`/clientes/${activeTicket.companyId}`}
                      className="inline-flex items-center gap-1 text-[11px] text-red-400 hover:text-red-300 font-semibold pt-1"
                    >
                      <span>Abrir Perfil 360°</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>

                  {activeTicket.orderNumber && (
                    <div className="space-y-1.5 pb-3 border-b border-zinc-800">
                      <span className="text-[10px] uppercase font-bold text-zinc-500">
                        Pedido Vinculado
                      </span>
                      <Link
                        href={`/pedidos/${activeTicket.orderId}`}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-red-600/40 transition"
                      >
                        <span className="font-mono font-bold text-red-400 flex items-center gap-1.5">
                          <ShoppingCart className="w-3.5 h-3.5" />
                          {activeTicket.orderNumber}
                        </span>
                        <ExternalLink className="w-3 h-3 text-zinc-400" />
                      </Link>
                    </div>
                  )}

                  <div className="space-y-2 pb-3 border-b border-zinc-800">
                    <span className="text-[10px] uppercase font-bold text-zinc-500 block">
                      Responsável e Prazo
                    </span>
                    <p className="text-zinc-200 font-semibold">{activeTicket.assignedAgent}</p>
                    <p className="text-[11px] font-mono text-red-300">
                      Prazo Restante: {activeTicket.slaRemaining}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-zinc-500 block">
                      Avaliação do Cliente
                    </span>
                    {activeTicket.csat ? (
                      <div className="flex items-center gap-1 text-red-400 font-bold">
                        <Star className="w-4 h-4 fill-red-400" />
                        <span>{activeTicket.csat}.0 / 5.0</span>
                      </div>
                    ) : (
                      <p className="text-[11px] text-zinc-500">
                        Avaliação enviada automaticamente ao encerrar.
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-zinc-500 text-center py-8">Sem contexto selecionado.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
