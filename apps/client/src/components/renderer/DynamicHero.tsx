'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  Flame,
  Sparkles,
} from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { DEFAULT_SITE_CONFIG } from '@/lib/firestore/siteConfigService';

export function DynamicHero() {
  const { config } = useSiteConfig();
  const { hero, theme } = config;

  const slides = (hero.offerSlides ?? DEFAULT_SITE_CONFIG.hero.offerSlides ?? []).filter(
    (s) => s.isVisible
  );
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length, isPaused]);

  if (!hero.isVisible) return null;

  const paddingClass =
    hero.paddingY === 'compact'
      ? 'py-8 lg:py-10'
      : hero.paddingY === 'spacious'
        ? 'py-14 lg:py-22'
        : 'py-10 lg:py-16';

  const titleSizeClass =
    hero.titleSize === '3xl'
      ? 'text-2xl sm:text-3xl'
      : hero.titleSize === '4xl'
        ? 'text-3xl sm:text-4xl'
        : 'text-3xl sm:text-5xl';

  const currentSlide = slides[activeSlide] ?? slides[0];
  const compactBentoCards = hero.bentoCards.filter((c) => c.isVisible && c.size === 'square').slice(0, 2);

  return (
    <section
      style={{ backgroundColor: theme.surfaceDark }}
      className="relative overflow-hidden text-white"
    >
      {hero.backgroundType === 'image_with_overlay' && hero.backgroundImageUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url(${hero.backgroundImageUrl})`,
            opacity: (100 - hero.overlayOpacity) / 100,
          }}
        />
      )}

      {hero.backgroundType === 'radial_gold_dark' && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at top right, rgba(245, 158, 11, 0.24), transparent 55%), radial-gradient(circle at bottom left, rgba(217, 119, 6, 0.14), transparent 45%)`,
          }}
        />
      )}

      <div
        className={`relative max-w-7xl mx-auto px-4 sm:px-6 ${paddingClass} ${
          hero.layoutVariant === 'centered'
            ? 'text-center max-w-4xl'
            : 'grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center'
        }`}
      >
        {/* Coluna Esquerda: Headline, Subhead, CTAs e Métricas */}
        <div
          className={
            hero.layoutVariant === 'centered'
              ? 'space-y-6 mx-auto'
              : 'lg:col-span-6 space-y-5 sm:space-y-6'
          }
        >
          {hero.badge.isVisible && (
            <div
              style={{
                backgroundColor: hero.badge.bgColor,
                color: hero.badge.textColor,
                borderColor: hero.badge.borderColor,
              }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border backdrop-blur-sm text-[11px] sm:text-xs font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{hero.badge.text}</span>
            </div>
          )}

          {/* Headline */}
          <h1 className={`${titleSizeClass} font-extrabold tracking-tight leading-[1.1]`}>
            {hero.titlePrefix}{' '}
            <span
              className="text-transparent bg-clip-text"
              style={{
                backgroundImage: `linear-gradient(to right, ${theme.goldGradientFrom}, ${theme.goldGradientTo})`,
              }}
            >
              {hero.titleHighlight}
            </span>{' '}
            {hero.titleSuffix}
          </h1>

          {/* Subhead */}
          <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-xl">
            {hero.subtitle}
          </p>

          {/* CTAs */}
          <div
            className={`flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1 ${
              hero.layoutVariant === 'centered' ? 'justify-center' : ''
            }`}
          >
            {hero.primaryCta.isVisible && (
              <Link
                href={hero.primaryCta.href}
                style={{
                  backgroundColor: hero.primaryCta.bgColor,
                  color: hero.primaryCta.textColor,
                }}
                className="font-extrabold px-6 py-3.5 rounded-xl shadow-lg shadow-amber-500/20 inline-flex items-center justify-center gap-2 text-sm hover:opacity-90 transition-opacity"
              >
                {hero.primaryCta.label}
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}

            {hero.secondaryCta.isVisible && (
              <Link
                href={hero.secondaryCta.href}
                style={{
                  borderColor: hero.secondaryCta.borderColor,
                  color: hero.secondaryCta.textColor,
                }}
                className="border bg-white/5 hover:bg-white/10 font-semibold px-6 py-3.5 rounded-xl inline-flex items-center justify-center gap-2 text-sm transition-colors"
              >
                <FileText className="w-4 h-4 text-amber-400" />
                {hero.secondaryCta.label}
              </Link>
            )}
          </div>

          {/* Métricas */}
          {hero.metrics.length > 0 && (
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10 max-w-lg">
              {hero.metrics.map((metric, idx) => (
                <div key={idx}>
                  <p
                    style={{ color: metric.valueColor }}
                    className="text-lg sm:text-2xl font-extrabold"
                  >
                    {metric.value}
                  </p>
                  <p className="text-[11px] text-zinc-400">{metric.label}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Coluna Direita: Slide Dinâmico de Ofertas + Cards Bento */}
        {hero.layoutVariant === 'split_bento' && (
          <div className="lg:col-span-6 space-y-3.5">
            {currentSlide && (
              <div
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
                className="relative bg-white text-slate-900 rounded-2xl p-4 sm:p-5 shadow-2xl border border-amber-400/40 overflow-hidden"
              >
                {/* Faixa Superior do Slide */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                    <Flame className="w-3.5 h-3.5 text-amber-600" />
                    {currentSlide.badgeText}
                  </span>

                  {slides.length > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Oferta anterior"
                        onClick={() =>
                          setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)
                        }
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Próxima oferta"
                        onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Conteúdo do Slide */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-5 h-36 sm:h-40 rounded-xl bg-white border border-slate-100 p-2 flex items-center justify-center">
                    <img
                      src={currentSlide.imageUrl}
                      alt={currentSlide.title}
                      className="max-h-full max-w-full object-contain transition-all duration-300"
                    />
                  </div>

                  <div className="sm:col-span-7 space-y-2">
                    <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-slate-500">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        {currentSlide.brand}
                      </span>
                      <span>MPN: {currentSlide.mpn}</span>
                    </div>

                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug line-clamp-2">
                      {currentSlide.title}
                    </h3>

                    <p className="text-xs text-slate-500 line-clamp-2">
                      {currentSlide.subtitle}
                    </p>

                    <div className="pt-1 flex items-end justify-between gap-3 flex-wrap">
                      <div>
                        <span className="block text-[11px] text-slate-400 line-through">
                          R$ {currentSlide.originalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                        <span className="text-xl font-black text-slate-900">
                          R$ {currentSlide.offerPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>

                      <Link
                        href={currentSlide.ctaHref}
                        style={{
                          backgroundColor: theme.goldPrimary,
                          color: '#09090b',
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm hover:opacity-90 transition-opacity"
                      >
                        {currentSlide.ctaLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Indicadores / Dots */}
                {slides.length > 1 && (
                  <div className="flex items-center justify-center gap-1.5 mt-4">
                    {slides.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-label={`Ir para oferta ${idx + 1}`}
                        onClick={() => setActiveSlide(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === activeSlide
                            ? 'w-6 bg-amber-500'
                            : 'w-2 bg-slate-200 hover:bg-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Bento Cards Inferiores */}
            {compactBentoCards.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {compactBentoCards.map((card) => (
                  <Link
                    key={card.id}
                    href={card.linkUrl}
                    style={{ backgroundColor: card.cardBgColor }}
                    className="rounded-2xl p-3.5 shadow-xl border border-zinc-200/80 flex items-center gap-3 group hover:border-amber-400 transition-colors"
                  >
                    <div className="w-16 h-16 shrink-0 flex items-center justify-center">
                      <img
                        src={card.imageUrl}
                        alt={card.title}
                        className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="min-w-0">
                      <p
                        style={{ color: card.tagTextColor }}
                        className="text-[10px] font-bold uppercase truncate"
                      >
                        {card.tagText}
                      </p>
                      <p className="text-xs font-bold text-slate-900 truncate">{card.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{card.subtitle}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
