'use client';

import React, { useState } from 'react';
import { Mail, CheckCircle2 } from 'lucide-react';
import { useSiteConfig } from '@/contexts/SiteConfigContext';
import { Button } from '@/components/ui/Button';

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
    <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-12">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-xl bg-amber-50 text-amber-600 shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">{newsletter.title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{newsletter.subtitle}</p>
          </div>
        </div>

        {sent ? (
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-4 py-2.5 rounded-xl border border-emerald-200">
            <CheckCircle2 className="w-4 h-4" />
            E-mail cadastrado com sucesso!
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex w-full md:w-auto gap-2">
            <input
              type="email"
              required
              placeholder="seu@email.com.br"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1 md:w-64 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
            <Button
              type="submit"
              style={{ backgroundColor: theme.goldPrimary, color: '#09090b' }}
              className="font-bold text-xs px-5"
            >
              {newsletter.buttonLabel}
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}
