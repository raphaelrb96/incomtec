'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  Building2,
  Tag,
  CheckCircle2,
  MessageSquarePlus,
  UserCheck,
  Loader2,
  ArrowUpRight,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { formatCurrency, cn } from '@/lib/utils';
import type { Lead, LeadNote, Pipeline, Stage } from '@/types/crm';
import { DEFAULT_TENANT_ID, subscribePipelines } from '@/lib/crm/pipelineService';
import {
  addLead,
  addLeadNote,
  deleteLead,
  subscribeAllLeads,
  subscribeLeadNotes,
  updateLead,
} from '@/lib/crm/leadService';
import { customersRepo } from '@/lib/firestore/repository';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function LeadsAndContactsPage() {
  const tenantId = DEFAULT_TENANT_ID;

  const [leads, setLeads] = useState<Lead[]>([]);
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [pipelineFilter, setPipelineFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [onlyQuotes, setOnlyQuotes] = useState(false);

  const [newLeadDrawer, setNewLeadDrawer] = useState(false);
  const [leadForm, setLeadForm] = useState({
    name: '',
    companyName: '',
    email: '',
    phone: '',
    document: '',
    value: '',
    tags: 'Prospecção',
    pipelineId: '',
    acceptsQuotes: true,
  });

  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [leadNotes, setLeadNotes] = useState<LeadNote[]>([]);
  const [noteInput, setNoteInput] = useState('');
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    const unsubLeads = subscribeAllLeads(
      tenantId,
      (list) => {
        setLeads(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    const unsubPipes = subscribePipelines(tenantId, setPipelines);
    const unsubStages = onSnapshot(
      query(collection(db, 'stages'), where('tenantId', '==', tenantId)),
      (snap) => {
        setStages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Stage, 'id'>) })));
      }
    );

    return () => {
      unsubLeads();
      unsubPipes();
      unsubStages();
    };
  }, [tenantId]);

  useEffect(() => {
    if (!selectedLead) {
      setLeadNotes([]);
      return;
    }
    const unsub = subscribeLeadNotes(tenantId, selectedLead.id, setLeadNotes);
    return () => unsub();
  }, [tenantId, selectedLead]);

  const pipelineMap = useMemo(() => {
    const map = new Map<string, Pipeline>();
    pipelines.forEach((p) => map.set(p.id, p));
    return map;
  }, [pipelines]);

  const stageMap = useMemo(() => {
    const map = new Map<string, Stage>();
    stages.forEach((s) => map.set(s.id, s));
    return map;
  }, [stages]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    leads.forEach((l) => (l.tags ?? []).forEach((t) => set.add(t)));
    return Array.from(set);
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const term = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (pipelineFilter !== 'all' && l.pipelineId !== pipelineFilter) return false;
      if (tagFilter !== 'all' && !(l.tags ?? []).includes(tagFilter)) return false;
      if (onlyQuotes && !l.acceptsQuotes) return false;
      if (!term) return true;
      return (
        l.name.toLowerCase().includes(term) ||
        (l.companyName || '').toLowerCase().includes(term) ||
        (l.email || '').toLowerCase().includes(term) ||
        (l.phone || '').includes(term) ||
        (l.document || '').includes(term)
      );
    });
  }, [leads, search, pipelineFilter, tagFilter, onlyQuotes]);

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadForm.name.trim()) return;
    const chosenPipeId = leadForm.pipelineId || pipelines[0]?.id || '';
    const firstStage = stages
      .filter((s) => s.pipelineId === chosenPipeId)
      .sort((a, b) => a.order - b.order)[0];

    try {
      await addLead(tenantId, {
        name: leadForm.name.trim(),
        companyName: leadForm.companyName.trim() || undefined,
        email: leadForm.email.trim() || undefined,
        phone: leadForm.phone.trim() || undefined,
        document: leadForm.document.trim() || undefined,
        pipelineId: chosenPipeId,
        status: firstStage?.id || '',
        acceptsQuotes: leadForm.acceptsQuotes,
        tags: leadForm.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        customValues: {
          value: leadForm.value ? Number(leadForm.value) : 0,
        },
      });
      setLeadForm({
        name: '',
        companyName: '',
        email: '',
        phone: '',
        document: '',
        value: '',
        tags: 'Prospecção',
        pipelineId: '',
        acceptsQuotes: true,
      });
      setNewLeadDrawer(false);
      toast.success('Contato/Lead cadastrado!');
    } catch (err) {
      toast.error('Erro ao cadastrar', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    }
  };

  const handleConvertToCustomer = async (lead: Lead) => {
    setConverting(true);
    try {
      const customerId = await customersRepo.create({
        corporateName: lead.companyName || lead.name,
        tradeName: lead.companyName || lead.name,
        cnpj: lead.document || 'Pendente',
        email: lead.email || '',
        phone: lead.phone || '',
        segment: 'Industrial',
        status: 'active',
        creditLimit: 0,
        usedLimit: 0,
        priceTier: 'Padrão',
        sourceLeadId: lead.id,
      });
      const nextTags = Array.from(new Set([...(lead.tags ?? []), 'Cliente']));
      await updateLead(tenantId, lead.id, {
        tags: nextTags,
        customValues: { ...(lead.customValues ?? {}), customerId },
      });
      await addLeadNote(
        tenantId,
        lead.id,
        `Lead convertido em Cliente PJ (ID: ${customerId}).`,
        'system'
      );
      toast.success('Lead convertido em Cliente PJ!', {
        description: 'Registro criado na coleção customers.',
      });
    } catch (err) {
      toast.error('Falha ao converter em Cliente PJ', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setConverting(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !noteInput.trim()) return;
    try {
      await addLeadNote(tenantId, selectedLead.id, noteInput.trim(), 'user');
      setNoteInput('');
    } catch {
      toast.error('Erro ao salvar anotação.');
    }
  };

  return (
    <AdminShell
      title="Leads e Contatos"
      subtitle="Base completa de contatos e potenciais clientes em todos os funis"
      actions={
        <button
          type="button"
          onClick={() => setNewLeadDrawer(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold uppercase tracking-wide cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Lead / Contato</span>
        </button>
      }
    >
      <div className="space-y-4 max-w-[1680px] mx-auto">
        {/* Filtros */}
        <section className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nome, empresa, e-mail, telefone ou CNPJ..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SelectDropdown
              value={pipelineFilter}
              onChange={setPipelineFilter}
              buttonClassName="normal-case font-medium min-w-[180px]"
              options={[
                { value: 'all', label: 'Todos os Funis' },
                ...pipelines.map((p) => ({ value: p.id, label: p.name })),
              ]}
            />

            <SelectDropdown
              value={tagFilter}
              onChange={setTagFilter}
              buttonClassName="normal-case font-medium min-w-[160px]"
              options={[
                { value: 'all', label: 'Todas as Tags' },
                ...allTags.map((t) => ({ value: t, label: t })),
              ]}
            />

            <button
              type="button"
              onClick={() => setOnlyQuotes((v) => !v)}
              className={cn(
                'px-3 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer',
                onlyQuotes
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              )}
            >
              Aceita Cotações
            </button>
          </div>
        </section>

        {/* Listagem */}
        {loading ? (
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-12 flex items-center justify-center gap-2 text-xs text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
            <span>Carregando leads e contatos...</span>
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-2xl p-12 text-center space-y-3">
            <Users className="w-9 h-9 text-amber-400/70 mx-auto" />
            <h3 className="text-sm font-bold text-white">Nenhum lead ou contato encontrado</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Cadastre um novo contato acima ou adicione leads diretamente no quadro CRM e Funil.
            </p>
          </div>
        ) : (
          <section className="bg-zinc-950 border border-zinc-800/90 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900/70 border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Contato / Empresa</th>
                    <th className="px-4 py-3 font-semibold">Telefone / E-mail</th>
                    <th className="px-4 py-3 font-semibold">Funil & Etapa</th>
                    <th className="px-4 py-3 font-semibold">Tags</th>
                    <th className="px-4 py-3 font-semibold text-right">Valor Est.</th>
                    <th className="px-4 py-3 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {filteredLeads.map((lead) => {
                    const pipe = pipelineMap.get(lead.pipelineId);
                    const stage = stageMap.get(lead.status);
                    const val = Number(lead.customValues?.value ?? 0);

                    return (
                      <tr
                        key={lead.id}
                        className="hover:bg-zinc-900/50 transition"
                      >
                        <td className="px-4 py-3">
                          <p className="font-bold text-zinc-100">{lead.name}</p>
                          {lead.companyName && (
                            <p className="text-[11px] text-zinc-400 flex items-center gap-1 mt-0.5">
                              <Building2 className="w-3 h-3 shrink-0" />
                              {lead.companyName}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 space-y-0.5">
                          {lead.phone && (
                            <p className="font-mono text-zinc-300 flex items-center gap-1.5">
                              <Phone className="w-3 h-3 text-zinc-500" />
                              {lead.phone}
                            </p>
                          )}
                          {lead.email && (
                            <p className="text-zinc-400 flex items-center gap-1.5">
                              <Mail className="w-3 h-3 text-zinc-500" />
                              {lead.email}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-zinc-200 font-semibold">
                            {pipe?.name || 'Sem funil'}
                          </p>
                          {stage && (
                            <span className="inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] text-zinc-300">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: stage.color || '#f59e0b' }}
                              />
                              {stage.name}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {(lead.tags ?? []).map((t) => (
                              <span
                                key={t}
                                className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] text-zinc-300"
                              >
                                {t}
                              </span>
                            ))}
                            {lead.acceptsQuotes && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[10px] text-amber-300">
                                Aceita Cotações
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-emerald-400">
                          {val > 0 ? formatCurrency(val) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedLead(lead)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 text-xs font-semibold text-zinc-200 cursor-pointer"
                          >
                            <span>Abrir</span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-amber-400" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {/* SideDrawer: Novo Lead / Contato */}
      <SideDrawer
        open={newLeadDrawer}
        onClose={() => setNewLeadDrawer(false)}
        title="Novo Lead / Contato"
        subtitle="Cadastre um contato comercial e opcionalmente vincule a um funil."
        icon={<Plus className="w-4 h-4" />}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewLeadDrawer(false)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="leads-new-form"
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
            >
              Salvar Contato
            </button>
          </div>
        }
      >
        <form id="leads-new-form" onSubmit={handleCreateLead} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <input
            type="text"
            required
            value={leadForm.name}
            onChange={(e) => setLeadForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Nome do Contato *"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            value={leadForm.companyName}
            onChange={(e) => setLeadForm((f) => ({ ...f, companyName: e.target.value }))}
            placeholder="Empresa / Razão Social"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="email"
            value={leadForm.email}
            onChange={(e) => setLeadForm((f) => ({ ...f, email: e.target.value }))}
            placeholder="E-mail"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            value={leadForm.phone}
            onChange={(e) => setLeadForm((f) => ({ ...f, phone: e.target.value }))}
            placeholder="WhatsApp / Telefone"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="text"
            value={leadForm.document}
            onChange={(e) => setLeadForm((f) => ({ ...f, document: e.target.value }))}
            placeholder="CNPJ / CPF"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <input
            type="number"
            value={leadForm.value}
            onChange={(e) => setLeadForm((f) => ({ ...f, value: e.target.value }))}
            placeholder="Valor Estimado (R$)"
            className="px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <div className="sm:col-span-2">
            <SelectDropdown
              value={leadForm.pipelineId}
              placeholder="Selecionar Funil (opcional)"
              onChange={(val) => setLeadForm((f) => ({ ...f, pipelineId: val }))}
              className="w-full"
              buttonClassName="w-full min-w-0 normal-case font-medium"
              options={pipelines.map((p) => ({ value: p.id, label: p.name }))}
            />
          </div>
          <input
            type="text"
            value={leadForm.tags}
            onChange={(e) => setLeadForm((f) => ({ ...f, tags: e.target.value }))}
            placeholder="Tags (separadas por vírgula)"
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
          />
          <label className="sm:col-span-2 flex items-center gap-2 text-xs text-zinc-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={leadForm.acceptsQuotes}
              onChange={(e) =>
                setLeadForm((f) => ({ ...f, acceptsQuotes: e.target.checked }))
              }
              className="accent-amber-500"
            />
            Disponível para receber apresentação comercial e cotações
          </label>
        </form>
      </SideDrawer>

      {/* SideDrawer: Detalhes do Lead + Converter em Cliente PJ */}
      <SideDrawer
        open={Boolean(selectedLead)}
        onClose={() => setSelectedLead(null)}
        title={selectedLead?.name || 'Contato'}
        subtitle={selectedLead?.companyName || 'Detalhes e histórico'}
        icon={<Building2 className="w-4 h-4" />}
        maxWidthClass="max-w-md"
        footer={
          selectedLead ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={converting}
                onClick={() => handleConvertToCustomer(selectedLead)}
                className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Converter em Cliente</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteLead(tenantId, selectedLead.id);
                  setSelectedLead(null);
                  toast.success('Contato removido.');
                }}
                className="py-2.5 px-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold cursor-pointer"
              >
                Excluir
              </button>
            </div>
          ) : undefined
        }
      >
        {selectedLead && (
          <div className="space-y-4">
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3.5 space-y-1.5 text-xs">
              {selectedLead.email && (
                <p className="flex items-center gap-2 text-zinc-300">
                  <Mail className="w-3.5 h-3.5 text-zinc-500" />
                  {selectedLead.email}
                </p>
              )}
              {selectedLead.phone && (
                <p className="flex items-center gap-2 text-zinc-300">
                  <Phone className="w-3.5 h-3.5 text-zinc-500" />
                  {selectedLead.phone}
                </p>
              )}
              {selectedLead.document && (
                <p className="flex items-center gap-2 text-zinc-300 font-mono">
                  <Tag className="w-3.5 h-3.5 text-zinc-500" />
                  {selectedLead.document}
                </p>
              )}
              {selectedLead.lastConversionEvent && (
                <p className="flex items-center gap-2 text-emerald-400 pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Última conversão: {selectedLead.lastConversionEvent}
                </p>
              )}
            </div>

            <form onSubmit={handleAddNote} className="space-y-2">
              <textarea
                rows={2}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Registrar contato ou observação..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5 text-amber-400" />
                Adicionar Anotação
              </button>
            </form>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase text-zinc-400">
                Histórico e Anotações
              </p>
              {leadNotes.map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    'p-2.5 rounded-xl border text-xs',
                    n.type === 'system'
                      ? 'bg-zinc-900/40 border-zinc-800/70 text-zinc-400'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-200'
                  )}
                >
                  {n.content}
                </div>
              ))}
            </div>
          </div>
        )}
      </SideDrawer>
    </AdminShell>
  );
}
