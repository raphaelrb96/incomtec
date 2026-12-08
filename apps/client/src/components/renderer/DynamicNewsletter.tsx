'use client';

import React, { useState } from 'react';
import { Mail, CheckCircle2, Sparkles } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';

export function DynamicNewsletter() {
  const { config } = useSiteConfig();
  const { newsletter, theme } = config;
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  if (!newsletter.isVisible) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setSent(true);
    setEmail('');
  };

  return (
    <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-14">
      <div
        className="relative overflow-hidden rounded-3xl border border-rose-200/80 bg-gradient-to-br from-rose-50/90 via-white/95 to-zinc-100/90 backdrop-blur-2xl p-6 sm:p-10 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-zinc-900"
      >
        {/* Camadas de efeito nublado suave */}
        <div className="pointer-events-none absolute -left-16 -bottom-20 w-44 h-44 sm:w-72 sm:h-72 rounded-full bg-rose-200/35 sm:bg-rose-200/50 blur-[60px] sm:blur-[90px]" />
        <div className="pointer-events-none absolute left-1/3 -top-24 w-48 h-48 sm:w-80 sm:h-80 rounded-full bg-zinc-200/50 sm:bg-zinc-200/70 blur-[70px] sm:blur-[100px]" />
        <div className="pointer-events-none absolute -right-16 -top-16 w-44 h-44 sm:w-72 sm:h-72 rounded-full bg-[#9b111e]/10 sm:bg-[#9b111e]/15 blur-[65px] sm:blur-[95px]" />
        <div className="pointer-events-none absolute right-1/4 -bottom-16 w-40 h-40 sm:w-64 sm:h-64 rounded-full bg-white/80 sm:bg-white/90 blur-[50px] sm:blur-[70px]" />

        <div className="relative flex items-start gap-4 max-w-xl">
          <div className="p-3 rounded-2xl bg-[#9b111e]/10 border border-[#9b111e]/25 text-[#9b111e] shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            {newsletter.eyebrowText && (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest text-[#9b111e]">
                <Sparkles className="w-3 h-3" />
                {newsletter.eyebrowText}
              </span>
            )}
            <h3 className="text-lg sm:text-xl font-black text-zinc-900">{newsletter.title}</h3>
            <p className="text-xs sm:text-sm text-zinc-600">{newsletter.subtitle}</p>
          </div>
        </div>

        {sent ? (
          <div className="relative inline-flex items-center gap-2 text-xs font-bold text-emerald-300 bg-emerald-500/15 px-5 py-3 rounded-xl border border-emerald-400/30">
            <CheckCircle2 className="w-4 h-4" />
            E-mail cadastrado com sucesso!
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="relative flex flex-col sm:flex-row w-full lg:w-auto gap-2.5">
            <input
              type="email"
              required
              placeholder={newsletter.placeholder || 'Digite seu melhor e-mail...'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1 lg:w-72 px-4 py-3 text-xs sm:text-sm bg-white border border-zinc-300 focus:border-[#9b111e] rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
            />
            <button
              type="submit"
              style={{
                backgroundColor: newsletter.accentColor || theme.goldPrimary,
                color: '#ffffff',
              }}
              className="px-6 py-3 rounded-xl font-extrabold text-xs sm:text-sm hover:brightness-110 transition cursor-pointer shrink-0"
            >
              {newsletter.buttonLabel}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
