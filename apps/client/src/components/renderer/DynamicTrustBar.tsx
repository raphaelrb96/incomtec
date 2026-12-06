'use client';

import { QrCode, FileSpreadsheet, Wallet, Truck, ShieldCheck } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';

const ICONS = {
  qrcode: QrCode,
  file: FileSpreadsheet,
  wallet: Wallet,
  truck: Truck,
  shield: ShieldCheck,
};

export function DynamicTrustBar() {
  const { config } = useSiteConfig();
  const { trustBar } = config;

  if (!trustBar.isVisible) return null;

  return (
    <section
      style={{ backgroundColor: trustBar.bgColor, borderColor: trustBar.borderColor }}
      className="border-b shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {trustBar.items.map((item) => {
          const Icon = ICONS[item.icon] ?? ShieldCheck;
          return (
            <div
              key={item.id}
              className="flex items-center gap-3.5 p-2.5 rounded-2xl hover:bg-slate-50 transition-colors"
            >
              <div
                style={{ backgroundColor: item.iconBgColor, color: item.iconColor }}
                className="p-2.5 rounded-xl shrink-0 ring-1 ring-black/[0.04]"
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900 truncate">{item.title}</p>
                <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
