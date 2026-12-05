'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';

export function DynamicCategoriesGrid() {
  const { config } = useSiteConfig();
  const { visualCategories } = config;

  if (!visualCategories.isVisible) return null;

  const colsClass =
    visualCategories.columnsDesktop === 2
      ? 'lg:grid-cols-2'
      : visualCategories.columnsDesktop === 4
        ? 'lg:grid-cols-4'
        : 'lg:grid-cols-3';

  return (
    <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
            {visualCategories.eyebrowText}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            {visualCategories.title}
          </h2>
        </div>
        <Link
          href={visualCategories.ctaHref}
          className="text-sm font-semibold text-amber-600 hover:text-amber-700 inline-flex items-center gap-1"
        >
          {visualCategories.ctaLabel} <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className={`grid grid-cols-1 sm:grid-cols-2 ${colsClass} gap-5`}>
        {visualCategories.categories
          .filter((c) => c.isVisible)
          .map((cat) => (
            <Link
              key={cat.id}
              href={cat.href}
              className="group bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-xl hover:border-amber-400 transition-all duration-300 flex items-center gap-4"
            >
              <div className="w-24 h-24 shrink-0 rounded-xl bg-white border border-slate-100 p-2 flex items-center justify-center overflow-hidden">
                <img
                  src={cat.imageUrl}
                  alt={cat.title}
                  className="max-h-full max-w-full object-contain group-hover:scale-110 transition-transform duration-300"
                />
              </div>
              <div className="space-y-1">
                <span
                  style={{
                    backgroundColor: cat.badgeBgColor,
                    color: cat.badgeTextColor,
                  }}
                  className="text-[11px] font-bold px-2 py-0.5 rounded-full inline-block"
                >
                  {cat.countLabel}
                </span>
                <h3 className="text-sm font-bold text-slate-900 group-hover:text-amber-700 transition-colors">
                  {cat.title}
                </h3>
                <p className="text-xs text-slate-500 line-clamp-2">{cat.description}</p>
              </div>
            </Link>
          ))}
      </div>
    </section>
  );
}
