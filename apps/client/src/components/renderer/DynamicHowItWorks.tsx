'use client';

import { Search, FileText, ShieldCheck, Truck } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { DEFAULT_SITE_CONFIG } from '@/lib/firestore/siteConfigService';

const STEP_ICONS = {
  search: Search,
  file: FileText,
  shield: ShieldCheck,
  truck: Truck,
};

export function DynamicHowItWorks() {
  const { config } = useSiteConfig();
  const howItWorks = config.howItWorks ?? DEFAULT_SITE_CONFIG.howItWorks;

  if (!howItWorks || !howItWorks.isVisible) return null;

  return (
    <section
      style={{ backgroundColor: howItWorks.bgColor }}
      className="border-y border-slate-200/80 py-14"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="max-w-2xl space-y-1.5">
          <span
            style={{ color: howItWorks.accentColor }}
            className="text-[11px] font-extrabold uppercase tracking-widest block"
          >
            {howItWorks.eyebrowText}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {howItWorks.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">{howItWorks.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {howItWorks.steps.map((step) => {
            const Icon = STEP_ICONS[step.icon] ?? Search;
            return (
              <div
                key={step.id}
                className="relative bg-slate-50/80 rounded-2xl border border-slate-200/90 p-5 hover:border-amber-400 hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between">
                  <div
                    style={{ backgroundColor: `${howItWorks.accentColor}1a`, color: howItWorks.accentColor }}
                    className="w-10 h-10 rounded-xl flex items-center justify-center border border-amber-500/20"
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-2xl font-black font-mono text-slate-200 select-none">
                    {step.stepNumber}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-sm font-extrabold text-slate-900">{step.title}</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">{step.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
