'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Eye, EyeOff, Star } from 'lucide-react';
import type { GuidesSectionConfig } from '@/types/site-builder';

interface GuidesEditorProps {
  value: GuidesSectionConfig;
  onChange: (next: GuidesSectionConfig) => void;
}

export function GuidesEditor({ value, onChange }: GuidesEditorProps) {
  const visibleCount = value.items.filter((i) => i.isVisible).length;
  const featuredCount = value.items.filter((i) => i.isVisible && i.isFeatured).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/70 border border-zinc-800">
        <div>
          <p className="text-xs font-semibold text-zinc-200">Exibir Seção na Home</p>
          <p className="text-[11px] text-zinc-500">Bloco &quot;Guias &amp; Dicas Técnicas&quot;</p>
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...value, isVisible: !value.isVisible })}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
            value.isVisible
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
              : 'bg-zinc-950 border-zinc-800 text-zinc-400'
          }`}
        >
          {value.isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>{value.isVisible ? 'Visível' : 'Oculto'}</span>
        </button>
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Eyebrow (Sobretítulo)
        </label>
        <input
          type="text"
          value={value.eyebrowText}
          onChange={(e) => onChange({ ...value, eyebrowText: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Título da Seção
        </label>
        <input
          type="text"
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1.5">
          Subtítulo
        </label>
        <textarea
          rows={2}
          value={value.subtitle}
          onChange={(e) => onChange({ ...value, subtitle: e.target.value })}
          className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Texto do CTA
          </label>
          <input
            type="text"
            value={value.ctaLabel}
            onChange={(e) => onChange({ ...value, ctaLabel: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Link do CTA
          </label>
          <input
            type="text"
            value={value.ctaHref}
            onChange={(e) => onChange({ ...value, ctaHref: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Atalho Dedicado para o Gerenciador de Guias & Artigos */}
      <div className="p-4 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-zinc-900/70 to-zinc-950 space-y-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 text-amber-400" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-white">
              Artigos &amp; Conteúdo Técnico ({value.items.length})
            </h4>
            <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
              A Home exibe até <strong>4 guias</strong> priorizando os marcados como{' '}
              <span className="text-amber-300 font-semibold">Destaque</span> e os mais recentes.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-between">
            <span className="text-zinc-400">Publicados</span>
            <span className="font-mono font-bold text-emerald-400">{visibleCount}</span>
          </div>
          <div className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-between">
            <span className="text-zinc-400 inline-flex items-center gap-1">
              <Star className="w-3 h-3 text-amber-400" />
              Destaques
            </span>
            <span className="font-mono font-bold text-amber-300">{featuredCount}</span>
          </div>
        </div>

        <Link
          href="/conteudo/guias"
          className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition"
        >
          <span>Gerenciar Guias &amp; Artigos</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
