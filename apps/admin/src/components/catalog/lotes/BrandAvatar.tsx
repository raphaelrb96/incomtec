'use client';

import React, { useEffect, useState } from 'react';
import { Tag } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BrandAvatarProps {
  src?: string;
  name: string;
  sizeClass?: string;
  iconClass?: string;
}

export function BrandAvatar({
  src,
  name,
  sizeClass = 'h-4 w-4',
  iconClass = 'h-2.5 w-2.5 text-[#9b111e]',
}: BrandAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const cleanSrc = typeof src === 'string' ? src.trim() : '';

  if (!cleanSrc || failed) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded bg-zinc-900/80 border border-zinc-800',
          sizeClass
        )}
      >
        <Tag className={iconClass} />
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded bg-white p-0.5 border border-zinc-200 dark:border-zinc-700',
        sizeClass
      )}
    >
      <img
        src={cleanSrc}
        alt={name}
        onError={() => setFailed(true)}
        className="h-full w-full object-contain"
      />
    </span>
  );
}
