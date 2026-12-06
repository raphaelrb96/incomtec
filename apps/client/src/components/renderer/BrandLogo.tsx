'use client';

import React, { useState } from 'react';

interface BrandLogoProps {
  name: string;
  logoUrl?: string;
  size?: 'sm' | 'md';
}

export function BrandLogo({ name, logoUrl, size = 'md' }: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const heightClass = size === 'sm' ? 'h-11 px-2.5 py-1.5' : 'h-14 px-3 py-2';
  const imgHeightClass = size === 'sm' ? 'max-h-7' : 'max-h-9';

  if (logoUrl && !imgFailed) {
    return (
      <div
        className={`w-full ${heightClass} rounded-lg bg-white border border-slate-200/80 flex items-center justify-center overflow-hidden shadow-inner`}
      >
        <img
          src={logoUrl}
          alt={`Logo ${name}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${imgHeightClass} max-w-full object-contain`}
        />
      </div>
    );
  }

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      className={`w-full ${heightClass} rounded-lg bg-gradient-to-br from-zinc-800 to-zinc-900 border border-white/10 flex items-center justify-center`}
    >
      <span className="text-sm font-black tracking-wider text-amber-400 font-mono">
        {initials || name.slice(0, 2).toUpperCase()}
      </span>
    </div>
  );
}
