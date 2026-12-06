'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  LayoutGrid,
  Plus,
  PlusCircle,
  Search,
  SlidersHorizontal,
  BarChart3,
  Settings,
  Phone,
  Mail,
  Building2,
  Tag,
  Trash2,
  MessageSquarePlus,
  Loader2,
  CheckCircle2,
  GripVertical,
  ChevronDown,
  MoreHorizontal,
  ArrowRight,
  TrendingUp,
  Users,
  DollarSign,
  Calendar,
  ArrowUpDown,
  Eye,
  Pencil,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { formatCurrency, cn } from '@/lib/utils';
import type { Lead, LeadNote, Pipeline, Stage } from '@/types/crm';
import {
  DEFAULT_TENANT_ID,
  createPipeline,
  subscribePipelines,
  updatePipeline,
} from '@/lib/crm/pipelineService';
import {
  GOOGLE_CONVERSION_EVENTS,
  META_CONVERSION_EVENTS,
  addStage,
  deleteStage,
  subscribeStages,
  updateStage,
} from '@/lib/crm/stageService';
import {
  addLead,
  addLeadNote,
  deleteLead,
  subscribeLeadNotes,
  subscribeLeads,
  updateLeadStatus,
} from '@/lib/crm/leadService';

const STAGE_COLOR_PALETTE = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#84cc16',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#6366f1',
  '#a855f7',
  '#d946ef',
  '#f43f5e',
  '#94a3b8',
];

export default function CrmPipelinePage() {
  const tenantId = DEFAULT_TENANT_ID;

  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [activePipelineId, setActivePipelineId] = useState<string>('');
  const [stages, setStages] = useState<Stage[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [bootstrapping, setBootstrapping] = useState(true);

  // Filtros e expansão inline de cards
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [datePreset, setDatePreset] = useState<'all' | 'today' | '7d' | '30d' | '90d' | 'custom'>('30d');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [expandedLeadIds, setExpandedLeadIds] = useState<Record<string, boolean>>({});
  const [draggingLeadId, setDraggingLeadId] = useState<string | null>(null);

  // Drawers laterais
  const [newPipelineDrawer, setNewPipelineDrawer] = useState(false);
  const [newPipelineName, setNewPipelineName] = useState('');
  const [newPipelineDesc, setNewPipelineDesc] = useState('');

  const [stagesDrawerOpen, setStagesDrawerOpen] = useState(false);
  const [stageFormDrawerOpen, setStageFormDrawerOpen] = useState(false);
  const [editingStageId, setEditingStageId] = useState<string | null>(null);
  const [stageForm, setStageForm] = useState({
    name: '',
    color: '#f59e0b',
    metaConversionEventName: '',
    googleConversionEventName: '',
    conversionEventValue: 0,
  });

  const [configDrawerOpen, setConfigDrawerOpen] = useState(false);
  const [sortField, setSortField] = useState<'createdAt' | 'name' | 'value' | 'updatedAt'>('updatedAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [displayConfig, setDisplayConfig] = useState({
    showAvatar: false,
    showEmail: true,
    showPhone: true,
    showTags: true,
    showValue: true,
  });

  const [newLeadDrawer, setNewLeadDrawer] = useState(false);
  const [targetStageForNewLead, setTargetStageForNewLead] = useState<string>('');
  const [leadForm, setLeadForm] = useState({
    name: '',
    companyName: '',
    email: '',
    phone: '',
    document: '',
    value: '',
    tags: 'Prospecção',
    acceptsQuotes: true,
  });

  const [kpiDrawerOpen, setKpiDrawerOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [leadNotes, setLeadNotes] = useState<LeadNote[]>([]);
  const [noteInput, setNoteInput] = useState('');

  const activePipeline = useMemo(
    () => pipelines.find((p) => p.id === activePipelineId) || null,
    [pipelines, activePipelineId]
  );

  useEffect(() => {
    const unsub = subscribePipelines(
      tenantId,
      (list) => {
        setPipelines(list);
        setActivePipelineId((prev) => {
          if (prev && list.some((p) => p.id === prev)) return prev;
          return list.find((p) => p.isDefault)?.id || list[0]?.id || '';
        });
        setBootstrapping(false);
      },
      () => setBootstrapping(false)
    );
    return () => unsub();
  }, [tenantId]);

  useEffect(() => {
    if (!activePipeline) return;
    if (activePipeline.config?.sorting) {
      setSortField(activePipeline.config.sorting.field);
      setSortDirection(activePipeline.config.sorting.direction);
    }
    if (activePipeline.config?.display) {
      setDisplayConfig({
        showAvatar: Boolean(activePipeline.config.display.showAvatar),
        showEmail: activePipeline.config.display.showEmail ?? true,
        showPhone: activePipeline.config.display.showPhone ?? true,
        showTags: activePipeline.config.display.showTags ?? true,
        showValue: activePipeline.config.display.showValue ?? true,
      });
    }
  }, [activePipeline]);

  useEffect(() => {
    if (!activePipelineId) {
      setStages([]);
      setLeads([]);
      return;
    }
    const unsubStages = subscribeStages(tenantId, activePipelineId, setStages);
    const unsubLeads = subscribeLeads(tenantId, activePipelineId, setLeads);
    return () => {
      unsubStages();
      unsubLeads();
    };
  }, [tenantId, activePipelineId]);

  useEffect(() => {
    if (!selectedLead) {
      setLeadNotes([]);
      return;
    }
    const unsub = subscribeLeadNotes(tenantId, selectedLead.id, setLeadNotes);
    return () => unsub();
  }, [tenantId, selectedLead]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    leads.forEach((l) => (l.tags ?? []).forEach((t) => set.add(t)));
    return Array.from(set);
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const term = search.trim().toLowerCase();
    const now = Date.now();
    const presetDays: Record<string, number> = {
      today: 1,
      '7d': 7,
      '30d': 30,
      '90d': 90,
    };

    const list = leads.filter((l) => {
      if (selectedTag !== 'all' && !(l.tags ?? []).includes(selectedTag)) return false;

      if (datePreset !== 'all') {
        const ts = Number(l.stageOrder ?? l.globalOrder ?? 0);
        if (ts > 0) {
          if (datePreset === 'custom') {
            if (customStartDate) {
              const startMs = new Date(`${customStartDate}T00:00:00`).getTime();
              if (ts < startMs) return false;
            }
            if (customEndDate) {
              const endMs = new Date(`${customEndDate}T23:59:59`).getTime();
              if (ts > endMs) return false;
            }
          } else {
            const days = presetDays[datePreset] ?? 30;
            const cutoff = now - days * 24 * 60 * 60 * 1000;
            if (ts < cutoff) return false;
          }
        }
      }

      if (!term) return true;
      return (
        l.name.toLowerCase().includes(term) ||
        (l.companyName || '').toLowerCase().includes(term) ||
        (l.email || '').toLowerCase().includes(term) ||
        (l.phone || '').includes(term) ||
        (l.document || '').includes(term)
      );
    });

    return [...list].sort((a, b) => {
      const dir = sortDirection === 'asc' ? 1 : -1;
      if (sortField === 'name') return a.name.localeCompare(b.name) * dir;
      if (sortField === 'value') {
        return (Number(a.customValues?.value ?? 0) - Number(b.customValues?.value ?? 0)) * dir;
      }
      const aOrder = Number(a.stageOrder ?? a.globalOrder ?? 0);
      const bOrder = Number(b.stageOrder ?? b.globalOrder ?? 0);
      return (aOrder - bOrder) * dir;
    });
  }, [leads, search, selectedTag, datePreset, customStartDate, customEndDate, sortField, sortDirection]);

  const funnelMetrics = useMemo(() => {
    const totalLeads = filteredLeads.length;
    const firstStage = stages[0];
    const lastStage = stages[stages.length - 1];
    const firstCount = firstStage
      ? filteredLeads.filter((l) => l.status === firstStage.id).length
      : 0;
    const lastLeads = lastStage
      ? filteredLeads.filter((l) => l.status === lastStage.id)
      : [];
    const conversionRate =
      firstCount > 0 ? Number(((lastLeads.length / firstCount) * 100).toFixed(1)) : 0;
    const convertedValue = lastLeads.reduce(
      (acc, l) => acc + Number(l.customValues?.value ?? 0),
      0
    );
    const potentialValue = filteredLeads
      .filter((l) => !lastStage || l.status !== lastStage.id)
      .reduce((acc, l) => acc + Number(l.customValues?.value ?? 0), 0);

    const byStage = stages.map((st) => {
      const count = filteredLeads.filter((l) => l.status === st.id).length;
      const pct = totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0;
      return { stage: st, count, pct };
    });

    const maxCount = Math.max(1, ...byStage.map((s) => s.count));

    return { totalLeads, conversionRate, convertedValue, potentialValue, byStage, maxCount };
  }, [filteredLeads, stages]);

  const toggleExpandCard = (leadId: string) => {
    setExpandedLeadIds((prev) => ({ ...prev, [leadId]: !prev[leadId] }));
  };

  const openNewLeadForStage = (stageId?: string) => {
    setTargetStageForNewLead(stageId || stages[0]?.id || '');
    setNewLeadDrawer(true);
  };

  const openCreateStageDrawer = () => {
    setEditingStageId(null);
    setStageForm({
      name: '',
      color: '#f59e0b',
      metaConversionEventName: '',
      googleConversionEventName: '',
      conversionEventValue: 0,
    });
    setStageFormDrawerOpen(true);
  };

  const openEditStageDrawer = (st: Stage) => {
    setEditingStageId(st.id);
    setStageForm({
      name: st.name,
      color: st.color || '#f59e0b',
      metaConversionEventName: st.metaConversionEventName || '',
      googleConversionEventName: st.googleConversionEventName || '',
      conversionEventValue: Number(st.conversionEventValue ?? 0),
    });
    setStageFormDrawerOpen(true);
  };

  const handleMoveLead = async (leadId: string, targetStageId: string) => {
    const current = leads.find((l) => l.id === leadId);
    if (!current || current.status === targetStageId) return;

    const targetStage = stages.find((s) => s.id === targetStageId);
    const previousLeads = leads;

    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId ? { ...l, status: targetStageId, stageOrder: Date.now() } : l
      )
    );

    try {
      const { triggeredEvents } = await updateLeadStatus(
        tenantId,
        leadId,
        targetStageId,
        targetStage
      );
      if (triggeredEvents.length > 0) {
        toast.success(`Movido para "${targetStage?.name || 'Etapa'}"`, {
          description: `Conversões disparadas: ${triggeredEvents.join(' · ')}`,
        });
      } else {
        toast.success(`Lead movido para "${targetStage?.name || 'Etapa'}"`);
      }
    } catch (err) {
      setLeads(previousLeads);
      toast.error('Erro ao mover lead', {
        description: err instanceof Error ? err.message : 'Rollback aplicado.',
      });
    }
  };

  const handleCreatePipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPipelineName.trim()) return;
    try {
      const id = await createPipeline(tenantId, {
        name: newPipelineName.trim(),
        description: newPipelineDesc.trim(),
        order: pipelines.length,
      });
      setActivePipelineId(id);
      setNewPipelineName('');
      setNewPipelineDesc('');
      setNewPipelineDrawer(false);
      toast.success('Novo pipeline criado!');
    } catch (err) {
      toast.error('Falha ao criar pipeline', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    }
  };

  const handleSaveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stageForm.name.trim() || !activePipelineId) return;
    try {
      if (editingStageId) {
        await updateStage(editingStageId, {
          name: stageForm.name.trim(),
          color: stageForm.color,
          metaConversionEventName: stageForm.metaConversionEventName || undefined,
          googleConversionEventName: stageForm.googleConversionEventName || undefined,
          conversionEventValue: Number(stageForm.conversionEventValue || 0),
        });
        toast.success('Etapa atualizada!');
      } else {
        await addStage({
          tenantId,
          pipelineId: activePipelineId,
          name: stageForm.name.trim(),
          color: stageForm.color,
          order: stages.length,
          metaConversionEventName: stageForm.metaConversionEventName || undefined,
          googleConversionEventName: stageForm.googleConversionEventName || undefined,
          conversionEventValue: Number(stageForm.conversionEventValue || 0),
        });
        toast.success('Nova etapa adicionada!');
      }
      setStageFormDrawerOpen(false);
    } catch (err) {
      toast.error('Erro ao salvar etapa', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    }
  };

  const handleSavePipelineConfig = async () => {
    if (!activePipelineId) return;
    try {
      await updatePipeline(activePipelineId, {
        config: {
          sorting: { field: sortField, direction: sortDirection },
          display: displayConfig,
        },
      });
      setConfigDrawerOpen(false);
      toast.success('Configurações do funil salvas!');
    } catch {
      toast.error('Erro ao salvar configurações.');
    }
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    const stageId = targetStageForNewLead || stages[0]?.id;
    if (!leadForm.name.trim() || !activePipelineId || !stageId) return;
    try {
      await addLead(tenantId, {
        name: leadForm.name.trim(),
        companyName: leadForm.companyName.trim() || undefined,
        email: leadForm.email.trim() || undefined,
        phone: leadForm.phone.trim() || undefined,
        document: leadForm.document.trim() || undefined,
        pipelineId: activePipelineId,
        status: stageId,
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
        acceptsQuotes: true,
      });
      setNewLeadDrawer(false);
      toast.success('Lead cadastrado!');
    } catch (err) {
      toast.error('Erro ao cadastrar lead', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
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
      title="CRM & Pipelines"
      subtitle="Gestão de leads e funis comerciais com rastreamento Meta Ads e Google Ads"
    >
      <div className="space-y-4 max-w-[1720px] mx-auto">
        {/* Top Bar CRM */}
        <section className="bg-zinc-950 border border-zinc-800/90 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <LayoutGrid className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black tracking-wide text-white uppercase leading-tight">
                CRM INCOMTEC
              </h2>
              <p className="text-[10px] font-semibold tracking-widest text-zinc-500 uppercase">
                Gestão de Leads
              </p>
            </div>
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar parceiros ou leads..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500 transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SelectDropdown
              value={activePipelineId}
              searchable
              sectionLabel="Funis"
              searchPlaceholder="Buscar funil..."
              placeholder="Nenhum funil cadastrado"
              onChange={(val) => {
                if (val === '__create__') {
                  setNewPipelineDrawer(true);
                  return;
                }
                if (val === '__manage__') {
                  setConfigDrawerOpen(true);
                  return;
                }
                setActivePipelineId(val);
              }}
              options={[
                ...pipelines.map((p) => ({
                  value: p.id,
                  label: p.name,
                  description: p.description,
                })),
                {
                  value: '__create__',
                  label: 'Novo Funil',
                  icon: <PlusCircle className="w-4 h-4 shrink-0" />,
                  isAction: true,
                },
                {
                  value: '__manage__',
                  label: 'Gerenciar Funis',
                  icon: <Settings className="w-4 h-4 shrink-0" />,
                  isAction: true,
                },
              ]}
            />

            <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setKpiDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-zinc-300 hover:text-amber-300 hover:bg-zinc-800/80 transition cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>ANÁLISE</span>
              </button>
              <button
                type="button"
                onClick={() => setStagesDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-zinc-300 hover:text-amber-300 hover:bg-zinc-800/80 transition cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>ETAPAS</span>
              </button>
              <button
                type="button"
                onClick={() => setConfigDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-zinc-300 hover:text-amber-300 hover:bg-zinc-800/80 transition cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>CONFIG</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                pipelines.length === 0
                  ? setNewPipelineDrawer(true)
                  : openNewLeadForStage(stages[0]?.id)
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold uppercase tracking-wide shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>NOVO</span>
            </button>
          </div>
        </section>

        {/* Quadro Kanban */}
        {bootstrapping ? (
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-12 flex items-center justify-center gap-2 text-xs text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
            <span>Carregando pipeline em tempo real...</span>
          </div>
        ) : pipelines.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-2xl p-12 text-center space-y-3">
            <LayoutGrid className="w-9 h-9 text-amber-400/70 mx-auto" />
            <h3 className="text-sm font-bold text-white">Nenhum pipeline criado ainda</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Crie seu primeiro funil manualmente e defina suas próprias etapas e eventos de conversão.
            </p>
            <button
              type="button"
              onClick={() => setNewPipelineDrawer(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Criar Primeiro Pipeline</span>
            </button>
          </div>
        ) : stages.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-2xl p-12 text-center space-y-3">
            <SlidersHorizontal className="w-9 h-9 text-amber-400/70 mx-auto" />
            <h3 className="text-sm font-bold text-white">Este pipeline ainda não possui etapas</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Adicione manualmente as etapas do funil e vincule os eventos de Meta Ads e Google Ads.
            </p>
            <button
              type="button"
              onClick={() => setStagesDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar Etapas</span>
            </button>
          </div>
        ) : (
          <section className="overflow-x-auto pb-4">
            <div className="flex gap-4 min-w-max">
              {stages.map((stage) => {
                const colLeads = filteredLeads.filter((l) => l.status === stage.id);

                return (
                  <div
                    key={stage.id}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggingLeadId) {
                        handleMoveLead(draggingLeadId, stage.id);
                        setDraggingLeadId(null);
                      }
                    }}
                    className="w-[310px] bg-zinc-950 border border-zinc-800/90 rounded-2xl flex flex-col max-h-[calc(100vh-200px)]"
                  >
                    <div className="px-4 py-3.5 flex items-center justify-between gap-2 border-b border-zinc-800/70">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: stage.color || '#f59e0b' }}
                        />
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-100 truncate">
                          {stage.name}
                        </h3>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-mono font-bold">
                          {colLeads.length}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openEditStageDrawer(stage)}
                        title="Editar etapa e eventos"
                        className="p-1 text-zinc-500 hover:text-amber-300 transition cursor-pointer"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-2.5 space-y-2 overflow-y-auto flex-1">
                      {colLeads.length === 0 ? (
                        <div className="py-10 text-center text-[11px] text-zinc-600 border border-dashed border-zinc-800/60 rounded-xl">
                          Arraste leads para cá
                        </div>
                      ) : (
                        colLeads.map((lead) => {
                          const isExpanded = Boolean(expandedLeadIds[lead.id]);
                          const leadValue = Number(lead.customValues?.value ?? 0);

                          return (
                            <div
                              key={lead.id}
                              draggable
                              onDragStart={() => setDraggingLeadId(lead.id)}
                              onDragEnd={() => setDraggingLeadId(null)}
                              className="bg-zinc-900/90 hover:bg-zinc-900 border border-zinc-800/90 hover:border-amber-500/40 rounded-xl transition"
                            >
                              <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0 flex-1 cursor-grab active:cursor-grabbing">
                                  <GripVertical className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                                  <button
                                    type="button"
                                    onClick={() => setSelectedLead(lead)}
                                    className="text-left min-w-0 flex-1 cursor-pointer"
                                  >
                                    <p className="text-xs font-bold text-zinc-100 truncate">
                                      {lead.name}
                                    </p>
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => toggleExpandCard(lead.id)}
                                  aria-label="Expandir informações do lead"
                                  className="p-1 text-zinc-500 hover:text-amber-300 transition cursor-pointer"
                                >
                                  <ChevronDown
                                    className={cn(
                                      'w-3.5 h-3.5 transition-transform',
                                      isExpanded && 'rotate-180 text-amber-400'
                                    )}
                                  />
                                </button>
                              </div>

                              {isExpanded && (
                                <div className="px-3 pb-3 pt-1 border-t border-zinc-800/70 space-y-2 text-[11px]">
                                  {lead.companyName && (
                                    <p className="text-zinc-400 flex items-center gap-1.5 truncate">
                                      <Building2 className="w-3 h-3 text-zinc-500 shrink-0" />
                                      {lead.companyName}
                                    </p>
                                  )}
                                  {displayConfig.showPhone && lead.phone && (
                                    <p className="text-zinc-400 flex items-center gap-1.5 font-mono">
                                      <Phone className="w-3 h-3 text-zinc-500 shrink-0" />
                                      {lead.phone}
                                    </p>
                                  )}
                                  {displayConfig.showEmail && lead.email && (
                                    <p className="text-zinc-400 flex items-center gap-1.5 truncate">
                                      <Mail className="w-3 h-3 text-zinc-500 shrink-0" />
                                      {lead.email}
                                    </p>
                                  )}
                                  {displayConfig.showValue && leadValue > 0 && (
                                    <p className="text-emerald-400 font-mono font-bold">
                                      {formatCurrency(leadValue)}
                                    </p>
                                  )}
                                  <div className="flex items-center gap-1.5 pt-1">
                                    <FilterSelect
                                      value={lead.status}
                                      onChange={(val) => handleMoveLead(lead.id, val)}
                                      clearable={false}
                                      searchable={false}
                                      className="flex-1 min-w-0"
                                      buttonClassName="w-full justify-between py-1 px-2 text-[10px]"
                                      options={stages.map((s) => ({
                                        value: s.id,
                                        label: s.name,
                                      }))}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setSelectedLead(lead)}
                                      className="px-2 py-1 rounded-lg bg-amber-500 text-zinc-950 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                                    >
                                      <span>Abrir</span>
                                      <ArrowRight className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => openNewLeadForStage(stage.id)}
                      className="w-full py-2.5 px-3 border-t border-zinc-800/80 text-[11px] font-bold uppercase tracking-wider text-zinc-400 hover:text-amber-300 hover:bg-zinc-900/50 rounded-b-2xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>NOVO LEAD</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* SideDrawer 1: Inteligência de Funil */}
      <SideDrawer
        open={kpiDrawerOpen}
        onClose={() => setKpiDrawerOpen(false)}
        title="Inteligência de Funil"
        subtitle="PERFORMANCE ANALÍTICA E DISTRIBUIÇÃO ESTRATÉGICA DE LEADS"
        icon={<TrendingUp className="w-4 h-4" />}
        maxWidthClass="max-w-2xl"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setKpiDrawerOpen(false)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Total de Leads
                </span>
                <Users className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <p className="text-xl font-black font-mono text-white">{funnelMetrics.totalLeads}</p>
            </div>
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Taxa de Conversão
                </span>
                <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <p className="text-xl font-black font-mono text-amber-400">
                {funnelMetrics.conversionRate}%
              </p>
            </div>
            <div className="bg-zinc-900/60 border border-emerald-500/25 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Valor Convertido
                </span>
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <p className="text-lg font-black font-mono text-emerald-400">
                {formatCurrency(funnelMetrics.convertedValue)}
              </p>
            </div>
            <div className="bg-zinc-900/60 border border-amber-500/25 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Potencial Estimado
                </span>
                <DollarSign className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <p className="text-lg font-black font-mono text-amber-300">
                {formatCurrency(funnelMetrics.potentialValue)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-7 bg-zinc-900/50 border border-zinc-800 rounded-2xl p-4 space-y-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                Volume de Leads por Etapa
              </p>
              {funnelMetrics.byStage.length === 0 ? (
                <p className="text-xs text-zinc-500 py-8 text-center">Sem etapas configuradas.</p>
              ) : (
                <div className="h-44 flex items-end gap-3 pt-4">
                  {funnelMetrics.byStage.map(({ stage, count }) => {
                    const heightPct = Math.max(8, Math.round((count / funnelMetrics.maxCount) * 100));
                    return (
                      <div key={stage.id} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                        <span className="text-[10px] font-mono text-zinc-300">{count}</span>
                        <div
                          className="w-full rounded-t-xl transition-all"
                          style={{
                            height: `${heightPct}%`,
                            background: `linear-gradient(180deg, ${stage.color || '#f59e0b'}, rgba(245, 158, 11, 0.25))`,
                          }}
                        />
                        <span className="text-[10px] text-zinc-400 truncate max-w-full">
                          {stage.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="md:col-span-5 bg-zinc-900/50 border border-zinc-800 rounded-2xl p-4 space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                Efeito Funil
              </p>
              <div className="space-y-3">
                {funnelMetrics.byStage.map(({ stage, pct }) => (
                  <div key={stage.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-zinc-200 truncate">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: stage.color || '#f59e0b' }}
                        />
                        {stage.name}
                      </span>
                      <span className="font-mono font-bold text-zinc-300">{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-950 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: stage.color || '#f59e0b',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </SideDrawer>

      {/* SideDrawer 2: Etapas do Funil */}
      <SideDrawer
        open={stagesDrawerOpen}
        onClose={() => setStagesDrawerOpen(false)}
        title="Etapas do Funil"
        subtitle={
          activePipeline
            ? `Gerencie as colunas e o fluxo do funil: ${activePipeline.name}`
            : 'Selecione ou crie um funil primeiro'
        }
        icon={<SlidersHorizontal className="w-4 h-4" />}
        footer={
          <button
            type="button"
            disabled={!activePipelineId}
            onClick={openCreateStageDrawer}
            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar Nova Etapa</span>
          </button>
        }
      >
        <div className="space-y-3">
          {stages.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center py-8">
              Nenhuma etapa cadastrada neste funil.
            </p>
          ) : (
            stages.map((st) => (
              <div
                key={st.id}
                className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3.5 flex items-center justify-between gap-3"
                style={{ borderLeftWidth: 4, borderLeftColor: st.color || '#f59e0b' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <GripVertical className="w-4 h-4 text-zinc-600 shrink-0" />
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-bold text-white truncate">{st.name}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {st.metaConversionEventName && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-semibold">
                          Meta: {st.metaConversionEventName}
                        </span>
                      )}
                      {st.googleConversionEventName && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold">
                          Google: {st.googleConversionEventName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditStageDrawer(st)}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 cursor-pointer"
                    title="Editar etapa"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteStage(st.id)}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer"
                    title="Excluir etapa"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </SideDrawer>

      {/* SideDrawer 3: Adicionar / Editar Estágio */}
      <SideDrawer
        open={stageFormDrawerOpen}
        onClose={() => setStageFormDrawerOpen(false)}
        title={editingStageId ? 'Editar Estágio' : 'Adicionar Novo Estágio'}
        subtitle="Defina cor da etiqueta e eventos de conversão Meta Ads & Google Ads"
        icon={<SlidersHorizontal className="w-4 h-4" />}
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setStageFormDrawerOpen(false)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="stage-form"
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
            >
              Salvar
            </button>
          </div>
        }
      >
        <form id="stage-form" onSubmit={handleSaveStage} className="space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-200">Nome do Estágio</label>
            <input
              type="text"
              required
              value={stageForm.name}
              onChange={(e) => setStageForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ex: Proposta Enviada"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-200">Cor da Etiqueta</label>
            <div className="flex flex-wrap gap-2.5">
              {STAGE_COLOR_PALETTE.map((hex) => {
                const selected = stageForm.color.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setStageForm((f) => ({ ...f, color: hex }))}
                    className={cn(
                      'w-8 h-8 rounded-full transition cursor-pointer',
                      selected && 'ring-2 ring-amber-400 ring-offset-2 ring-offset-zinc-950 scale-105'
                    )}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-200">Evento Meta Ads (CAPI)</label>
              <SelectDropdown
                value={stageForm.metaConversionEventName}
                placeholder="Nenhum"
                onChange={(val) =>
                  setStageForm((f) => ({ ...f, metaConversionEventName: val }))
                }
                buttonClassName="w-full min-w-0 normal-case font-medium"
                options={META_CONVERSION_EVENTS.map((ev) => ({
                  value: ev.value,
                  label: ev.label,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-200">Valor do Evento</label>
              <input
                type="number"
                value={stageForm.conversionEventValue}
                onChange={(e) =>
                  setStageForm((f) => ({ ...f, conversionEventValue: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 font-mono focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-200">Evento Google Ads / GA4</label>
            <SelectDropdown
              value={stageForm.googleConversionEventName}
              placeholder="Nenhum"
              onChange={(val) =>
                setStageForm((f) => ({ ...f, googleConversionEventName: val }))
              }
              buttonClassName="w-full min-w-0 normal-case font-medium"
              options={GOOGLE_CONVERSION_EVENTS.map((ev) => ({
                value: ev.value,
                label: ev.label,
              }))}
            />
            <p className="text-[11px] text-zinc-500">
              Dispara os eventos configurados ao mover um lead para esta etapa.
            </p>
          </div>
        </form>
      </SideDrawer>

      {/* SideDrawer 4: Configuração do Funil */}
      <SideDrawer
        open={configDrawerOpen}
        onClose={() => setConfigDrawerOpen(false)}
        title="Configuração do Funil"
        subtitle="Personalize a ordenação e o que é exibido nos cards."
        icon={<Settings className="w-4 h-4" />}
        maxWidthClass="max-w-md"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setConfigDrawerOpen(false)}
              className="py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSavePipelineConfig}
              className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
            >
              Salvar Configurações
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* Topo: Seletor de Datas (Predefinidas e Personalizável) */}
          <div className="space-y-3 pb-5 border-b border-zinc-800/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              Período Global dos Dados
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'all', label: 'Todo Período' },
                  { id: 'today', label: 'Hoje' },
                  { id: '7d', label: '7 Dias' },
                  { id: '30d', label: '30 Dias' },
                  { id: '90d', label: '90 Dias' },
                  { id: 'custom', label: 'Personalizado' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setDatePreset(preset.id)}
                  className={cn(
                    'px-2.5 py-2 rounded-xl border text-[11px] font-semibold transition cursor-pointer',
                    datePreset === preset.id
                      ? 'bg-amber-500 border-amber-500 text-zinc-950 font-bold'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {datePreset === 'custom' && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="space-y-1">
                  <label className="block text-[11px] text-zinc-400">De</label>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] text-zinc-400">Até</label>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5 pt-1">
              <label className="block text-[11px] text-zinc-400">Filtrar por Tag</label>
              <SelectDropdown
                value={selectedTag}
                onChange={setSelectedTag}
                className="w-full"
                buttonClassName="w-full min-w-0 normal-case font-medium"
                options={[
                  { value: 'all', label: 'Todas as Tags' },
                  ...allTags.map((t) => ({ value: t, label: t })),
                ]}
              />
            </div>
          </div>

          <div className="space-y-3 pb-5 border-b border-zinc-800/80">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-amber-400" />
              Regras de Ordenação
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
                <span className="block text-[11px] text-zinc-400">Ordenar por</span>
                <SelectDropdown
                  value={sortField}
                  onChange={(v) =>
                    setSortField(v as 'createdAt' | 'name' | 'value' | 'updatedAt')
                  }
                  className="w-full"
                  buttonClassName="w-full min-w-0 normal-case font-medium"
                  options={[
                    { value: 'updatedAt', label: 'Última Atualização' },
                    { value: 'createdAt', label: 'Data de Criação' },
                    { value: 'name', label: 'Nome (A-Z)' },
                    { value: 'value', label: 'Valor Estimado' },
                  ]}
                />
              </div>
              <div className="space-y-1.5">
                <span className="block text-[11px] text-zinc-400">Direção</span>
                <SelectDropdown
                  value={sortDirection}
                  onChange={(v) => setSortDirection(v as 'asc' | 'desc')}
                  className="w-full"
                  buttonClassName="w-full min-w-0 normal-case font-medium"
                  options={[
                    { value: 'desc', label: 'Decrescente' },
                    { value: 'asc', label: 'Crescente' },
                  ]}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-amber-400" />
              Elementos do Card
            </p>
            {(
              [
                { key: 'showEmail', label: 'Exibir E-mail' },
                { key: 'showPhone', label: 'Exibir Telefone / WhatsApp' },
                { key: 'showValue', label: 'Exibir Valor Estimado' },
                { key: 'showTags', label: 'Exibir Tags' },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 cursor-pointer"
              >
                <span className="text-xs font-medium text-zinc-200">{item.label}</span>
                <input
                  type="checkbox"
                  checked={displayConfig[item.key]}
                  onChange={(e) =>
                    setDisplayConfig((c) => ({ ...c, [item.key]: e.target.checked }))
                  }
                  className="accent-amber-500 w-4 h-4"
                />
              </label>
            ))}
          </div>
        </div>
      </SideDrawer>

      {/* SideDrawer 5: Novo Funil */}
      <SideDrawer
        open={newPipelineDrawer}
        onClose={() => setNewPipelineDrawer(false)}
        title="Criar Novo Pipeline"
        subtitle="Crie um novo funil independente e configure suas etapas."
        icon={<LayoutGrid className="w-4 h-4" />}
        maxWidthClass="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewPipelineDrawer(false)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="new-pipeline-form"
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
            >
              Criar Pipeline
            </button>
          </div>
        }
      >
        <form id="new-pipeline-form" onSubmit={handleCreatePipeline} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-200">Nome do Funil *</label>
            <input
              type="text"
              required
              value={newPipelineName}
              onChange={(e) => setNewPipelineName(e.target.value)}
              placeholder="Ex: Aquisição de Clientes B2B"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-200">Descrição</label>
            <input
              type="text"
              value={newPipelineDesc}
              onChange={(e) => setNewPipelineDesc(e.target.value)}
              placeholder="Descrição opcional"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>
        </form>
      </SideDrawer>

      {/* SideDrawer 6: Novo Lead */}
      <SideDrawer
        open={newLeadDrawer}
        onClose={() => setNewLeadDrawer(false)}
        title="Cadastrar Potencial Cliente (Lead)"
        subtitle="Adicione o contato ao funil para acompanhamento comercial e cotações."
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
              form="new-lead-form"
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
            >
              Salvar Lead
            </button>
          </div>
        }
      >
        <form id="new-lead-form" onSubmit={handleCreateLead} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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

      {/* SideDrawer 7: Detalhes do Lead */}
      <SideDrawer
        open={Boolean(selectedLead)}
        onClose={() => setSelectedLead(null)}
        title={selectedLead?.name || 'Lead'}
        subtitle={selectedLead?.companyName || 'Detalhes e histórico de interações'}
        icon={<Building2 className="w-4 h-4" />}
        maxWidthClass="max-w-md"
        footer={
          selectedLead ? (
            <button
              type="button"
              onClick={async () => {
                await deleteLead(tenantId, selectedLead.id);
                setSelectedLead(null);
                toast.success('Lead removido.');
              }}
              className="w-full py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold cursor-pointer"
            >
              Excluir Lead
            </button>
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
                placeholder="Registrar contato, apresentação ou observação..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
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
