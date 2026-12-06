'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, ChevronRight, Clock } from 'lucide-react';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { DEFAULT_SITE_CONFIG } from '@/lib/firestore/siteConfigService';

export default function GuiasPage() {
  const { config } = useSiteConfig();
  const guides = config.guidesSection ?? DEFAULT_SITE_CONFIG.guidesSection;
  const items = (guides?.items ?? []).filter((i) => i.isVisible);

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        <section className="bg-zinc-950 text-white border-b border-amber-500/20 py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
            <nav className="flex items-center gap-2 text-xs text-zinc-400">
              <Link href="/" className="hover:text-amber-400">
                Início
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
              <span className="text-amber-400 font-semibold">Guias & Dicas Técnicas</span>
            </nav>

            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-400">
                <BookOpen className="w-3.5 h-3.5" />
                {guides?.eyebrowText || 'Conteúdo Prático para Compradores'}
              </span>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                {guides?.title || 'Guias & Dicas Técnicas'}
              </h1>
              <p className="text-sm text-zinc-300">
                {guides?.subtitle}
              </p>
            </div>
          </div>
        </section>

        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-12 flex-1">
          {items.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
              <BookOpen className="w-10 h-10 text-amber-500 mx-auto" />
              <h2 className="text-lg font-extrabold text-slate-900">
                Nenhum guia publicado no banco de dados
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                Os guias técnicos publicados pelo painel administrativo aparecerão automaticamente aqui.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item) => {
              const slug = item.slug || item.id;
              return (
                <Link
                  key={item.id}
                  href={`/guias/${encodeURIComponent(slug)}`}
                  className="group bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-lg hover:border-amber-400 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        {item.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="w-3.5 h-3.5" />
                        {item.readTime}
                      </span>
                    </div>

                    <h2 className="text-lg font-extrabold text-slate-900 group-hover:text-amber-700 transition-colors">
                      {item.title}
                    </h2>

                    <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 pt-3 border-t border-slate-100">
                    Ler guia completo
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </Link>
              );
            })}
            </div>
          )}
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
