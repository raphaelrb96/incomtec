'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
  Sun,
  Moon,
} from 'lucide-react';
import {
  signInWithEmail,
  signInWithGoogle,
  resolveUserSession,
  signOutUser,
} from '@/lib/auth/authService';
import { useTheme } from '@/contexts/ThemeContext';

const loginSchema = z.object({
  email: z.string().email('Informe um e-mail válido.'),
  password: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function AdminLoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmitEmail = async (values: LoginFormValues) => {
    setIsSubmitting(true);
    try {
      const user = await signInWithEmail(values.email, values.password);
      const profile = await resolveUserSession(user);
      if (!profile) {
        await signOutUser();
        toast.error('Acesso negado', {
          description: 'Esta conta não está cadastrada ou não possui permissão administrativa.',
        });
        return;
      }
      toast.success('Bem-vindo ao painel', {
        description: `Conectado como ${profile.displayName || profile.email}`,
      });
      router.push('/');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Verifique seu e-mail e senha e tente novamente.';
      toast.error('Falha ao entrar', { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsSubmitting(true);
    try {
      const user = await signInWithGoogle();
      const profile = await resolveUserSession(user);
      if (!profile) {
        await signOutUser();
        toast.error('Acesso negado', {
          description: 'Esta conta Google não está cadastrada ou não possui permissão administrativa.',
        });
        return;
      }
      toast.success('Bem-vindo ao painel', {
        description: `Conectado como ${profile.displayName || profile.email}`,
      });
      router.push('/');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao autenticar com o Google.';
      toast.error('Erro no login com Google', { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen tech-canvas relative flex items-center justify-center px-4 py-8 sm:p-6 transition-colors overflow-hidden">
      {/* Botão de tema claro/escuro */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Alternar tema"
        className="absolute top-4 right-4 sm:top-6 sm:right-6 p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 shadow-sm transition cursor-pointer"
      >
        {theme === 'dark' ? (
          <Sun className="w-4 h-4 text-red-400" />
        ) : (
          <Moon className="w-4 h-4 text-zinc-400" />
        )}
      </button>

      <div className="relative w-full max-w-md space-y-6">
        {/* Cabeçalho */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-red-600/15 border border-red-600/30 text-red-400 shadow-lg">
            {/* <ShieldCheck className="w-6 h-6" /> */}
            <img
              src="/incomtec-logo.svg"
              alt="INCOMTEC"
              className="h-14 w-14 rounded-xl shadow-lg shadow-red-600/20 object-cover"
            />
          </div>
          <h1 className="text-2xl mt-2 font-bold tracking-tight text-white">
            INCOMTEC
          </h1>
          <p className="text-sm text-zinc-400">
            Central de Comando · Acesso restrito à equipe administrativa
          </p>
        </div>

        {/* Card de Login */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5">
          <form onSubmit={handleSubmit(onSubmitEmail)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-zinc-300"
              >
                E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nome@incomtec.com.br"
                  {...register('email')}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600/30 focus:border-red-600 transition"
                />
              </div>
              {errors.email && (
                <p className="text-xs text-rose-400">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-zinc-300"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  {...register('password')}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-red-600/30 focus:border-red-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-rose-400">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] disabled:opacity-50 text-sm font-bold text-white flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>Entrar no Painel</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-800" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
              <span className="bg-zinc-900 px-3 text-zinc-500 font-medium">
                ou
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-sm font-semibold text-zinc-200 transition cursor-pointer disabled:opacity-50"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            <span>Entrar com Google</span>
          </button>
        </div>

        <p className="text-center mt-1 text-xs text-zinc-500">
          Apenas Contas Administrativas
        </p>
      </div>
    </div>
  );
}
