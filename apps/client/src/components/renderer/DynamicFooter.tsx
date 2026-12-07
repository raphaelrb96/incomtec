'use client';

import Link from 'next/link';
import { ShieldCheck, Layers } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';

export function DynamicFooter() {
  const { config } = useSiteConfig();
  const { footer } = config;

  if (!footer.isVisible) return null;

  const brandDescription =
    /híbrido|pf & pj|ferramentas\./i.test(footer.brandDescription)
      ? 'Soluções corporativas em tecnologia, automação e suprimentos para empresas de todos os portes, com agilidade, garantia e suporte especializado.'
      : footer.brandDescription;

  return (
    <footer className="bg-white text-zinc-600 border-t border-zinc-200 py-10 px-4 sm:px-6 mt-auto">
      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
        <div className="space-y-2">
          <p className="text-base font-black text-[#9b111e]">{footer.brandTitle}</p>
          <p className="leading-relaxed text-zinc-600">{brandDescription}</p>
        </div>

        {footer.columns.map((col) => (
          <div key={col.title} className="space-y-2">
            <p className="font-bold text-zinc-900 uppercase tracking-wider">{col.title}</p>
            <ul className="space-y-1.5">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="hover:text-[#9b111e] transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="space-y-2">
          <p className="font-bold text-zinc-900 uppercase tracking-wider">Segurança & Pagamentos</p>
          <p className="flex items-center gap-1.5 text-emerald-700 font-semibold">
            <ShieldCheck className="w-4 h-4" /> {footer.securityBadgeText}
          </p>
          <p className="flex items-center gap-1.5 text-zinc-600">
            <Layers className="w-4 h-4 text-[#9b111e]" /> {footer.paymentMethodsText}
          </p>
        </div>
      </div>
    </footer>
  );
}
