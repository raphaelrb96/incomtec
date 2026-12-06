'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Rocket,
  Save,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { AdminShell } from '@/components/AdminShell';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { useAuth } from '@/contexts/AuthContext';
import {
  loadDraft,
  publishConfig,
  saveDraft,
} from '@/lib/firestore/siteBuilderService';
import {
  DEFAULT_SITE_CONFIG,
  GuideCardItem,
  SiteConfig,
} from '@/types/site-builder';
import { cn } from '@/lib/utils';

function slugifyGuide(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const GUIDE_CATEGORY_OPTIONS = [
  { value: 'Compras', label: 'Compras' },
  { value: 'Compras B2B', label: 'Compras B2B' },
  { value: 'Automação', label: 'Automação' },
  { value: 'Sensores', label: 'Sensores' },
  { value: 'Segurança NR-12', label: 'Segurança NR-12' },
  { value: 'Acionamentos', label: 'Acionamentos' },
  { value: 'Manutenção', label: 'Manutenção' },
  { value: 'Gestão', label: 'Gestão' },
];

export default function AdminGuidesManagerPage() {
  const { firebaseUser } = useAuth();
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Drawer de Criação / Edição
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManual, setSlugManual] = useState(false);
  const [category, setCategory] = useState('Compras B2B');
  const [readTime, setReadTime] = useState('4 min');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);

  useEffect(() => {
    let active = true;
    loadDraft()
      .then((res) => {
        if (active) setConfig(res.draft);
      })
      .catch(() => toast.error('Erro ao carregar guias do Firestore.'))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const guides = config.guidesSection.items;

  const categories = useMemo(
    () => Array.from(new Set(guides.map((g) => g.category).filter(Boolean))).sort(),
    [guides]
  );

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...guides]
      .sort((a, b) => {
        const featDiff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
        if (featDiff !== 0) return featDiff;
        return (b.publishedAtMs ?? 0) - (a.publishedAtMs ?? 0);
      })
      .filter((g) => {
        if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          g.title.toLowerCase().includes(q) ||
          g.category.toLowerCase().includes(q) ||
          (g.slug || '').toLowerCase().includes(q)
        );
      });
  }, [guides, search, categoryFilter]);

  const persistGuides = async (nextItems: GuideCardItem[], message?: string) => {
    const nextConfig: SiteConfig = {
      ...config,
      guidesSection: {
        ...config.guidesSection,
        items: nextItems,
      },
    };
    setConfig(nextConfig);
    try {
      setSaving(true);
      await saveDraft(nextConfig);
      if (message) toast.success(message);
    } catch {
      toast.error('Erro ao salvar alterações dos guias.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    try {
      setPublishing(true);
      await saveDraft(config);
      await publishConfig(config, firebaseUser?.uid || 'admin');
      toast.success('Guias publicados na loja com sucesso!');
    } catch {
      toast.error('Não foi possível publicar os guias.');
    } finally {
      setPublishing(false);
    }
  };

  const openCreateDrawer = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setSlugManual(false);
    setCategory('Compras B2B');
    setReadTime('4 min');
    setSummary('');
    setContent('');
    setIsVisible(true);
    setIsFeatured(false);
    setDrawerOpen(true);
  };

  const openEditDrawer = (item: GuideCardItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setSlug(item.slug || slugifyGuide(item.title));
    setSlugManual(true);
    setCategory(item.category || 'Compras B2B');
    setReadTime(item.readTime || '4 min');
    setSummary(item.summary || '');
    setContent(item.content || '');
    setIsVisible(item.isVisible);
    setIsFeatured(Boolean(item.isFeatured));
    setDrawerOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) {
      toast.error('Preencha pelo menos o Título e o Resumo do guia.');
      return;
    }

    const finalSlug = slugifyGuide(slug || title);
    const now = Date.now();

    if (editingId) {
      const nextItems = guides.map((g) =>
        g.id === editingId
          ? {
              ...g,
              title: title.trim(),
              slug: finalSlug,
              category: category.trim() || 'Geral',
              readTime: readTime.trim() || '4 min',
              summary: summary.trim(),
              content: content.trim(),
              isVisible,
              isFeatured,
              href: `/guias/${finalSlug}`,
              publishedAtMs: g.publishedAtMs ?? now,
            }
          : g
      );
      await persistGuides(nextItems, `Guia "${title.trim()}" atualizado no rascunho!`);
    } else {
      const newGuide: GuideCardItem = {
        id: `guide-${now}`,
        slug: finalSlug,
        isVisible,
        isFeatured,
        publishedAtMs: now,
        category: category.trim() || 'Geral',
        readTime: readTime.trim() || '4 min',
        title: title.trim(),
        summary: summary.trim(),
        content: content.trim(),
        href: `/guias/${finalSlug}`,
      };
      await persistGuides([newGuide, ...guides], `Guia "${title.trim()}" criado!`);
    }
    setDrawerOpen(false);
  };

  const handleDeleteGuide = async (item: GuideCardItem) => {
    const nextItems = guides.filter((g) => g.id !== item.id);
    await persistGuides(nextItems, `Guia "${item.title}" removido.`);
  };

  const visibleCount = guides.filter((g) => g.isVisible).length;
  const featuredCount = guides.filter((g) => g.isVisible && g.isFeatured).length;

  return (
    <AdminShell
      title="Guias & Dicas Técnicas"
      subtitle="Gerencie artigos técnicos completos exibidos na Home (4 destaques/recentes) e na página pública /guias"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/conteudo"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-semibold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Editor do Site</span>
          </Link>
          <button
            type="button"
            onClick={openCreateDrawer}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-amber-500/50 text-zinc-100 text-xs font-semibold cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Novo Guia</span>
          </button>
          <button
            type="button"
            disabled={publishing || saving}
            onClick={handlePublish}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-bold cursor-pointer transition"
          >
            {publishing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Rocket className="w-3.5 h-3.5" />
            )}
            <span>Publicar no Site</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5 max-w-[1600px] mx-auto">
        {/* KPIs */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Total de Artigos
              </p>
              <p className="text-2xl font-black font-mono text-white mt-1">{guides.length}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-amber-400" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Publicados em /guias
              </p>
              <p className="text-2xl font-black font-mono text-emerald-400 mt-1">
                {visibleCount}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
              <Eye className="w-5 h-5 text-emerald-400" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-amber-500/30 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-amber-300">
                Destaques na Home (Máx. 4)
              </p>
              <p className="text-2xl font-black font-mono text-amber-400 mt-1">
                {featuredCount}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
              <Star className="w-5 h-5 text-amber-400" />
            </div>
          </div>
        </section>

        {/* Barra de Filtros */}
        <section className="relative z-30 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar guia por título, categoria ou slug..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-8 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="w-full sm:w-56">
            <FilterSelect
              value={categoryFilter}
              onChange={setCategoryFilter}
              allLabel="Todas as Categorias"
              searchable={false}
              options={categories.map((c) => ({ value: c, label: c }))}
            />
          </div>
        </section>

        {/* Listagem */}
        {loading ? (
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-2xl p-12 flex items-center justify-center gap-2 text-xs text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
            <span>Carregando guias...</span>
          </div>
        ) : filteredGuides.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-2xl p-12 text-center space-y-3">
            <BookOpen className="w-9 h-9 text-zinc-600 mx-auto" />
            <p className="text-sm font-bold text-white">Nenhum guia encontrado</p>
            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Criar Primeiro Guia
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredGuides.map((guide) => (
              <div
                key={guide.id}
                className={cn(
                  'bg-zinc-950 border rounded-2xl p-4 flex flex-col justify-between gap-4 transition',
                  guide.isVisible
                    ? 'border-zinc-800/90'
                    : 'border-zinc-900 opacity-60'
                )}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300">
                      {guide.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400 font-mono">
                      <Clock className="w-3 h-3" />
                      {guide.readTime}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-white leading-snug">
                    {guide.title}
                  </h3>

                  <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                    {guide.summary}
                  </p>

                  <p className="text-[10px] font-mono text-zinc-500 truncate">
                    /guias/{guide.slug || guide.id}
                  </p>
                </div>

                <div className="pt-3 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        persistGuides(
                          guides.map((g) =>
                            g.id === guide.id ? { ...g, isFeatured: !g.isFeatured } : g
                          )
                        )
                      }
                      title="Priorizar nos 4 destaques da Home"
                      className={cn(
                        'inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer transition',
                        guide.isFeatured
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      )}
                    >
                      <Star className="w-3 h-3" />
                      <span>Destaque</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        persistGuides(
                          guides.map((g) =>
                            g.id === guide.id ? { ...g, isVisible: !g.isVisible } : g
                          )
                        )
                      }
                      className={cn(
                        'inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer transition',
                        guide.isVisible
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      )}
                    >
                      {guide.isVisible ? (
                        <Eye className="w-3 h-3" />
                      ) : (
                        <EyeOff className="w-3 h-3" />
                      )}
                      <span>{guide.isVisible ? 'Publicado' : 'Oculto'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditDrawer(guide)}
                      title="Editar guia"
                      className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-amber-400 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGuide(guide)}
                      title="Excluir guia"
                      className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Drawer de Criação / Edição de Guia */}
      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Editar Guia Técnico' : 'Novo Guia Técnico'}
        subtitle="Artigo exibido em /guias/[slug] e nos destaques da Home"
        icon={<BookOpen className="w-4 h-4 text-amber-400" />}
        maxWidthClass="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="guide-editor-form"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Salvar Guia</span>
            </button>
          </div>
        }
      >
        <form id="guide-editor-form" onSubmit={handleSaveForm} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">Título do Guia *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => {
                const nextTitle = e.target.value;
                setTitle(nextTitle);
                if (!slugManual) setSlug(slugifyGuide(nextTitle));
              }}
              placeholder="Ex: Como montar lista de cotação sem erros"
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">Slug Público (/guias/[slug])</label>
            <input
              type="text"
              value={slug}
              onChange={(e) => {
                setSlugManual(true);
                setSlug(e.target.value);
              }}
              placeholder="como-montar-lista-de-cotacao-sem-erros"
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 font-mono text-zinc-200 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Categoria</label>
              <FilterSelect
                value={category}
                onChange={setCategory}
                clearable={false}
                searchable
                searchPlaceholder="Buscar categoria..."
                options={
                  GUIDE_CATEGORY_OPTIONS.some((o) => o.value === category)
                    ? GUIDE_CATEGORY_OPTIONS
                    : [...GUIDE_CATEGORY_OPTIONS, { value: category, label: category }]
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Tempo de Leitura</label>
              <input
                type="text"
                value={readTime}
                onChange={(e) => setReadTime(e.target.value)}
                placeholder="Ex: 4 min"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setIsVisible((v) => !v)}
              className={cn(
                'flex items-center justify-between px-3 py-2.5 rounded-xl border cursor-pointer',
                isVisible
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              )}
            >
              <span className="font-semibold">Publicado no Site</span>
              {isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setIsFeatured((v) => !v)}
              className={cn(
                'flex items-center justify-between px-3 py-2.5 rounded-xl border cursor-pointer',
                isFeatured
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              )}
            >
              <span className="font-semibold">Destaque na Home</span>
              <Star className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">Resumo Curto (Card) *</label>
            <textarea
              rows={2}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Resumo exibido nos cards da Home e da página /guias..."
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="font-semibold text-zinc-300 block">
                Conteúdo Completo (/guias/[slug])
              </label>
              <span className="text-[11px] text-amber-400/90 font-medium">
                Markdown suportado (##, **negrito**, listas, &gt; dicas, tabelas)
              </span>
            </div>
            <textarea
              rows={12}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Escreva o guia técnico completo em Markdown (## Seções, - Listas, > Dicas, | Tabelas |)..."
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-100 font-mono text-xs leading-relaxed focus:outline-none focus:border-amber-500"
            />
          </div>
        </form>
      </SideDrawer>
    </AdminShell>
  );
}
