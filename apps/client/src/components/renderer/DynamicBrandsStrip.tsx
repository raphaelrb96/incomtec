'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Award, ShieldCheck } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { getRealBrands, type RealBrandItem } from '@/lib/firestore/catalogService';
import { BrandLogo } from './BrandLogo';

export function DynamicBrandsStrip() {
  const { config } = useSiteConfig();
  const { partnerBrands } = config;
  const [realBrands, setRealBrands] = useState<RealBrandItem[]>([]);

  useEffect(() => {
    getRealBrands().then(setRealBrands);
  }, []);

  if (!partnerBrands.isVisible) return null;

  const featuredBrands = realBrands.filter((b) => b.isFeatured);
  const sourceRealBrands = featuredBrands.length > 0 ? featuredBrands : realBrands;

  const brandsToShow: RealBrandItem[] =
    sourceRealBrands.length > 0
      ? sourceRealBrands.slice(0, 18)
      : partnerBrands.brands.map((b, idx) => ({
          id: `cfg-${idx}`,
          name: b.name,
          slug: b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          logoUrl: b.logoUrl,
        }));

  if (brandsToShow.length === 0) return null;

  return (
    <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-14">
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#9b111e]">
              <Award className="w-3.5 h-3.5" />
              Fabricantes & Marcas Homologadas
            </span>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">
              {partnerBrands.title}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            {realBrands.length > 0 && (
              <span className="text-xs font-bold text-slate-500">
                {realBrands.length} marcas cadastradas
              </span>
            )}
            <Link
              href="/marcas"
              className="text-xs sm:text-sm font-extrabold text-[#9b111e] hover:text-[#9b111e] inline-flex items-center gap-1"
            >
              Ver todas as marcas
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {brandsToShow.map((brand) => (
            <Link
              key={brand.id}
              href={`/cotacoes/nova?marca=${encodeURIComponent(brand.name)}`}
              className="group p-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 hover:bg-white hover:border-[#9b111e] hover:shadow-md transition-all flex flex-col items-center justify-between text-center gap-2"
            >
              <BrandLogo name={brand.name} logoUrl={brand.logoUrl} size="md" />
              <div className="w-full space-y-0.5">
                <span className="block text-xs font-extrabold text-slate-800 group-hover:text-[#9b111e] truncate">
                  {brand.name}
                </span>
                {brand.isAuthorizedDistributor && (
                  <span className="inline-flex items-center justify-center gap-1 text-[10px] font-semibold text-emerald-600">
                    <ShieldCheck className="w-3 h-3" /> Autorizado
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
