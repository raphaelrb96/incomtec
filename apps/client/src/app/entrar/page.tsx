'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Mail, ArrowRight, ShieldCheck, FileText, Truck } from 'lucide-react';
import { signInWithEmail } from '@/lib/auth/authService';
import { Button } from '@/components/ui/Button';

const loginSchema = z.object({
  email: z.string().email('Informe um e-mail válido'),
  password: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function EntrarPage() {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    setError(null);
    try {
      await signInWithEmail(data.email, data.password);
    } catch {
      setError('E-mail ou senha inválidos. Verifique seus dados e tente novamente.');
    }
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] flex">
      {/* Painel Esquerdo - Benefícios (Tema Claro Rubi & Branco) */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-rose-50 via-white to-zinc-100 border-r border-zinc-200 text-zinc-900 p-12 flex-col justify-between">
        <div className="pointer-events-none absolute -right-24 -top-24 w-80 h-80 rounded-full bg-[#9b111e]/10 blur-[100px]" />
        <div className="pointer-events-none absolute -left-20 -bottom-20 w-72 h-72 rounded-full bg-rose-200/50 blur-[90px]" />

        <div className="relative">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <img
              src="/incomtec-logo.svg"
              alt="INCOMTEC"
              className="w-10 h-10 rounded-xl shadow-md shadow-rose-900/15 object-cover"
            />
            <div>
              <span className="text-xl font-black tracking-tight text-[#9b111e] block leading-none">
                INCOMTEC
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                Soluções Corporativas
              </span>
            </div>
          </Link>
          <h1 className="mt-12 text-3xl font-black tracking-tight leading-tight text-zinc-900">
            Portal do Comprador &amp; Cotações
          </h1>
          <p className="mt-4 text-zinc-600 text-base max-w-md leading-relaxed">
            Gerencie suas cotações, aprove orçamentos, acompanhe pedidos com NF-e e pague com segurança no Pix, Cartão ou Carteira Digital.
          </p>
        </div>

        <div className="relative space-y-5">
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[#9b111e]">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-zinc-900">Cotações &amp; Orçamentos</h3>
              <p className="text-xs text-zinc-600 mt-0.5">
                Solicite preços por volume, envie listas de materiais e aprove propostas online.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[#9b111e]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-zinc-900">Carteira Digital &amp; Pagamento Seguro</h3>
              <p className="text-xs text-zinc-600 mt-0.5">
                Pague com segurança via Pix, Boleto Bancário, Cartão de Crédito ou saldo na carteira.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[#9b111e]">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-zinc-900">Rastreamento &amp; Documentos Fiscais</h3>
              <p className="text-xs text-zinc-600 mt-0.5">
                Acompanhe entregas em tempo real e baixe DANFE e XML diretamente no portal.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-zinc-500">
          © {new Date().getFullYear()} INCOMTEC. Todos os direitos reservados.
        </p>
      </div>

      {/* Painel Direito - Formulário */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-zinc-200 shadow-sm p-8">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-zinc-900">Entrar na sua conta</h2>
            <p className="text-sm text-zinc-500 mt-1">
              Acesse como Pessoa Física ou Pessoa Jurídica.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  placeholder="compras@empresa.com.br"
                  {...register('email')}
                  className="w-full pl-10 pr-4 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9b111e] focus:border-transparent"
                />
              </div>
              {errors.email && (
                <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-zinc-700">
                  Senha
                </label>
                <Link
                  href="/recuperar-senha"
                  className="text-xs font-medium text-[#9b111e] hover:text-[#9b111e]"
                >
                  Esqueci minha senha
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  placeholder="••••••••"
                  {...register('password')}
                  className="w-full pl-10 pr-4 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9b111e] focus:border-transparent"
                />
              </div>
              {errors.password && (
                <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 flex items-center justify-center gap-2 bg-[#9b111e] hover:bg-[#7d0d18] text-white font-extrabold"
            >
              {isSubmitting ? 'Entrando...' : 'Entrar'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-zinc-200 text-center">
            <p className="text-sm text-zinc-600">
              Ainda não tem cadastro?{' '}
              <Link href="/cadastro" className="font-bold text-[#9b111e] hover:text-[#9b111e]">
                Criar conta
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
