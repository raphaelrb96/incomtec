'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { SiteConfig } from '@/types/cms/siteConfig';
import {
  DEFAULT_SITE_CONFIG,
  subscribeSiteConfig,
} from '@/lib/firestore/siteConfigService';

interface SiteConfigContextValue {
  config: SiteConfig;
  isPreviewDraft: boolean;
}

const SiteConfigContext = createContext<SiteConfigContextValue>({
  config: DEFAULT_SITE_CONFIG,
  isPreviewDraft: false,
});

export function SiteConfigProvider({ children }: { children: React.ReactNode }) {
  const searchParams = useSearchParams();
  const isPreviewDraft = searchParams?.get('preview') === 'draft';
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);

  useEffect(() => {
    const unsubscribe = subscribeSiteConfig(isPreviewDraft, setConfig);
    return () => unsubscribe();
  }, [isPreviewDraft]);

  return (
    <SiteConfigContext.Provider value={{ config, isPreviewDraft }}>
      {children}
    </SiteConfigContext.Provider>
  );
}

export function useSiteConfig() {
  return useContext(SiteConfigContext);
}
