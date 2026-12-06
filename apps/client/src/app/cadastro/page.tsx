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
    } catch {
      setError('Não foi possível concluir o cadastro. Verifique se o e-mail já está em uso.');
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
          <h2 className="text-2xl font-bold text-slate-900">Conta criada com sucesso!</h2>
          <p className="text-sm text-slate-600 mt-2">
            Seu cadastro foi realizado. Agora você já pode solicitar cotações, favoritar produtos e finalizar compras.
          </p>
          <Link
            href="/perfil"
            className="mt-6 inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            Acessar meu perfil
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 sm:p-10">
      <div className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <div className="mb-6">
          <Link href="/" className="text-sm font-bold text-amber-600 hover:text-amber-700">
            ← Voltar para a loja
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 mt-3">Criar conta INCOMTEC</h1>
          <p className="text-sm text-slate-500 mt-1">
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
                ? 'border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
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
                ? 'border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {accountType === 'pj' ? 'Nome do Responsável' : 'Nome Completo'}
              </label>
              <input
                type="text"
                placeholder="Ex: João Silva"
                {...register('displayName')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {errors.displayName && (
                <p className="text-xs text-red-600 mt-1">{errors.displayName.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Telefone / WhatsApp
              </label>
              <input
                type="tel"
                placeholder="(11) 99999-9999"
                {...register('phone')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {errors.phone && (
                <p className="text-xs text-red-600 mt-1">{errors.phone.message}</p>
              )}
            </div>
          </div>

          {accountType === 'pf' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">CPF</label>
              <input
                type="text"
                placeholder="000.000.000-00"
                {...register('cpf')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {errors.cpf && (
                <p className="text-xs text-red-600 mt-1">{errors.cpf.message}</p>
              )}
            </div>
          ) : (
            <div className="space-y-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">CNPJ</label>
                  <input
                    type="text"
                    placeholder="00.000.000/0001-00"
                    {...register('cnpj')}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  {errors.cnpj && (
                    <p className="text-xs text-red-600 mt-1">{errors.cnpj.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Inscrição Estadual (ou Isento)
                  </label>
                  <input
                    type="text"
                    placeholder="Isento ou número IE"
                    {...register('stateRegistration')}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Razão Social
                </label>
                <input
                  type="text"
                  placeholder="Indústria Exemplo Ltda"
                  {...register('companyName')}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {errors.companyName && (
                  <p className="text-xs text-red-600 mt-1">{errors.companyName.message}</p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail</label>
              <input
                type="email"
                placeholder="compras@empresa.com.br"
                {...register('email')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {errors.email && (
                <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Senha</label>
              <input
                type="password"
                placeholder="Mínimo 6 caracteres"
                {...register('password')}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span className="text-xs text-slate-600">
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
            className="w-full py-2.5 flex items-center justify-center gap-2 mt-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold"
          >
            {isSubmitting ? 'Criando conta...' : 'Criar conta'}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <div className="mt-6 pt-6 border-t border-slate-200 text-center">
          <p className="text-sm text-slate-600">
            Já possui cadastro?{' '}
            <Link href="/entrar" className="font-bold text-amber-600 hover:text-amber-700">
              Entrar
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
