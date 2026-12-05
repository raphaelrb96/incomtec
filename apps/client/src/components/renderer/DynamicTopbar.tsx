'use client';

import Link from 'next/link';
import { PhoneCall, FileText } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';

export function DynamicTopbar() {
  const { config } = useSiteConfig();
  const { topbar } = config;

  if (!topbar.isVisible) return null;

  return (
    <div
      style={{ backgroundColor: topbar.bgColor }}
      className="text-zinc-400 text-xs py-1.5 px-4 sm:px-8 flex justify-between items-center border-b border-zinc-800/80"
    >
      <div className="flex items-center space-x-6">
        <span
          style={{ color: topbar.accentColor }}
          className="flex items-center gap-1.5 font-semibold"
        >
          <span
            style={{ backgroundColor: topbar.accentColor }}
            className="w-2 h-2 rounded-full animate-pulse"
          />
          {topbar.announcementText}
        </span>
        <span className="hidden md:inline text-zinc-600">|</span>
        <span className="hidden md:flex items-center gap-1">
          <PhoneCall className="w-3.5 h-3.5 text-zinc-400" />
          {topbar.phoneText}
        </span>
      </div>
      <div className="hidden sm:flex items-center space-x-4">
        {topbar.rightLinks.map((link, idx) => (
          <div key={link.href} className="flex items-center space-x-4">
            {idx > 0 && <span className="text-zinc-600">|</span>}
            <Link
              href={link.href}
              style={idx === 0 ? { color: topbar.accentColor } : undefined}
              className={
                idx === 0
                  ? 'hover:opacity-80 font-bold flex items-center gap-1'
                  : 'hover:text-zinc-200'
              }
            >
              {idx === 0 && <FileText className="w-3.5 h-3.5" />}
              {link.label}
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
