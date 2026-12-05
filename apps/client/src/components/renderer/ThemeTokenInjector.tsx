'use client';

import React from 'react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';

export function ThemeTokenInjector({ children }: { children: React.ReactNode }) {
  const { config } = useSiteConfig();
  const { theme } = config;

  const style = {
    '--brand-gold': theme.goldPrimary,
    '--brand-gold-hover': theme.goldHover,
    '--brand-gold-from': theme.goldGradientFrom,
    '--brand-gold-to': theme.goldGradientTo,
    '--surface-dark': theme.surfaceDark,
    '--surface-light': theme.surfaceLight,
    '--text-primary': theme.textPrimary,
    '--text-muted': theme.textMuted,
  } as React.CSSProperties;

  return (
    <div style={style} className="min-h-screen flex flex-col">
      {children}
    </div>
  );
}
