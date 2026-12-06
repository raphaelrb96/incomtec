'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, BookOpen, ChevronRight, Clock, FileText } from 'lucide-react';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';
import { MarkdownArticle } from '@/components/ui/MarkdownArticle';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { DEFAULT_SITE_CONFIG } from '@/lib/firestore/siteConfigService';

export default function GuiaDetalhePage() {
  const params = useParams<{ slug: string }>();
  const { config } = useSiteConfig();
  const guides = config.guidesSection ?? DEFAULT_SITE_CONFIG.guidesSection;
  const decodedSlug = decodeURIComponent(params?.slug || '').toLowerCase();

  const item =
    guides?.items.find(
      (g) =>
        (g.slug && g.slug.toLowerCase() === decodedSlug) ||
        g.id.toLowerCase() === decodedSlug
    ) ?? null;

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 flex-1 space-y-8">
          <nav className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
            <Link href="/" className="hover:text-amber-600">
              Início
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
            <Link href="/guias" className="hover:text-amber-600">
              Guias & Dicas
            </Link>
            {item && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                <span className="text-slate-800 font-semibold truncate">{item.title}</span>
              </>
            )}
          </nav>

          {!item ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
              <BookOpen className="w-10 h-10 text-amber-500 mx-auto" />
              <h1 className="text-xl font-black text-slate-900">Guia não encontrado</h1>
              <Link
                href="/guias"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-xs font-extrabold"
              >
                <ArrowLeft className="w-4 h-4" />
                Ver todos os guias
              </Link>
            </div>
          ) : (
            <article className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-6">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  {item.category}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                  <Clock className="w-3.5 h-3.5" />
                  Leitura: {item.readTime}
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-black text-slate-900 leading-tight">
                {item.title}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 font-medium leading-relaxed border-l-4 border-amber-500 pl-4">
                {item.summary}
              </p>

              <div className="pt-4 border-t border-slate-100">
                <MarkdownArticle
                  content={
                    item.content ||
                    'Conteúdo técnico em atualização pelo nosso time editorial no painel administrativo.'
                  }
                />
              </div>

              <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <Link
                  href="/guias"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-amber-700"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Voltar para todos os guias
                </Link>

                <Link
                  href="/cotacoes/nova"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold transition"
                >
                  <FileText className="w-4 h-4" />
                  Solicitar Cotação Agora
                </Link>
              </div>
            </article>
          )}
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
