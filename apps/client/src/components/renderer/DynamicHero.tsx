'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  Flame,
  FolderTree,
  Layers,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import {
  getRealProducts,
  getRealTaxonomy,
  type RealDepartmentItem,
} from '@/lib/firestore/catalogService';
import {
  getClientGlobalLedger,
  type ClientGlobalLedger,
} from '@/lib/firestore/ledgerClient';
import type { HeroOfferSlide } from '@/types/cms/siteConfig';

const SLIDE_DURATION_MS = 4800;

export function DynamicHero() {
  const { config } = useSiteConfig();
  const { hero, theme } = config;

  const [offerSlides, setOfferSlides] = useState<HeroOfferSlide[]>([]);
  const [departments, setDepartments] = useState<RealDepartmentItem[]>([]);
  const [totalCategories, setTotalCategories] = useState<number>(0);
  const [globalLedger, setGlobalLedger] = useState<ClientGlobalLedger | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    getRealProducts(6).then((realProducts) => {
      const withPrice = realProducts.filter((p) => p.basePrice > 0);
      if (withPrice.length > 0) {
        setOfferSlides(
          withPrice.map((p) => ({
            id: p.id,
            isVisible: true,
            badgeText: p.promotionalPrice ? 'OFERTA ESPECIAL' : 'DESTAQUE EM ESTOQUE',
            brand: p.manufacturerName,
            mpn: p.partNumber,
            title: p.name,
            subtitle: p.categoryName
              ? `Categoria: ${p.categoryName} · Pronta entrega`
              : `SKU: ${p.sku} · Disponível para compra imediata ou cotação`,
            imageUrl: p.imageUrl || '',
            originalPrice: p.basePrice,
            offerPrice: p.promotionalPrice ?? p.basePrice * 0.97,
            ctaLabel: 'Aproveitar Oferta',
            ctaHref: '/carrinho',
          }))
        );
      }
    });

    getClientGlobalLedger().then(setGlobalLedger);

    getRealTaxonomy().then(({ departments: depts, categories: cats }) => {
      const sortedForHero = [...depts].sort((a, b) => {
        const aCover = a.coverImageUrl ? 1 : 0;
        const bCover = b.coverImageUrl ? 1 : 0;
        if (bCover !== aCover) return bCover - aCover;
        return b.categoryCount - a.categoryCount;
      });
      setDepartments(sortedForHero);
      setTotalCategories(cats.length);
    });
  }, []);

  const panelMode = hero.rightPanelMode || 'auto_offers_or_departments';
  const showOffers =
    offerSlides.length > 0 &&
    (panelMode === 'auto_offers_or_departments' || panelMode === 'offers_only');
  const showDeptShowcase =
    !showOffers &&
    departments.length > 0 &&
    (panelMode === 'auto_offers_or_departments' || panelMode === 'departments_carousel');

  const slideCount = showOffers
    ? offerSlides.length
    : showDeptShowcase
      ? Math.min(departments.length, 6)
      : 0;

  useEffect(() => {
    setActiveIndex(0);
  }, [showOffers, showDeptShowcase]);

  useEffect(() => {
    if (slideCount <= 1 || !isPlaying) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, SLIDE_DURATION_MS);
    return () => clearInterval(timer);
  }, [slideCount, isPlaying, activeIndex]);

  if (!hero.isVisible) return null;

  const paddingClass =
    hero.paddingY === 'compact'
      ? 'py-6 sm:py-8 lg:py-10'
      : hero.paddingY === 'spacious'
        ? 'py-10 sm:py-14 lg:py-20'
        : 'py-7 sm:py-10 lg:py-14';

  const titleSizeClass =
    hero.titleSize === '3xl'
      ? 'text-2xl sm:text-3xl lg:text-4xl'
      : hero.titleSize === '4xl'
        ? 'text-2xl sm:text-4xl lg:text-5xl'
        : 'text-2xl sm:text-4xl lg:text-[3.25rem]';

  const showRightPanel =
    hero.layoutVariant === 'split_bento' && panelMode !== 'hidden';

  const heroDepartments = departments.slice(0, 6);
  const activeDept = heroDepartments[activeIndex] ?? heroDepartments[0];
  const activeOffer = offerSlides[activeIndex] ?? offerSlides[0];

  const ledgerCatalog = globalLedger?.catalog;
  const displayDepartmentsCount =
    ledgerCatalog?.departmentsTotal ?? departments.length;
  const displayCategoriesCount =
    ledgerCatalog
      ? Number(ledgerCatalog.categoriesTotal ?? 0) +
        Number(ledgerCatalog.subcategoriesTotal ?? 0)
      : totalCategories;
  const displayBrandsCount = Number(
    ledgerCatalog?.brandsActive ?? ledgerCatalog?.brandsTotal ?? 0
  );
  const displayProductsCount = Number(ledgerCatalog?.productsTotal ?? 0);

  const defaultColor = hero.metrics[0]?.valueColor || '#18181b';
  const metricsToDisplay = [
    {
      value: displayDepartmentsCount.toLocaleString('pt-BR'),
      label: 'Departamentos',
      valueColor: hero.metrics[0]?.valueColor || defaultColor,
    },
    {
      value: displayCategoriesCount.toLocaleString('pt-BR'),
      label: 'Categorias',
      valueColor: hero.metrics[1]?.valueColor || defaultColor,
    },
    {
      value: displayBrandsCount.toLocaleString('pt-BR'),
      label: 'Marcas',
      valueColor: hero.metrics[2]?.valueColor || defaultColor,
    },
    {
      value: displayProductsCount.toLocaleString('pt-BR'),
      label: 'Produtos',
      valueColor: hero.metrics[2]?.valueColor || defaultColor,
    },
  ];

  return (
    <section
      style={{ color: theme.textPrimary || '#18181b' }}
      className="relative overflow-hidden border-b border-rose-200/70 bg-gradient-to-br from-rose-50/90 via-white/95 to-zinc-100/90 backdrop-blur-2xl py-6 sm:py-8 lg:py-10 lg:max-h-[680px] flex items-center"
    >
      {/* Imagem de Fundo opcional (Admin) */}
      {hero.backgroundType === 'image_with_overlay' && hero.backgroundImageUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url(${hero.backgroundImageUrl})`,
            opacity: (100 - hero.overlayOpacity) / 100,
          }}
        />
      )}

      {/* Background Hero: Neblina Vermelha Pulsante + Movimento Nublado + Circuito Animado */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute -left-16 -bottom-20 w-56 h-56 sm:w-80 sm:h-80 rounded-full bg-rose-200/50 blur-[75px] sm:blur-[100px] animate-mist-float-a"
        />
        <div className="absolute left-1/3 -top-24 w-60 h-60 sm:w-96 sm:h-96 rounded-full bg-zinc-200/60 blur-[80px] sm:blur-[110px] animate-mist-float-b" />
        <div
          className="absolute -right-16 -top-16 w-56 h-56 sm:w-80 sm:h-80 rounded-full bg-[#9b111e]/18 blur-[75px] sm:blur-[105px] animate-mist-float-b"
          style={{ animationDelay: '-3s' }}
        />
        <div
          className="absolute right-1/4 -bottom-16 w-48 h-48 sm:w-72 sm:h-72 rounded-full bg-[#9b111e]/12 blur-[70px] sm:blur-[95px] animate-mist-float-a"
          style={{ animationDelay: '-4.5s' }}
        />

        {/* Linhas de Circuito e Nós Pulsantes Animados */}
        <svg
          className="absolute inset-0 w-full h-full opacity-40"
          viewBox="0 0 1440 820"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
        >
          <g stroke="#9b111e" strokeOpacity="0.1" strokeWidth="1" strokeLinecap="round">
            <path d="M-20 140 H220 L275 195 H540" />
            <path d="M-20 670 H210 L265 615 H510" />
            <path d="M1460 155 H1180 L1120 215 H890" />
            <path d="M1460 660 H1210 L1155 605 H920" />
            <path d="M360 -10 V110 L420 170 H640" />
            <path d="M1080 830 V700 L1020 640 H780" />
          </g>

          <g stroke="#9b111e" strokeWidth="1.6" strokeLinecap="round">
            <path d="M-20 140 H220 L275 195 H540" className="animate-circuit-flow" strokeOpacity="0.35" />
            <path
              d="M-20 670 H210 L265 615 H510"
              className="animate-circuit-flow"
              style={{ animationDelay: '-2s', animationDuration: '5.5s' }}
              strokeOpacity="0.28"
            />
            <path
              d="M1460 155 H1180 L1120 215 H890"
              className="animate-circuit-flow"
              style={{ animationDelay: '-1s', animationDuration: '5s' }}
              strokeOpacity="0.35"
            />
            <path
              d="M1460 660 H1210 L1155 605 H920"
              className="animate-circuit-flow"
              style={{ animationDelay: '-3s', animationDuration: '6s' }}
              strokeOpacity="0.28"
            />
            <path
              d="M360 -10 V110 L420 170 H640"
              className="animate-circuit-flow"
              style={{ animationDelay: '-1.5s', animationDuration: '4.8s' }}
              strokeOpacity="0.25"
            />
            <path
              d="M1080 830 V700 L1020 640 H780"
              className="animate-circuit-flow"
              style={{ animationDelay: '-2.6s', animationDuration: '5.2s' }}
              strokeOpacity="0.25"
            />
          </g>

          <g fill="#9b111e">
            <circle cx="275" cy="195" r="3" className="animate-pulse" fillOpacity="0.45" />
            <circle cx="540" cy="195" r="2.5" className="animate-pulse" fillOpacity="0.35" />
            <circle cx="1120" cy="215" r="3" className="animate-pulse" fillOpacity="0.45" />
            <circle cx="890" cy="215" r="2.5" className="animate-pulse" fillOpacity="0.35" />
            <circle cx="265" cy="615" r="3" className="animate-pulse" fillOpacity="0.4" />
            <circle cx="1155" cy="605" r="3" className="animate-pulse" fillOpacity="0.4" />
          </g>
        </svg>

        <div
          className="absolute inset-x-0 top-0 h-px opacity-25"
          style={{
            background: `linear-gradient(90deg, transparent, ${theme.goldPrimary}, transparent)`,
          }}
        />
      </div>

      <div
        className={`relative max-w-7xl mx-auto px-4 sm:px-6 ${paddingClass} w-full ${!showRightPanel || hero.layoutVariant === 'centered'
          ? 'text-center max-w-4xl'
          : 'grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center'
          }`}
      >
        {/* Coluna Esquerda: Headline, Subhead, CTAs e Métricas */}
        <div
          className={
            !showRightPanel || hero.layoutVariant === 'centered'
              ? 'space-y-4 sm:space-y-5 mx-auto'
              : 'lg:col-span-6 space-y-4 sm:space-y-5'
          }
        >
          <h1 className={`${titleSizeClass} font-black tracking-tight leading-[1.06]`}>
            {hero.titlePrefix === 'Tecnologia industrial com'
              ? 'Tudo o que sua empresa precisa em'
              : hero.titlePrefix}{' '}
            <span
              className="text-transparent bg-clip-text"
              style={{
                backgroundImage: `linear-gradient(120deg, ${theme.goldGradientFrom} 0%, ${theme.goldGradientTo} 100%)`,
              }}
            >
              {hero.titleHighlight === 'compra imediata'
                ? 'tecnologia e suprimentos'
                : hero.titleHighlight}
            </span>{' '}
            {hero.titleSuffix === 'ou cotação em volume.'
              ? 'com agilidade, garantia e suporte.'
              : hero.titleSuffix}
          </h1>

          <p className="text-xs sm:text-sm lg:text-base text-zinc-700/90 leading-relaxed max-w-xl">
            {hero.subtitle.startsWith('CLPs, sensores, redes industriais')
              ? 'Soluções Corporativas para Modernizar e automatizar sua Empresa. Compre em poucos cliques ou envie sua cotação para receber uma proposta comercial rápida.'
              : hero.subtitle}
          </p>

          {/* CTAs */}
          <div
            className={`flex flex-row flex-wrap items-center gap-2.5 sm:gap-3.5 pt-1 ${!showRightPanel || hero.layoutVariant === 'centered' ? 'justify-center' : ''
              }`}
          >
            {hero.primaryCta.isVisible && (
              <Link
                href={
                  hero.primaryCta.href === '#vitrine' || hero.primaryCta.href === '#departamentos-catalogo'
                    ? '/cotacoes/nova'
                    : hero.primaryCta.href
                }
                style={{
                  backgroundColor: '#9b111e',
                  color: '#ffffff',
                }}
                className="font-extrabold px-5 sm:px-7 py-3 rounded-xl shadow-sm inline-flex items-center justify-center gap-2 text-xs sm:text-sm hover:bg-[#7d0d18] transition-all"
              >
                {hero.primaryCta.label === 'Explorar Produtos'
                  ? 'Fazer Cotação'
                  : hero.primaryCta.label}
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}

            {hero.secondaryCta.isVisible && (
              <a
                href={
                  hero.secondaryCta.href?.startsWith('http')
                    ? hero.secondaryCta.href
                    : 'https://wa.me/5511999999999?text=Ol%C3%A1%2C%20gostaria%20de%20fazer%20uma%20cota%C3%A7%C3%A3o%20com%20a%20INCOMTEC'
                }
                target="_blank"
                rel="noopener noreferrer"
                className="border border-[#16a34a] bg-white/85 hover:bg-emerald-50 text-[#15803d] font-bold px-5 sm:px-7 py-3 rounded-xl inline-flex items-center justify-center gap-2 text-xs sm:text-sm transition-colors"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  className="w-4 h-4 text-[#16a34a] shrink-0"
                >
                  <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.188.109-1.922-.125-.453-.141-1.031-.344-1.766-.656-3.094-1.328-5.109-4.453-5.266-4.656-.156-.203-1.266-1.688-1.266-3.219s.797-2.281 1.078-2.594c.281-.313.609-.391.813-.391.203 0 .406.016.578.016.188 0 .438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.344.016.547-.109.203-.156.328-.313.516-.156.188-.328.422-.469.563-.156.156-.313.328-.141.641.172.313.781 1.297 1.672 2.094 1.156 1.031 2.125 1.344 2.438 1.5.313.156.484.125.672-.078.188-.203.766-.891.969-1.203.203-.313.406-.266.688-.156.281.109 1.797.844 2.109 1s.516.234.594.359c.078.125.078.734-.172 1.438z" />
                </svg>
                {hero.secondaryCta.label === 'Cotar Lista / BOM'
                  ? 'Abrir no WhatsApp'
                  : hero.secondaryCta.label}
              </a>
            )}
          </div>

          {/* Métricas Compactas */}
          {metricsToDisplay.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 max-w-xl">
              {metricsToDisplay.map((metric, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-white border border-zinc-200 px-3 py-2 shadow-sm"
                >
                  <p
                    style={{ color: metric.valueColor }}
                    className="text-base sm:text-xl font-black tracking-tight"
                  >
                    {metric.value}
                  </p>
                  <p className="text-[10px] text-zinc-600 font-medium truncate">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Coluna Direita: Carrossel Cinematográfico com Timer Animado + Transição Lateral Escalonada */}
        {showRightPanel && (
          <div className="lg:col-span-6 relative">
            {showOffers && activeOffer ? (
              <div className="relative rounded-3xl border border-[#9b111e]/35 shadow-[0_14px_38px_rgba(155,17,30,0.18)] bg-gradient-to-br from-white via-white to-rose-50/70 overflow-hidden">
                {/* Controles Superiores */}
                <div className="px-4 sm:px-5 pt-4 flex items-center justify-between gap-2">
                  <span
                    key={`offer-hook-${activeOffer.id}-${activeIndex}`}
                    className="animate-hero-slide-in inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#9b111e]/15 text-[#9b111e] border border-[#9b111e]/30"
                  >
                    <Flame className="w-3.5 h-3.5 text-[#9b111e]" />
                    {activeOffer.badgeText}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {offerSlides.length > 1 && (
                      <>
                        <button
                          type="button"
                          aria-label={isPlaying ? 'Pausar carrossel' : 'Iniciar carrossel'}
                          onClick={() => setIsPlaying((p) => !p)}
                          className="p-1.5 rounded-lg bg-zinc-100 border border-zinc-200 text-[#9b111e] hover:bg-rose-50 transition cursor-pointer"
                        >
                          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          aria-label="Oferta anterior"
                          onClick={() =>
                            setActiveIndex((prev) => (prev - 1 + offerSlides.length) % offerSlides.length)
                          }
                          className="p-1.5 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 hover:border-[#9b111e] hover:text-[#9b111e] transition cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Próxima oferta"
                          onClick={() => setActiveIndex((prev) => (prev + 1) % offerSlides.length)}
                          className="p-1.5 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 hover:border-[#9b111e] hover:text-[#9b111e] transition cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Conteúdo com Transição Lateral + Imagem */}
                <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-6 h-44 sm:h-56 rounded-2xl bg-white p-3 flex items-center justify-center overflow-hidden shadow-inner">
                    {activeOffer.imageUrl ? (
                      <img
                        key={`offer-img-${activeOffer.id}-${activeIndex}`}
                        src={activeOffer.imageUrl}
                        alt={activeOffer.title}
                        className="animate-hero-image max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <Layers className="w-12 h-12 text-[#9b111e]" />
                    )}
                  </div>

                  <div className="sm:col-span-6 space-y-2.5 overflow-hidden">
                    <div
                      key={`offer-meta-${activeOffer.id}-${activeIndex}`}
                      style={{ animationDelay: '60ms' }}
                      className="animate-hero-slide-in flex items-center gap-2 text-[10px] font-mono font-bold"
                    >
                      <span className="px-2 py-0.5 rounded bg-[#9b111e]/15 text-[#9b111e]">
                        {activeOffer.brand}
                      </span>
                      <span className="text-zinc-600 truncate">MPN: {activeOffer.mpn}</span>
                    </div>

                    <h3
                      key={`offer-title-${activeOffer.id}-${activeIndex}`}
                      style={{ animationDelay: '120ms' }}
                      className="animate-hero-slide-in text-sm sm:text-base font-extrabold text-zinc-900 leading-snug line-clamp-2"
                    >
                      {activeOffer.title}
                    </h3>

                    <div
                      key={`offer-cta-${activeOffer.id}-${activeIndex}`}
                      style={{ animationDelay: '190ms' }}
                      className="animate-hero-slide-in pt-1 flex items-end justify-between gap-2 flex-wrap"
                    >
                      <div>
                        <span className="block text-[11px] text-zinc-500 line-through">
                          R$ {activeOffer.originalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-[#9b111e]">
                          R$ {activeOffer.offerPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>

                      <Link
                        href={activeOffer.ctaHref}
                        style={{ backgroundColor: '#9b111e', color: '#ffffff' }}
                        className="px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#7d0d18] transition shadow-sm"
                      >
                        {activeOffer.ctaLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Dots + Timer Animado */}
                {offerSlides.length > 1 && (
                  <div className="px-5 pb-3 space-y-2.5">
                    <div className="flex items-center justify-center gap-1.5">
                      {offerSlides.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          aria-label={`Oferta ${idx + 1}`}
                          onClick={() => setActiveIndex(idx)}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${idx === activeIndex ? 'w-7 bg-[#9b111e]' : 'w-2 bg-zinc-300 hover:bg-zinc-400'
                            }`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {slideCount > 1 && (
                  <div className="h-1 w-full bg-zinc-200 overflow-hidden">
                    <div
                      key={`timer-offer-${activeIndex}-${isPlaying}`}
                      style={{
                        backgroundColor: theme.goldPrimary,
                        animationPlayState: isPlaying ? 'running' : 'paused',
                      }}
                      className="h-full w-full animate-hero-progress"
                    />
                  </div>
                )}
              </div>
            ) : showDeptShowcase && activeDept ? (
              /* Carrossel de Departamentos Reais com Background Imersivo + Rodapé Frosted Blur */
              <div className="relative rounded-3xl overflow-hidden border border-[#9b111e]/35 shadow-[0_14px_38px_rgba(155,17,30,0.18)] bg-rose-50 min-h-[300px] sm:min-h-[340px] flex flex-col justify-between group">
                {/* Background Imersivo em todo o Card */}
                {activeDept.coverImageUrl ? (
                  <img
                    key={`dept-img-${activeDept.id}-${activeIndex}`}
                    src={activeDept.coverImageUrl}
                    alt={activeDept.name}
                    className="animate-hero-image absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-rose-100 via-rose-50 to-white flex items-center justify-center">
                    <FolderTree className="w-16 h-16 text-[#9b111e]/25" />
                  </div>
                )}

                {/* Controles Superiores sobre o Background Imersivo */}
                <div className="relative p-4 sm:p-5 flex items-center justify-between gap-2">
                  <span
                    key={`dept-hook-${activeDept.id}-${activeIndex}`}
                    className="animate-hero-slide-in inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md border border-rose-200 text-[10px] sm:text-[11px] font-bold text-[#9b111e] shadow-sm"
                  >
                    <FolderTree className="w-3.5 h-3.5" />
                    Departamento em Destaque
                  </span>

                  <div className="flex items-center gap-1.5">
                    {heroDepartments.length > 1 && (
                      <>
                        <button
                          type="button"
                          aria-label={isPlaying ? 'Pausar carrossel' : 'Iniciar carrossel'}
                          onClick={() => setIsPlaying((p) => !p)}
                          className="p-1.5 rounded-lg bg-white/90 backdrop-blur-md border border-zinc-200 text-[#9b111e] hover:bg-rose-50 transition cursor-pointer shadow-sm"
                        >
                          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          aria-label="Departamento anterior"
                          onClick={() =>
                            setActiveIndex(
                              (prev) => (prev - 1 + heroDepartments.length) % heroDepartments.length
                            )
                          }
                          className="p-1.5 rounded-lg bg-white/90 backdrop-blur-md border border-zinc-200 text-zinc-700 hover:border-[#9b111e] hover:text-[#9b111e] transition cursor-pointer shadow-sm"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Próximo departamento"
                          onClick={() =>
                            setActiveIndex((prev) => (prev + 1) % heroDepartments.length)
                          }
                          className="p-1.5 rounded-lg bg-white/90 backdrop-blur-md border border-zinc-200 text-zinc-700 hover:border-[#9b111e] hover:text-[#9b111e] transition cursor-pointer shadow-sm"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Container Inferior em Vidro Ultra-Transparente */}
                <Link
                  key={`dept-cta-${activeDept.id}-${activeIndex}`}
                  href={`/categorias?departamento=${encodeURIComponent(activeDept.slug)}`}
                  style={{ animationDelay: '210ms' }}
                  className="relative mt-auto m-2.5 sm:m-3.5 rounded-2xl overflow-hidden bg-gradient-to-br from-black/15 via-black/10 to-black/5 backdrop-blur-xs backdrop-saturate-150 border border-white/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_8px_24px_rgba(0,0,0,0.12)]">
                  <div className="px-4 sm:px-5 pt-3.5 sm:pt-4 space-y-3 overflow-hidden">
                    <div>

                      <div className='flex justify-between'>

                        <div
                          key={`dept-meta-${activeDept.id}-${activeIndex}`}
                          style={{ animationDelay: '70ms' }}
                          className="animate-hero-slide-in inline-flex items-center gap-2 px-2 py-0.5 rounded-md bg-white/85 text-[10px] sm:text-[11px] font-mono text-[#9b111e] font-extrabold shadow-sm"
                        >
                          {activeDept.code && <span>{activeDept.code}</span>}
                          {activeDept.code && <span>•</span>}
                          <span>{activeDept.categoryCount} categorias técnicas</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {heroDepartments.map((d, idx) => (
                            <button
                              key={d.id}
                              type="button"
                              aria-label={`Ver ${d.name}`}
                              onClick={() => setActiveIndex(idx)}
                              className={`h-1.5 rounded-full transition-all cursor-pointer ${idx === activeIndex
                                ? 'w-7 bg-[#9b111e]'
                                : 'w-2 bg-zinc-400/70 hover:bg-zinc-700'
                                }`}
                            />
                          ))}
                        </div>
                      </div>
                      <h3
                        key={`dept-title-${activeDept.id}-${activeIndex}`}
                        style={{ animationDelay: '140ms' }}
                        className="animate-hero-slide-in text-lg sm:text-xl font-black text-white mt-1.5 leading-tight drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]"
                      >
                        {activeDept.name}
                      </h3>
                    </div>

                    <div className="hidden items-center justify-between gap-3 pt-0.5">
                      <Link
                        key={`dept-cta-${activeDept.id}-${activeIndex}`}
                        href={`/categorias?departamento=${encodeURIComponent(activeDept.slug)}`}
                        style={{ animationDelay: '210ms' }}
                        className="animate-hero-slide-in px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition"
                      >
                        Explorar Departamento
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>


                    </div>
                  </div>

                  {/* Timer Animado */}
                  {slideCount > 1 && (
                    <div className="h-1 w-full bg-zinc-200 overflow-hidden">
                      <div
                        key={`timer-dept-${activeIndex}-${isPlaying}`}
                        style={{
                          backgroundColor: '#9b111e',
                          animationPlayState: isPlaying ? 'running' : 'paused',
                        }}
                        className="h-full w-full animate-hero-progress"
                      />
                    </div>
                  )}
                </Link>
              </div>
            ) : (
              <div className="relative bg-white/90 border border-[#9b111e]/25 rounded-3xl p-8 text-center space-y-3">
                <Sparkles className="w-8 h-8 text-[#9b111e] mx-auto" />
                <p className="text-sm font-bold text-zinc-800">Sincronizando catálogo real...</p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
