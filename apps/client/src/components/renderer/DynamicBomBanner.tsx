'use client';

import Link from 'next/link';
import { Award, CheckCircle2 } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { Button } from '@/components/ui/Button';

export function DynamicBomBanner() {
  const { config } = useSiteConfig();
  const { bomCtaBanner } = config;

  if (!bomCtaBanner.isVisible) return null;

  return (
    <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-12">
      <div
        style={{
          background: `linear-gradient(135deg, ${bomCtaBanner.gradientFrom}, ${bomCtaBanner.gradientTo})`,
        }}
        className="rounded-3xl text-white p-8 sm:p-12 shadow-xl border border-amber-500/20 flex flex-col lg:flex-row items-center justify-between gap-8"
      >
        <div className="space-y-4 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <Award className="w-4 h-4" /> {bomCtaBanner.eyebrowText}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold">{bomCtaBanner.title}</h2>
          <p className="text-sm text-zinc-300 leading-relaxed">{bomCtaBanner.subtitle}</p>
          <div className="flex flex-wrap gap-4 text-xs text-zinc-300 pt-1">
            {bomCtaBanner.checklistItems.map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400" /> {item}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 w-full sm:w-auto">
          <Link href={bomCtaBanner.primaryButton.href}>
            <Button
              style={{
                backgroundColor: bomCtaBanner.primaryButton.bgColor,
                color: bomCtaBanner.primaryButton.textColor,
              }}
              className="w-full font-extrabold px-7 py-4 rounded-xl text-sm hover:opacity-90"
            >
              {bomCtaBanner.primaryButton.label}
            </Button>
          </Link>
          {bomCtaBanner.secondaryButton.isVisible && (
            <Link href={bomCtaBanner.secondaryButton.href}>
              <Button
                variant="outline"
                className="w-full border-white/25 bg-white/5 hover:bg-white/10 text-white px-7 py-3.5 rounded-xl text-xs"
              >
                {bomCtaBanner.secondaryButton.label}
              </Button>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
