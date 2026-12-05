'use client';

import { useSiteConfig } from '@/contexts/SiteConfigContext';

export function DynamicBrandsStrip() {
  const { config } = useSiteConfig();
  const { partnerBrands } = config;

  if (!partnerBrands.isVisible) return null;

  return (
    <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-12">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400 text-center mb-4">
          {partnerBrands.title}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {partnerBrands.brands.map((brand) => (
            <span
              key={brand.name}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-extrabold tracking-wide text-slate-700"
            >
              {brand.name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
