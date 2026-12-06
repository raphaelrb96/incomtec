'use client';

import React from 'react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import type { SectionKey } from '@/types/cms/siteConfig';
import { ThemeTokenInjector } from './ThemeTokenInjector';
import { DynamicHeader } from './DynamicHeader';
import { DynamicHero } from './DynamicHero';
import { DynamicTrustBar } from './DynamicTrustBar';
import { DynamicCategoriesGrid } from './DynamicCategoriesGrid';
import { DynamicHowItWorks } from './DynamicHowItWorks';
import { DynamicProductShowcase } from './DynamicProductShowcase';
import { DynamicBomBanner } from './DynamicBomBanner';
import { DynamicGuidesSection } from './DynamicGuidesSection';
import { DynamicBrandsStrip } from './DynamicBrandsStrip';
import { DynamicNewsletter } from './DynamicNewsletter';
import { DynamicFooter } from './DynamicFooter';

const SECTION_MAP: Record<SectionKey, React.ComponentType> = {
  hero: DynamicHero,
  trustBar: DynamicTrustBar,
  visualCategories: DynamicCategoriesGrid,
  howItWorks: DynamicHowItWorks,
  featuredProducts: DynamicProductShowcase,
  bomCtaBanner: DynamicBomBanner,
  guidesSection: DynamicGuidesSection,
  partnerBrands: DynamicBrandsStrip,
  newsletter: DynamicNewsletter,
};

export function PageRenderer() {
  const { config } = useSiteConfig();

  return (
    <ThemeTokenInjector>
      <div
        style={{ backgroundColor: config.theme.surfaceLight }}
        className="min-h-screen flex flex-col text-slate-900"
      >
        <DynamicHeader />
        <main className="flex-1 flex flex-col">
          {config.sectionsOrder
            .filter((section) => section.isVisible)
            .map((section) => {
              const SectionComponent = SECTION_MAP[section.key];
              if (!SectionComponent) return null;
              return <SectionComponent key={section.key} />;
            })}
        </main>
        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
