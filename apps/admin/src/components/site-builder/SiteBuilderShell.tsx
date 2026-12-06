'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Laptop,
  Loader2,
  Rocket,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ADMIN_SECTION_LABELS,
  AdminSectionId,
  DEFAULT_SITE_CONFIG,
  SectionKey,
  SiteConfig,
} from '@/types/site-builder';
import {
  loadDraft,
  publishConfig,
  rollbackToPublished,
  saveDraft,
} from '@/lib/firestore/siteBuilderService';
import { useAuth } from '@/contexts/AuthContext';
import { SectionTreeSidebar } from './SectionTreeSidebar';
import { LivePreviewFrame, PreviewDevice } from './LivePreviewFrame';
import { ThemeEditor } from './editors/ThemeEditor';
import { HeaderEditor, TopbarEditor } from './editors/HeaderTopbarEditor';
import { HeroEditor } from './editors/HeroEditor';
import { TrustBarEditor } from './editors/TrustBarEditor';
import { CategoriesEditor } from './editors/CategoriesEditor';
import { ShowcaseEditor } from './editors/ShowcaseEditor';
import { BomBannerEditor } from './editors/BomBannerEditor';
import { BrandsEditor } from './editors/BrandsEditor';
import { HowItWorksEditor } from './editors/HowItWorksEditor';
import { GuidesEditor } from './editors/GuidesEditor';
import { NewsletterEditor } from './editors/NewsletterEditor';
import { FooterEditor } from './editors/FooterEditor';

export function SiteBuilderShell() {
  const { firebaseUser } = useAuth();
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [selectedSection, setSelectedSection] = useState<AdminSectionId>('hero');
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [rollingBack, setRollingBack] = useState(false);
  const [hasPublished, setHasPublished] = useState(false);
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(false);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isInitialLoadRef = useRef(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await loadDraft();
        if (!active) return;
        setConfig(res.draft);
        setHasPublished(res.hasPublished);
      } catch (err) {
        console.error('Erro ao carregar rascunho:', err);
        toast.error('Não foi possível carregar o rascunho do site.');
      } finally {
        if (active) {
          setLoading(false);
          setTimeout(() => {
            isInitialLoadRef.current = false;
          }, 100);
        }
      }
    })();

    return () => {
      active = false;
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, []);

  const scheduleAutoSave = useCallback((nextConfig: SiteConfig) => {
    if (isInitialLoadRef.current) return;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);

    autoSaveTimerRef.current = setTimeout(async () => {
      try {
        setSaving(true);
        await saveDraft(nextConfig);
        setRefreshSignal((s) => s + 1);
      } catch (err) {
        console.error('Erro no auto-save do rascunho:', err);
      } finally {
        setSaving(false);
      }
    }, 600);
  }, []);

  const updateConfig = useCallback(
    (updater: (prev: SiteConfig) => SiteConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        setHasUnpublishedChanges(true);
        scheduleAutoSave(next);
        return next;
      });
    },
    [scheduleAutoSave]
  );

  const handleMoveSection = (index: number, direction: 'up' | 'down') => {
    updateConfig((prev) => {
      const order = [...prev.sectionsOrder];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= order.length) return prev;
      const [moved] = order.splice(index, 1);
      order.splice(targetIndex, 0, moved);
      return { ...prev, sectionsOrder: order };
    });
  };

  const handleToggleSectionVisibility = (sectionId: AdminSectionId) => {
    updateConfig((prev) => {
      if (sectionId === 'topbar') {
        return {
          ...prev,
          topbar: { ...prev.topbar, isVisible: !prev.topbar.isVisible },
        };
      }
      if (sectionId === 'footer') {
        return {
          ...prev,
          footer: { ...prev.footer, isVisible: !prev.footer.isVisible },
        };
      }
      if (sectionId === 'theme' || sectionId === 'header') {
        return prev;
      }

      const key = sectionId as SectionKey;
      const currentItem = prev.sectionsOrder.find((s) => s.key === key);
      const nextVisible = currentItem ? !currentItem.isVisible : true;

      const sectionsOrder = prev.sectionsOrder.map((s) =>
        s.key === key ? { ...s, isVisible: nextVisible } : s
      );

      return {
        ...prev,
        sectionsOrder,
        [key]: { ...prev[key], isVisible: nextVisible },
      };
    });
  };

  const handleSaveDraft = async () => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    try {
      setSaving(true);
      await saveDraft(config);
      setRefreshSignal((s) => s + 1);
      toast.success('Rascunho salvo com sucesso.');
    } catch (err) {
      console.error('Erro ao salvar rascunho:', err);
      toast.error('Erro ao salvar rascunho.');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardDraft = async () => {
    if (!hasPublished) {
      setConfig(DEFAULT_SITE_CONFIG);
      setHasUnpublishedChanges(true);
      await saveDraft(DEFAULT_SITE_CONFIG);
      setRefreshSignal((s) => s + 1);
      toast.info('Configuração restaurada para o padrão inicial.');
      return;
    }

    try {
      setRollingBack(true);
      const restored = await rollbackToPublished();
      setConfig(restored);
      setHasUnpublishedChanges(false);
      setRefreshSignal((s) => s + 1);
      toast.success('Rascunho descartado. Restaurado da versão publicada.');
    } catch (err) {
      console.error('Erro ao descartar rascunho:', err);
      toast.error('Não foi possível restaurar a versão publicada.');
    } finally {
      setRollingBack(false);
    }
  };

  const handlePublish = async () => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    try {
      setPublishing(true);
      await saveDraft(config);
      await publishConfig(config, firebaseUser?.email || 'admin@incomtec.com.br');
      setHasPublished(true);
      setHasUnpublishedChanges(false);
      setConfirmPublishOpen(false);
      setRefreshSignal((s) => s + 1);
      toast.success('Alterações publicadas no site com sucesso!');
    } catch (err) {
      console.error('Erro ao publicar site:', err);
      toast.error('Erro ao publicar alterações.');
    } finally {
      setPublishing(false);
    }
  };

  const renderEditor = () => {
    switch (selectedSection) {
      case 'theme':
        return (
          <ThemeEditor
            value={config.theme}
            onChange={(theme) => updateConfig((prev) => ({ ...prev, theme }))}
          />
        );
      case 'topbar':
        return (
          <TopbarEditor
            value={config.topbar}
            onChange={(topbar) => updateConfig((prev) => ({ ...prev, topbar }))}
          />
        );
      case 'header':
        return (
          <HeaderEditor
            value={config.header}
            onChange={(header) => updateConfig((prev) => ({ ...prev, header }))}
          />
        );
      case 'hero':
        return (
          <HeroEditor
            value={config.hero}
            onChange={(hero) => updateConfig((prev) => ({ ...prev, hero }))}
          />
        );
      case 'trustBar':
        return (
          <TrustBarEditor
            value={config.trustBar}
            onChange={(trustBar) => updateConfig((prev) => ({ ...prev, trustBar }))}
          />
        );
      case 'visualCategories':
        return (
          <CategoriesEditor
            value={config.visualCategories}
            onChange={(visualCategories) =>
              updateConfig((prev) => ({ ...prev, visualCategories }))
            }
          />
        );
      case 'featuredProducts':
        return (
          <ShowcaseEditor
            value={config.featuredProducts}
            onChange={(featuredProducts) =>
              updateConfig((prev) => ({ ...prev, featuredProducts }))
            }
          />
        );
      case 'bomCtaBanner':
        return (
          <BomBannerEditor
            value={config.bomCtaBanner}
            onChange={(bomCtaBanner) =>
              updateConfig((prev) => ({ ...prev, bomCtaBanner }))
            }
          />
        );
      case 'howItWorks':
        return (
          <HowItWorksEditor
            value={config.howItWorks}
            onChange={(howItWorks) =>
              updateConfig((prev) => ({ ...prev, howItWorks }))
            }
          />
        );
      case 'guidesSection':
        return (
          <GuidesEditor
            value={config.guidesSection}
            onChange={(guidesSection) =>
              updateConfig((prev) => ({ ...prev, guidesSection }))
            }
          />
        );
      case 'partnerBrands':
        return (
          <BrandsEditor
            value={config.partnerBrands}
            onChange={(partnerBrands) =>
              updateConfig((prev) => ({ ...prev, partnerBrands }))
            }
          />
        );
      case 'newsletter':
        return (
          <NewsletterEditor
            value={config.newsletter}
            onChange={(newsletter) =>
              updateConfig((prev) => ({ ...prev, newsletter }))
            }
          />
        );
      case 'footer':
        return (
          <FooterEditor
            value={config.footer}
            onChange={(footer) => updateConfig((prev) => ({ ...prev, footer }))}
          />
        );
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[600px] bg-zinc-950 border border-zinc-800 rounded-2xl">
        <div className="flex flex-col items-center gap-3 text-zinc-400">
          <Loader2 className="w-7 h-7 animate-spin text-amber-500" />
          <p className="text-sm">Carregando Editor Visual...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:h-[calc(100vh-140px)] min-h-[680px] w-full max-w-full bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden">
      {/* Barra Superior Fixa (Toolbar do Editor) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-zinc-900/90 border-b border-zinc-800 shrink-0">
        <div className="flex items-center gap-3">
          {hasUnpublishedChanges || !hasPublished ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/30">
              <Clock className="w-3.5 h-3.5" />
              Rascunho não publicado
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Sincronizado com Produção
            </span>
          )}

          {saving && (
            <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              Salvando rascunho...
            </span>
          )}
        </div>

        {/* Seletor de Dispositivo */}
        <div className="flex items-center gap-1 p-1 bg-zinc-950 border border-zinc-800 rounded-xl">
          <button
            type="button"
            onClick={() => setDevice('desktop')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
              device === 'desktop'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Laptop className="w-3.5 h-3.5" />
            Desktop
          </button>
          <button
            type="button"
            onClick={() => setDevice('tablet')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
              device === 'tablet'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Tablet className="w-3.5 h-3.5" />
            Tablet
          </button>
          <button
            type="button"
            onClick={() => setDevice('mobile')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
              device === 'mobile'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            Mobile
          </button>
        </div>

        {/* Ações */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={rollingBack || publishing}
            onClick={handleDiscardDraft}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-zinc-900 text-zinc-300 border border-zinc-700 hover:bg-zinc-800 hover:text-white disabled:opacity-50 transition-colors"
          >
            {rollingBack ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            Descartar Rascunho
          </button>

          <button
            type="button"
            disabled={saving || publishing}
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-zinc-800 text-zinc-100 border border-zinc-700 hover:bg-zinc-700 disabled:opacity-50 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            Salvar Rascunho
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={() => setConfirmPublishOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-500 text-zinc-950 hover:bg-amber-400 disabled:opacity-50 transition-colors shadow-lg shadow-amber-500/20"
          >
            {publishing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Rocket className="w-3.5 h-3.5" />
            )}
            Publicar no Site
          </button>
        </div>
      </div>

      {/* Layout Split-Screen 3 Colunas */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[240px_380px_minmax(0,1fr)] xl:grid-cols-[250px_420px_minmax(0,1fr)] min-h-0 min-w-0 overflow-hidden">
        {/* Coluna Esquerda: Árvore de Seções */}
        <SectionTreeSidebar
          sectionsOrder={config.sectionsOrder}
          topbarVisible={config.topbar.isVisible}
          footerVisible={config.footer.isVisible}
          selectedSection={selectedSection}
          onSelectSection={setSelectedSection}
          onMoveSection={handleMoveSection}
          onToggleSectionVisibility={handleToggleSectionVisibility}
        />

        {/* Coluna Central: Inspetor Granulado */}
        <section className="flex flex-col h-full bg-zinc-950 min-h-0 min-w-0">
          <div className="px-4 py-3 border-b border-zinc-800 bg-zinc-900/40 shrink-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              Inspetor de Seção
            </p>
            <h2 className="text-sm font-semibold text-zinc-100 mt-0.5">
              {ADMIN_SECTION_LABELS[selectedSection]}
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto p-4">{renderEditor()}</div>
        </section>

        {/* Coluna Direita: Live Preview */}
        <LivePreviewFrame device={device} refreshSignal={refreshSignal} />
      </div>

      {/* Modal de Confirmação de Publicação */}
      {confirmPublishOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-zinc-100">
              Publicar alterações em produção?
            </h3>
            <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
              O rascunho atual será copiado para{' '}
              <code className="text-amber-400">cms/site_config_published</code> e
              entrará no ar imediatamente para todos os visitantes da loja,
              gerando um snapshot no histórico de versões.
            </p>

            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                type="button"
                disabled={publishing}
                onClick={() => setConfirmPublishOpen(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublish}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {publishing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Rocket className="w-3.5 h-3.5" />
                )}
                Confirmar Publicação
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
