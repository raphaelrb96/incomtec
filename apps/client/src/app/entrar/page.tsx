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
    <div className="min-h-screen bg-slate-50 flex">
      {/* Painel Esquerdo - Benefícios */}
      <div className="hidden lg:flex lg:w-1/2 bg-slate-900 text-white p-12 flex-col justify-between">
        <div>
          <Link href="/" className="text-2xl font-bold tracking-tight text-white">
            INCOMTEC <span className="text-blue-400 text-sm font-medium">B2B & PF</span>
          </Link>
          <h1 className="mt-12 text-3xl font-bold leading-tight">
            Portal do Comprador Industrial
          </h1>
          <p className="mt-4 text-slate-300 text-base max-w-md">
            Gerencie suas cotações, aprove orçamentos, acompanhe pedidos com NF-e e utilize sua carteira ou limite faturado PJ.
          </p>
        </div>

        <div className="space-y-6">
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-lg bg-blue-600/20 text-blue-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">Cotações (RFQ) & Orçamentos</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Solicite preços por volume, envie listas BOM e aprove propostas online.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-lg bg-blue-600/20 text-blue-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">Carteira Digital & Pagamento Seguro</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Pague com segurança via Pix, Boleto Bancário, Cartão de Crédito ou saldo na carteira.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-lg bg-blue-600/20 text-blue-400">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">Rastreamento & Documentos Fiscais</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Acompanhe entregas em tempo real e baixe DANFE e XML diretamente no portal.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} INCOMTEC. Todos os direitos reservados.
        </p>
      </div>

      {/* Painel Direito - Formulário */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Entrar na sua conta</h2>
            <p className="text-sm text-slate-500 mt-1">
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
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  placeholder="compras@empresa.com.br"
                  {...register('email')}
                  className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                />
              </div>
              {errors.email && (
                <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Senha
                </label>
                <Link
                  href="/recuperar-senha"
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Esqueci minha senha
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  placeholder="••••••••"
                  {...register('password')}
                  className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                />
              </div>
              {errors.password && (
                <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 flex items-center justify-center gap-2"
            >
              {isSubmitting ? 'Entrando...' : 'Entrar'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-200 text-center">
            <p className="text-sm text-slate-600">
              Ainda não tem cadastro?{' '}
              <Link href="/cadastro" className="font-semibold text-blue-600 hover:text-blue-700">
                Criar conta PF ou PJ
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
