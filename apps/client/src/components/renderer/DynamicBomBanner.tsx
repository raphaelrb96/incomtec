'use client';

import Link from 'next/link';
import { Award, CheckCircle2 } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { Button } from '@/components/ui/Button';

const FORBIDDEN_PATTERN = /mouser|digikey|equipnet|d\+30|d\+45|d\+60|crédito|limite pj|faturamento|faturada|volume industrial|cnpj/i;

export function DynamicBomBanner() {
  const { config } = useSiteConfig();
  const { bomCtaBanner } = config;

  if (!bomCtaBanner.isVisible) return null;

  const eyebrow = FORBIDDEN_PATTERN.test(bomCtaBanner.eyebrowText)
    ? 'Atendimento Corporativo & Engenharia'
    : bomCtaBanner.eyebrowText;

  const title = FORBIDDEN_PATTERN.test(bomCtaBanner.title)
    ? 'Precisa cotar uma lista de materiais (BOM) ou projeto para sua empresa?'
    : bomCtaBanner.title;

  const subtitle = FORBIDDEN_PATTERN.test(bomCtaBanner.subtitle)
    ? 'Envie sua planilha Excel/CSV ou adicione os códigos diretamente no portal. Nossa equipe atende empresas de todos os portes — grandes, médias, pequenas e micros — com proposta personalizada e pagamento seguro.'
    : bomCtaBanner.subtitle;

  const checklist = bomCtaBanner.checklistItems.some((item) => FORBIDDEN_PATTERN.test(item))
    ? [
        'Proposta formal em PDF com condições sob medida',
        'Aprovação online em 1 clique',
        'Atendimento dedicado para empresas de todos os portes',
      ]
    : bomCtaBanner.checklistItems;

  const secondaryLabel = FORBIDDEN_PATTERN.test(bomCtaBanner.secondaryButton.label)
    ? 'Acessar Carteira Digital'
    : bomCtaBanner.secondaryButton.label;

  return (
    <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-12">
      <div
        style={{
          background: `linear-gradient(135deg, ${bomCtaBanner.gradientFrom}, ${bomCtaBanner.gradientTo})`,
        }}
        className="rounded-3xl text-zinc-900 p-8 sm:p-12 shadow-lg border border-rose-200/70 flex flex-col lg:flex-row items-center justify-between gap-8"
      >
        <div className="space-y-4 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9b111e]">
            <Award className="w-4 h-4" /> {eyebrow}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold">{title}</h2>
          <p className="text-sm text-zinc-700 leading-relaxed">{subtitle}</p>
          <div className="flex flex-wrap gap-4 text-xs text-zinc-700 pt-1">
            {checklist.map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#9b111e]" /> {item}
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
                className="w-full border-rose-300 bg-white hover:bg-rose-50 text-[#9b111e] px-7 py-3.5 rounded-xl text-xs"
              >
                {secondaryLabel}
              </Button>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
