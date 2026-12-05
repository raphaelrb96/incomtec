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
      className="border-b"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
        {trustBar.items.map((item) => {
          const Icon = ICONS[item.icon] ?? ShieldCheck;
          return (
            <div key={item.id} className="flex items-center gap-3">
              <div
                style={{ backgroundColor: item.iconBgColor, color: item.iconColor }}
                className="p-2.5 rounded-xl shrink-0"
              >
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">{item.title}</p>
                <p className="text-[11px] text-slate-500">{item.subtitle}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
