'use client';

import Link from 'next/link';
import { PhoneCall, FileText, ShieldCheck } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';

export function DynamicTopbar() {
  const { config } = useSiteConfig();
  const { topbar } = config;

  if (!topbar.isVisible) return null;

  return (
    <div
      style={{ backgroundColor: topbar.bgColor }}
      className="text-zinc-400 text-[11px] border-b border-white/[0.06]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <span
            style={{ color: topbar.accentColor }}
            className="inline-flex items-center gap-2 font-semibold tracking-wide truncate"
          >
            <span
              style={{
                backgroundColor: topbar.accentColor,
                boxShadow: `0 0 8px ${topbar.accentColor}`,
              }}
              className="w-1.5 h-1.5 rounded-full shrink-0"
            />
            <span className="truncate">
              {topbar.announcementText === 'Mais de 120.000 componentes industriais a pronta entrega' ||
              topbar.announcementText === 'Soluções completas em tecnologia, automação e suprimentos para sua empresa'
                ? '+100 mil produtos em tecnologia, automação e suprimentos'
                : topbar.announcementText}
            </span>
          </span>

          <span className="hidden lg:inline-block h-3 w-px bg-white/10" />

          <span className="hidden lg:inline-flex items-center gap-1.5 text-zinc-400 hover:text-zinc-200 transition-colors shrink-0">
            <PhoneCall className="w-3 h-3 text-amber-400/80" />
            {topbar.phoneText}
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-4 shrink-0">
          <span className="hidden xl:inline-flex items-center gap-1 text-emerald-400/90 font-medium">
            <ShieldCheck className="w-3 h-3" />
            Pagamento Seguro
          </span>

          {topbar.rightLinks.map((link, idx) => (
            <div key={`${link.href}-${idx}`} className="flex items-center gap-4">
              <span className="h-3 w-px bg-white/10" />
              <Link
                href={link.href}
                style={idx === 0 ? { color: topbar.accentColor } : undefined}
                className={
                  idx === 0
                    ? 'hover:opacity-80 font-bold inline-flex items-center gap-1.5 transition-opacity'
                    : 'hover:text-zinc-100 transition-colors font-medium'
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
