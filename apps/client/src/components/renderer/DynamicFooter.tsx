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
    <footer
      style={{ backgroundColor: footer.bgColor }}
      className="text-zinc-400 border-t border-zinc-800 py-10 px-4 sm:px-6 mt-auto"
    >
      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
        <div className="space-y-2">
          <p className="text-base font-black text-white">{footer.brandTitle}</p>
          <p className="leading-relaxed">{brandDescription}</p>
        </div>

        {footer.columns.map((col) => (
          <div key={col.title} className="space-y-2">
            <p className="font-bold text-white uppercase tracking-wider">{col.title}</p>
            <ul className="space-y-1.5">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="hover:text-amber-400 transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="space-y-2">
          <p className="font-bold text-white uppercase tracking-wider">Segurança & Pagamentos</p>
          <p className="flex items-center gap-1.5 text-emerald-400 font-semibold">
            <ShieldCheck className="w-4 h-4" /> {footer.securityBadgeText}
          </p>
          <p className="flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-amber-400" /> {footer.paymentMethodsText}
          </p>
        </div>
      </div>
    </footer>
  );
}
