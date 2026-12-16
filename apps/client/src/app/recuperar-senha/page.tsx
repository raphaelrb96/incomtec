'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { resetPassword } from '@/lib/auth/authService';
import { Button } from '@/components/ui/Button';

const resetSchema = z.object({
  email: z.string().email('Informe um e-mail válido'),
});

type ResetFormData = z.infer<typeof resetSchema>;

export default function RecuperarSenhaPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormData>({
    resolver: zodResolver(resetSchema),
  });

  const onSubmit = async (data: ResetFormData) => {
    setError(null);
    try {
      await resetPassword(data.email);
      setSent(true);
    } catch {
      setError('Não foi possível enviar o e-mail de recuperação. Verifique o endereço.');
    }
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl border border-zinc-200 shadow-lg p-8">
        <div className="flex items-center justify-between gap-3 mb-6">
          <Link
            href="/entrar"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9b111e] hover:text-[#7d0d18]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para o login
          </Link>
          <img
            src="/incomtec-logo.svg"
            alt="INCOMTEC"
            className="w-8 h-8 rounded-lg shadow-sm object-cover"
          />
        </div>

        {sent ? (
          <div className="text-center py-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
            <h2 className="text-xl font-bold text-zinc-900">E-mail enviado!</h2>
            <p className="text-sm text-zinc-600 mt-2">
              Enviamos um link de redefinição de senha para o seu e-mail. Verifique também a caixa de spam.
            </p>
            <Link
              href="/entrar"
              className="mt-6 inline-block text-sm font-semibold text-[#9b111e] hover:text-[#9b111e]"
            >
              Ir para o login
            </Link>
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-bold text-zinc-900">Recuperar senha</h2>
            <p className="text-sm text-zinc-500 mt-1 mb-6">
              Informe o e-mail cadastrado para receber o link de redefinição.
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    placeholder="seu@email.com.br"
                    {...register('email')}
                    className="w-full pl-10 pr-4 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9b111e] focus:border-transparent"
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>
                )}
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 bg-[#9b111e] hover:bg-[#7d0d18] text-white font-extrabold"
              >
                {isSubmitting ? 'Enviando...' : 'Enviar link de recuperação'}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
