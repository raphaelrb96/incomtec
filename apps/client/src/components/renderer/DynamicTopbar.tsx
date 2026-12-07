'use client';

import Link from 'next/link';
import { PhoneCall, FileText, ShieldCheck } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';

export function DynamicTopbar() {
  const { config } = useSiteConfig();
  const { topbar } = config;

  if (!topbar.isVisible) return null;

  return (
    <div className="bg-[#9b111e] text-white/95 text-[11px] border-b border-rose-900/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <span className="inline-flex items-center gap-2 font-semibold tracking-wide truncate text-white">
            <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
            <span className="truncate">
              {topbar.announcementText === 'Mais de 120.000 componentes industriais a pronta entrega' ||
              topbar.announcementText === 'Soluções completas em tecnologia, automação e suprimentos para sua empresa'
                ? '+100 mil produtos em tecnologia, automação e suprimentos'
                : topbar.announcementText}
            </span>
          </span>

          <span className="hidden lg:inline-block h-3 w-px bg-white/25" />

          <span className="hidden lg:inline-flex items-center gap-1.5 text-white/90 hover:text-white transition-colors shrink-0">
            <PhoneCall className="w-3 h-3 text-white" />
            {topbar.phoneText}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-4 shrink-0">
          <span className="hidden xl:inline-flex items-center gap-1 text-white/95 font-medium">
            <ShieldCheck className="w-3 h-3 text-white" />
            Pagamento Seguro
          </span>

          {topbar.rightLinks.map((link, idx) => (
            <div key={`${link.href}-${idx}`} className="flex items-center gap-4">
              <span className="h-3 w-px bg-white/25" />
              <Link
                href={link.href}
                className={
                  idx === 0
                    ? 'text-white hover:text-rose-100 font-bold inline-flex items-center gap-1.5 transition-colors'
                    : 'text-white/85 hover:text-white transition-colors font-medium'
                }
              >
                {idx === 0 && <FileText className="w-3 h-3" />}
                {link.label}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
