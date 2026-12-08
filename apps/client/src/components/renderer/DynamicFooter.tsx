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
    <footer className="bg-white text-zinc-600 border-t border-zinc-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 text-xs">
        <div className="lg:col-span-4 space-y-3.5">
          <div className="flex items-center gap-2.5">
            <img
              src="/incomtec-logo.svg"
              alt={footer.brandTitle}
              className="w-8 h-8 rounded-lg object-cover shadow-sm"
            />
            <div>
              <p className="text-base font-black text-[#9b111e] tracking-tight leading-none">
                {footer.brandTitle}
              </p>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
                Soluções Corporativas
              </span>
            </div>
          </div>
          <p className="leading-relaxed text-zinc-600 max-w-sm">{brandDescription}</p>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-50 border border-rose-200/70 text-[10px] font-bold text-[#9b111e]">
            Atendimento B2B &amp; Corporativo em Todo o Brasil
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 gap-8">
          {footer.columns.map((col) => (
            <div key={col.title} className="space-y-3">
              <p className="font-extrabold text-zinc-900 uppercase tracking-wider text-[11px]">
                {col.title}
              </p>
              <ul className="space-y-2">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-zinc-600 hover:text-[#9b111e] transition-colors inline-block"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="lg:col-span-3 space-y-3">
          <p className="font-extrabold text-zinc-900 uppercase tracking-wider text-[11px]">
            Segurança &amp; Pagamentos
          </p>
          <div className="rounded-2xl bg-[#fafaf9] border border-zinc-200 p-3.5 space-y-2.5">
            <p className="flex items-center gap-2 text-emerald-700 font-bold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{footer.securityBadgeText}</span>
            </p>
            <p className="flex items-start gap-2 text-zinc-600 leading-relaxed">
              <Layers className="w-4 h-4 text-[#9b111e] shrink-0 mt-0.5" />
              <span>{footer.paymentMethodsText}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-zinc-200 bg-[#fafaf9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-zinc-500">
          <p>
            &copy; {new Date().getFullYear()} {footer.brandTitle}. Todos os direitos reservados.
          </p>
          <p className="font-medium text-zinc-500">
            NF-e Garantida &middot; Compra Direta &amp; Cotação Sob Demanda
          </p>
        </div>
      </div>
    </footer>
  );
}
