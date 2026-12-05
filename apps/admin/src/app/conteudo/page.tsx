'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  LayoutTemplate,
  Image as ImageIcon,
  Sparkles,
  BookOpen,
  Plus,
  Eye,
  EyeOff,
  Calendar,
  Link2,
  Database,
  X,
  CheckCircle2,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { cmsRepo } from '@/lib/firestore/repository';
import type { AdminMockData } from '@/contexts/MockModeContext';
import { cn } from '@/lib/utils';

type BannerItem = AdminMockData['cmsBanners'][number];
type ShowcaseItem = AdminMockData['cmsShowcases'][number];
type BlogPostItem = AdminMockData['cmsBlogPosts'][number];

export default function CmsContentPage() {
  const [activeTab, setActiveTab] = useState<'banners' | 'showcases' | 'blog'>('banners');
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [showcases, setShowcases] = useState<ShowcaseItem[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPostItem[]>([]);

  // Modal de novo banner
  const [newBannerModal, setNewBannerModal] = useState(false);
  const [bnTitle, setBnTitle] = useState('');
  const [bnSubtitle, setBnSubtitle] = useState('');
  const [bnLink, setBnLink] = useState('/categorias');

  useEffect(() => {
    const unsub = cmsRepo.subscribe(
      (docs) => {
        const bns: BannerItem[] = [];
        const shws: ShowcaseItem[] = [];
        const posts: BlogPostItem[] = [];
        docs.forEach((d) => {
          if (d.type === 'showcase') {
            shws.push({
              ...(d as unknown as ShowcaseItem),
              id: d.id,
              title: String(d.title || 'Vitrine'),
              rule: String(d.rule || 'Destaques'),
              limit: Number(d.limit ?? 8),
              order: Number(d.order ?? 1),
              isActive: Boolean(d.isActive ?? true),
            });
          } else if (d.type === 'blog') {
            posts.push({
              ...(d as unknown as BlogPostItem),
              id: d.id,
              title: String(d.title || 'Artigo'),
              category: String(d.category || 'Técnico'),
              author: String(d.author || 'Engenharia INCOMTEC'),
              publishedAt: String(d.publishedAt || '—'),
              relatedSkus: Array.isArray(d.relatedSkus) ? d.relatedSkus.map(String) : [],
            });
          } else {
            bns.push({
              ...(d as unknown as BannerItem),
              id: d.id,
              title: String(d.title || 'Banner'),
              subtitle: String(d.subtitle || ''),
              linkUrl: String(d.linkUrl || d.link || '/categorias'),
              period: String(d.period || 'Contínuo'),
              order: Number(d.order ?? 1),
              isActive: Boolean(d.isActive ?? true),
            });
          }
        });
        setBanners(bns);
        setShowcases(shws);
        setBlogPosts(posts);
      },
      () => {
        setBanners([]);
        setShowcases([]);
        setBlogPosts([]);
      }
    );
    return () => unsub();
  }, []);

  const handleCreateBanner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bnTitle.trim()) return;
    setBanners((prev) => [
      {
        id: `bn-${Date.now()}`,
        title: bnTitle.trim(),
        subtitle: bnSubtitle.trim() || 'Campanha industrial em destaque na vitrine pública',
        linkUrl: bnLink.trim() || '/',
        period: 'Imediato',
        order: prev.length + 1,
        isActive: true,
      },
      ...prev,
    ]);
    setBnTitle('');
    setBnSubtitle('');
    setNewBannerModal(false);
    toast.success('Banner publicado na vitrine da Home!');
  };

  return (
    <AdminShell
      title="Vitrine e Conteúdo"
      subtitle="Gerencie banners promocionais, vitrines em destaque e artigos técnicos da loja"
      actions={
        <button
          type="button"
          onClick={() => setNewBannerModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Novo Banner</span>
        </button>
      }
    >
      <div className="space-y-5 max-w-[1600px] mx-auto">
        {/* Abas CMS */}
        <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-1.5 inline-flex flex-wrap gap-1 text-xs font-semibold">
          {[
            { id: 'banners', label: `Banners da Home (${banners.length})`, icon: ImageIcon },
            { id: 'showcases', label: `Vitrines Curadas (${showcases.length})`, icon: LayoutTemplate },
            { id: 'blog', label: `Blog & Notas Técnicas (${blogPosts.length})`, icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as 'banners' | 'showcases' | 'blog')}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition cursor-pointer',
                  activeTab === tab.id
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {banners.length === 0 && showcases.length === 0 && blogPosts.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">Nenhum conteúdo encontrado no Firestore</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Crie um novo banner acima ou cadastre itens na coleção <code className="text-zinc-300">cms</code>.
            </p>
          </div>
        ) : activeTab === 'banners' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {banners.map((bn) => (
              <div
                key={bn.id}
                className="bg-zinc-950 border border-zinc-800/90 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                {/* Prévia visual do banner */}
                <div className="bg-gradient-to-r from-zinc-900 via-amber-950 to-zinc-900 p-5 border-b border-zinc-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      Ordem #{bn.order}
                    </span>
                    <span
                      className={cn(
                        'text-[10px] font-bold px-2 py-0.5 rounded-full border',
                        bn.isActive
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      )}
                    >
                      {bn.isActive ? 'Ativo na Loja' : 'Pausado'}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-white">{bn.title}</h3>
                  <p className="text-xs text-zinc-300 mt-1">{bn.subtitle}</p>
                </div>

                <div className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5 text-[11px] text-zinc-400">
                    <p className="flex items-center gap-1.5 font-mono">
                      <Link2 className="w-3.5 h-3.5 text-zinc-500" />
                      {bn.linkUrl}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                      {bn.period}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBanners((prev) =>
                        prev.map((x) => (x.id === bn.id ? { ...x, isActive: !x.isActive } : x))
                      );
                      toast.info(bn.isActive ? 'Banner pausado na vitrine' : 'Banner ativado!');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-200 font-semibold cursor-pointer"
                  >
                    {bn.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{bn.isActive ? 'Pausar' : 'Ativar'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : activeTab === 'showcases' ? (
          <div className="space-y-3">
            {showcases.map((sh) => (
              <div
                key={sh.id}
                className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                      Seção #{sh.order}
                    </span>
                    <h3 className="font-bold text-white text-sm">{sh.title}</h3>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Regra: <strong className="text-zinc-200">{sh.rule}</strong> • Limite:{' '}
                    {sh.limit} SKUs
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowcases((prev) =>
                      prev.map((x) => (x.id === sh.id ? { ...x, isActive: !x.isActive } : x))
                    );
                    toast.success('Visibilidade da vitrine atualizada');
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-lg border font-semibold cursor-pointer',
                    sh.isActive
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  )}
                >
                  {sh.isActive ? 'Visível na Home' : 'Oculta'}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {blogPosts.map((post) => (
              <div
                key={post.id}
                className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      {post.category}
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      {post.author} • {post.publishedAt}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white">{post.title}</h3>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {post.relatedSkus.map((sku) => (
                      <span
                        key={sku}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300"
                      >
                        SKU: {sku}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBlogPosts((prev) =>
                      prev.map((x) => (x.id === post.id ? { ...x, isPublished: !x.isPublished } : x))
                    );
                    toast.success(post.isPublished ? 'Artigo movido para rascunho' : 'Artigo publicado!');
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-lg border font-semibold cursor-pointer',
                    post.isPublished
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  )}
                >
                  {post.isPublished ? 'Publicado' : 'Rascunho'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Novo Banner */}
      {newBannerModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateBanner}
            className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-md shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Novo Banner Promocional</h3>
              <button
                type="button"
                onClick={() => setNewBannerModal(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-zinc-300 block">Título Principal *</label>
                <input
                  type="text"
                  required
                  value={bnTitle}
                  onChange={(e) => setBnTitle(e.target.value)}
                  placeholder="Ex: Ofertas em Sensores Omron IP67"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-semibold text-zinc-300 block">Subtítulo</label>
                <input
                  type="text"
                  value={bnSubtitle}
                  onChange={(e) => setBnSubtitle(e.target.value)}
                  placeholder="Pronta entrega e preços escalonados..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-semibold text-zinc-300 block">URL de Destino</label>
                <input
                  type="text"
                  value={bnLink}
                  onChange={(e) => setBnLink(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewBannerModal(false)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Publicar</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
