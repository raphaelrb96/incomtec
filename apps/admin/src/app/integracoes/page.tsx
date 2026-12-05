'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { doc, getDoc } from 'firebase/firestore';
import {
  Cpu,
  CreditCard,
  Sparkles,
  Megaphone,
  Database,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  ArrowRight,
  Gauge,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { db } from '@/lib/firebase';
import { cn } from '@/lib/utils';
import {
  INTEGRATION_CATEGORIES,
  INTEGRATION_PROVIDERS,
  type IntegrationCategoryId,
} from '@/lib/integrations/catalog';

const CATEGORY_ICONS: Record<
  IntegrationCategoryId,
  React.ComponentType<{ className?: string }>
> = {
  catalog: Cpu,
  payments: CreditCard,
  ai: Sparkles,
  marketing: Megaphone,
  erp: Database,
};

export default function IntegracoesPage() {
  const [activeCategory, setActiveCategory] = useState<IntegrationCategoryId>('catalog');
  const [savedConfig, setSavedConfig] = useState<Record<string, Record<string, unknown>>>({});

  useEffect(() => {
    let active = true;
    getDoc(doc(db, 'settings', 'integrations'))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        setSavedConfig(snap.data() as Record<string, Record<string, unknown>>);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const visibleProviders = useMemo(
    () => INTEGRATION_PROVIDERS.filter((p) => p.category === activeCategory),
    [activeCategory]
  );

  const isProviderConfigured = (category: IntegrationCategoryId, id: string): boolean => {
    const catObj = savedConfig[category] as Record<string, Record<string, unknown>> | undefined;
    const prov = catObj?.[id];
    if (!prov) return false;
    return Object.entries(prov).some(
      ([k, v]) => k !== 'enabled' && typeof v === 'string' && v.trim().length > 0
    );
  };

  return (
    <AdminShell
      title="Integrações & APIs"
      subtitle="Selecione um módulo à esquerda e abra a página de detalhes da API para configurar e acompanhar limites"
    >
      <div className="max-w-[1680px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Submenu Lateral Fixo */}
        <aside className="lg:col-span-3 bg-zinc-950 border border-zinc-800/90 rounded-2xl p-3 lg:sticky lg:top-6 space-y-1">
          <p className="px-3 pt-1 pb-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            Módulos de Integração
          </p>
          {INTEGRATION_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id];
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  'w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition cursor-pointer',
                  isActive
                    ? 'bg-amber-500 text-zinc-950 font-bold shadow-sm'
                    : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn(
                      'w-4 h-4 shrink-0',
                      isActive ? 'text-zinc-950' : 'text-amber-400'
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-xs truncate">{cat.label}</p>
                    <p
                      className={cn(
                        'text-[10px] truncate font-normal',
                        isActive ? 'text-zinc-800' : 'text-zinc-500'
                      )}
                    >
                      {cat.description}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className={cn(
                    'w-3.5 h-3.5 shrink-0',
                    isActive ? 'text-zinc-950' : 'text-zinc-600'
                  )}
                />
              </button>
            );
          })}
        </aside>

        {/* Grid Limpo das APIs Disponíveis na Categoria */}
        <div className="lg:col-span-9 grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleProviders.map((provider) => {
            const configured = isProviderConfigured(provider.category, provider.id);
            const Icon = CATEGORY_ICONS[provider.category];

            return (
              <div
                key={provider.id}
                className="bg-zinc-950 border border-zinc-800/90 hover:border-amber-500/40 rounded-2xl p-5 flex flex-col justify-between gap-4 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-white truncate">
                          {provider.name}
                        </h3>
                        <p className="text-[11px] text-zinc-400 line-clamp-2 mt-0.5">
                          {provider.shortDescription}
                        </p>
                      </div>
                    </div>

                    {configured ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3 h-3" /> Configurada
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 inline-flex items-center gap-1 shrink-0">
                        <AlertCircle className="w-3 h-3" /> Pendente
                      </span>
                    )}
                  </div>

                  {provider.quota && (
                    <div className="flex items-center gap-2 text-[11px] text-zinc-400 bg-zinc-900/70 border border-zinc-800/80 rounded-xl px-3 py-2">
                      <Gauge className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>
                        Cota padrão:{' '}
                        <strong className="text-zinc-200 font-mono">
                          {provider.quota.defaultLimit.toLocaleString('pt-BR')}{' '}
                          {provider.quota.unitLabel}
                        </strong>
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between">
                  <span className="text-[11px] text-zinc-500 truncate max-w-[60%]">
                    {provider.pricingSummary}
                  </span>
                  <Link
                    href={`/integracoes/${provider.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold transition shrink-0"
                  >
                    <span>Detalhes</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AdminShell>
  );
}
