'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { DEFAULT_SITE_CONFIG } from '@/lib/firestore/siteConfigService';

export function DynamicGuidesSection() {
  const { config } = useSiteConfig();
  const guides = config.guidesSection ?? DEFAULT_SITE_CONFIG.guidesSection;

  if (!guides || !guides.isVisible) return null;

  const visibleItems = [...guides.items]
    .filter((i) => i.isVisible)
    .sort((a, b) => {
      const featDiff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
      if (featDiff !== 0) return featDiff;
      return (b.publishedAtMs ?? 0) - (a.publishedAtMs ?? 0);
    })
    .slice(0, 4);

  if (visibleItems.length === 0) return null;

  return (
    <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-amber-600">
            <BookOpen className="w-3.5 h-3.5" />
            {guides.eyebrowText}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {guides.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">{guides.subtitle}</p>
        </div>

        <Link
          href="/guias"
          className="text-xs sm:text-sm font-bold text-amber-600 hover:text-amber-700 inline-flex items-center gap-1.5 shrink-0"
        >
          Ver todos os guias
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {visibleItems.map((item) => {
          const guideSlug = item.slug || item.id;
          return (
          <Link
            key={item.id}
            href={`/guias/${encodeURIComponent(guideSlug)}`}
            className="group bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-lg hover:border-amber-400 transition-all flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70">
                  {item.category}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Clock className="w-3 h-3" />
                  {item.readTime}
                </span>
              </div>

              <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-amber-700 transition-colors leading-snug">
                {item.title}
              </h3>

              <p className="text-xs text-slate-500 leading-relaxed line-clamp-3">
                {item.summary}
              </p>
            </div>

            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 pt-2 border-t border-slate-100">
              Ler guia completo
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </Link>
          );
        })}
      </div>
    </section>
  );
}
