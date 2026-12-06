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
        style={{ backgroundColor: newsletter.bgColor || '#09090b' }}
        className="relative overflow-hidden rounded-3xl border border-amber-500/25 p-6 sm:p-10 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6 text-white"
      >
        <div
          className="absolute -right-16 -top-16 w-64 h-64 rounded-full blur-[100px] opacity-15 pointer-events-none"
          style={{ backgroundColor: newsletter.accentColor || theme.goldPrimary }}
        />

        <div className="relative flex items-start gap-4 max-w-xl">
          <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-400 shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            {newsletter.eyebrowText && (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest text-amber-400">
                <Sparkles className="w-3 h-3" />
                {newsletter.eyebrowText}
              </span>
            )}
            <h3 className="text-lg sm:text-xl font-black text-white">{newsletter.title}</h3>
            <p className="text-xs sm:text-sm text-zinc-400">{newsletter.subtitle}</p>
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
              className="flex-1 lg:w-72 px-4 py-3 text-xs sm:text-sm bg-white/[0.06] border border-white/15 focus:border-amber-500 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              style={{
                backgroundColor: newsletter.accentColor || theme.goldPrimary,
                color: '#09090b',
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
