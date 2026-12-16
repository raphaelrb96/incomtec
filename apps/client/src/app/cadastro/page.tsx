'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, User, ArrowRight, CheckCircle2 } from 'lucide-react';
import { signUpWithEmail } from '@/lib/auth/authService';
import { saveCustomerData } from '@/lib/firestore/consumerService';
import { Button } from '@/components/ui/Button';

const registerSchema = z
  .object({
    accountType: z.enum(['pf', 'pj']),
    displayName: z.string().min(3, 'Informe seu nome completo'),
    email: z.string().email('Informe um e-mail válido'),
    phone: z.string().min(10, 'Informe um telefone/WhatsApp válido'),
    password: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres'),
    cpf: z.string().optional(),
    cnpj: z.string().optional(),
    companyName: z.string().optional(),
    stateRegistration: z.string().optional(),
    lgpdAccepted: z.boolean().refine((val) => val === true, {
      message: 'Você precisa aceitar os termos e a política de privacidade (LGPD)',
    }),
  })
  .superRefine((data, ctx) => {
    if (data.accountType === 'pf' && (!data.cpf || data.cpf.replace(/\D/g, '').length !== 11)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cpf'],
        message: 'Informe um CPF válido com 11 dígitos',
      });
    }
    if (data.accountType === 'pj') {
      if (!data.cnpj || data.cnpj.replace(/\D/g, '').length !== 14) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['cnpj'],
          message: 'Informe um CNPJ válido com 14 dígitos',
        });
      }
      if (!data.companyName || data.companyName.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['companyName'],
          message: 'Informe a Razão Social da empresa',
        });
      }
    }
  });

type RegisterFormData = z.infer<typeof registerSchema>;

export default function CadastroPage() {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      accountType: 'pf',
      lgpdAccepted: false,
    },
  });

  const accountType = watch('accountType');

  const onSubmit = async (data: RegisterFormData) => {
    setError(null);
    try {
      const userProfile = await signUpWithEmail(
        data.email,
        data.password,
        data.accountType === 'pj' && data.companyName ? data.companyName : data.displayName,
        'customer_buyer'
      );
      await saveCustomerData(userProfile.uid, {
        uid: userProfile.uid,
        accountType: data.accountType,
        displayName: data.displayName,
        email: data.email,
        phone: data.phone,
        cpf: data.cpf,
        cnpj: data.cnpj,
        companyName: data.companyName,
        stateRegistration: data.stateRegistration,
        addresses: [],
      });
      setSuccess(true);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/email-already-in-use') {
        setError('Este e-mail já está cadastrado. Tente entrar na sua conta.');
      } else if (code === 'auth/weak-password') {
        setError('A senha é muito fraca. Use pelo menos 6 caracteres.');
      } else if (code === 'auth/invalid-email') {
        setError('O e-mail informado é inválido.');
      } else {
        setError('Não foi possível concluir o cadastro. Tente novamente em instantes.');
      }
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-[#fafaf9] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-zinc-200 shadow-sm p-8 text-center">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
          <h2 className="text-2xl font-bold text-zinc-900">Conta criada com sucesso!</h2>
          <p className="text-sm text-zinc-600 mt-2">
            Seu cadastro foi realizado. Agora você já pode solicitar cotações, favoritar produtos e finalizar compras.
          </p>
          <Link
            href="/perfil"
            className="mt-6 inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-[#9b111e] text-white text-sm font-extrabold hover:bg-[#7d0d18] transition"
          >
            Acessar meu perfil
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fafaf9] flex items-center justify-center p-6 sm:p-10">
      <div className="w-full max-w-xl bg-white rounded-3xl border border-zinc-200 shadow-lg p-8">
        <div className="mb-6">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="text-xs font-bold text-[#9b111e] hover:text-[#7d0d18]">
              ← Voltar para a loja
            </Link>
            <img
              src="/incomtec-logo.svg"
              alt="INCOMTEC"
              className="w-8 h-8 rounded-lg shadow-sm object-cover"
            />
          </div>
          <h1 className="text-2xl font-black text-zinc-900 mt-4">Criar conta INCOMTEC</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Escolha o perfil de compra para liberar cotações, pedidos e carteira digital.
          </p>
        </div>

        {/* Seletor PF / PJ */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <button
            type="button"
            onClick={() => setValue('accountType', 'pf')}
            className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-sm font-semibold transition-all ${
              accountType === 'pf'
                ? 'border-[#9b111e] bg-rose-50 text-[#9b111e] ring-1 ring-[#9b111e]'
                : 'border-zinc-200 text-zinc-600 hover:bg-[#fafaf9]'
            }`}
          >
            <User className="w-4 h-4" />
            Pessoa Física (PF)
          </button>
          <button
            type="button"
            onClick={() => setValue('accountType', 'pj')}
            className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-sm font-semibold transition-all ${
              accountType === 'pj'
                ? 'border-[#9b111e] bg-rose-50 text-[#9b111e] ring-1 ring-[#9b111e]'
                : 'border-zinc-200 text-zinc-600 hover:bg-[#fafaf9]'
            }`}
          >
            <Building2 className="w-4 h-4" />
            Pessoa Jurídica (PJ)
          </button>
        </div>

        {error && (
          <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                {accountType === 'pj' ? 'Nome do Responsável' : 'Nome Completo'}
              </label>
              <input
                type="text"
                placeholder="Ex: João Silva"
                {...register('displayName')}
                className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9b111e]"
              />
              {errors.displayName && (
                <p className="text-xs text-red-600 mt-1">{errors.displayName.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Telefone / WhatsApp
              </label>
              <input
                type="tel"
                placeholder="(11) 99999-9999"
                {...register('phone')}
                className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9b111e]"
              />
              {errors.phone && (
                <p className="text-xs text-red-600 mt-1">{errors.phone.message}</p>
              )}
            </div>
          </div>

          {accountType === 'pf' ? (
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">CPF</label>
              <input
                type="text"
                placeholder="000.000.000-00"
                {...register('cpf')}
                className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9b111e]"
              />
              {errors.cpf && (
                <p className="text-xs text-red-600 mt-1">{errors.cpf.message}</p>
              )}
            </div>
          ) : (
            <div className="space-y-4 p-4 rounded-xl bg-[#fafaf9] border border-zinc-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">CNPJ</label>
                  <input
                    type="text"
                    placeholder="00.000.000/0001-00"
                    {...register('cnpj')}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9b111e]"
                  />
                  {errors.cnpj && (
                    <p className="text-xs text-red-600 mt-1">{errors.cnpj.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Inscrição Estadual (ou Isento)
                  </label>
                  <input
                    type="text"
                    placeholder="Isento ou número IE"
                    {...register('stateRegistration')}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9b111e]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Razão Social
                </label>
                <input
                  type="text"
                  placeholder="Indústria Exemplo Ltda"
                  {...register('companyName')}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9b111e]"
                />
                {errors.companyName && (
                  <p className="text-xs text-red-600 mt-1">{errors.companyName.message}</p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">E-mail</label>
              <input
                type="email"
                placeholder="compras@empresa.com.br"
                {...register('email')}
                className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9b111e]"
              />
              {errors.email && (
                <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Senha</label>
              <input
                type="password"
                placeholder="Mínimo 6 caracteres"
                {...register('password')}
                className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9b111e]"
              />
              {errors.password && (
                <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>
              )}
            </div>
          </div>

          <div className="pt-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                {...register('lgpdAccepted')}
                className="mt-0.5 rounded border-zinc-300 text-[#9b111e] focus:ring-[#9b111e]"
              />
              <span className="text-xs text-zinc-600">
                Concordo com os Termos de Uso e Política de Privacidade (LGPD) para tratamento dos meus dados cadastrais e fiscais.
              </span>
            </label>
            {errors.lgpdAccepted && (
              <p className="text-xs text-red-600 mt-1">{errors.lgpdAccepted.message}</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 flex items-center justify-center gap-2 mt-2 bg-[#9b111e] hover:bg-[#7d0d18] text-white font-extrabold"
          >
            {isSubmitting ? 'Criando conta...' : 'Criar conta'}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <div className="mt-6 pt-6 border-t border-zinc-200 text-center">
          <p className="text-sm text-zinc-600">
            Já possui cadastro?{' '}
            <Link href="/entrar" className="font-bold text-[#9b111e] hover:text-[#9b111e]">
              Entrar
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
