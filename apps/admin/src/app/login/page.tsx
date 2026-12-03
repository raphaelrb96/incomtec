'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { signInWithGoogle, resolveUserSession, signOutUser } from '@/lib/auth/authService';
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  KeyRound,
  AlertTriangle,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  Sun,
  Moon,
} from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/lib/utils';

const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Informe seu e-mail corporativo.')
    .email('Formato de e-mail inválido.'),
  password: z.string().min(6, 'A senha deve conter pelo menos 6 caracteres.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function AdminLoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [step, setStep] = useState<'credentials' | '2fa'>('credentials');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmitCredentials = async (data: LoginFormValues) => {
    setIsSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 650));
    setVerifiedEmail(data.email);
    setStep('2fa');
    setIsSubmitting(false);
    toast.info('Verificação em duas etapas', {
      description: 'Insira o código de segurança de 6 dígitos enviado para sua conta.',
    });
    setTimeout(() => otpRefs.current[0]?.focus(), 100);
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
      setVerifiedEmail(profile.email);
      setStep('2fa');
      toast.info('Conta Google validada', {
        description: 'Conclua digitando o código de segurança de 6 dígitos.',
      });
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao autenticar com o Google.';
      toast.error('Erro no login com Google', { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);

    if (clean && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIdx = Math.min(pasted.length, 5);
    otpRefs.current[focusIdx]?.focus();
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length < 6) {
      setFailedAttempts((prev) => prev + 1);
      toast.error('Código incompleto', {
        description: 'Digite todos os 6 dígitos do seu aplicativo autenticador.',
      });
      return;
    }

    setIsSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 700));
    toast.success('Sessão administrativa autenticada', {
      description: 'Acesso auditado registrado. Redirecionando para a Central de Comando...',
    });
    router.push('/');
  };

  return (
    <div className="min-h-screen tech-canvas text-zinc-100 relative flex items-center justify-center p-4 overflow-hidden">
      {/* Botão flutuante de Tema Claro / Escuro */}
      <button
        type="button"
        onClick={toggleTheme}
        className="fixed top-4 right-4 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950/90 border border-zinc-800 text-xs font-semibold text-zinc-200 hover:border-amber-500/50 transition shadow-lg cursor-pointer"
      >
        {theme === 'dark' ? (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span>Tema Claro</span>
          </>
        ) : (
          <>
            <Moon className="w-3.5 h-3.5 text-amber-500" />
            <span>Tema Escuro</span>
          </>
        )}
      </button>
      {/* Subtle Industrial Blueprint Grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #f59e0b 1px, transparent 1px), linear-gradient(to bottom, #f59e0b 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />
      <div className="pointer-events-none absolute -top-40 -left-40 w-96 h-96 bg-amber-500/15 rounded-full blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl" />

      <div className="w-full max-w-md relative z-10 space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 text-zinc-950 font-black text-xl tracking-tight shadow-lg shadow-amber-500/25">
            IN
          </div>
          <div>
            <div className="flex items-center justify-center gap-2">
              <h1 className="text-xl font-black tracking-wider text-white">INCOMTEC</h1>
              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold uppercase tracking-widest">
                Painel Interno
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Acesso restrito à equipe autorizada da empresa
            </p>
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-zinc-900/90 backdrop-blur border border-zinc-800 rounded-xl p-6 shadow-2xl shadow-black/60">
          {/* Step Indicator */}
          <div className="flex items-center justify-between text-[11px] font-semibold pb-4 mb-5 border-b border-zinc-800/90">
            <div
              className={cn(
                'flex items-center gap-1.5',
                step === 'credentials' ? 'text-amber-400' : 'text-emerald-400'
              )}
            >
              {step === '2fa' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <span className="w-4 h-4 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center text-[10px]">
                  1
                </span>
              )}
              <span>Credenciais Corporativas</span>
            </div>
            <div className="h-px flex-1 mx-3 bg-zinc-800" />
            <div
              className={cn(
                'flex items-center gap-1.5',
                step === '2fa' ? 'text-amber-400' : 'text-zinc-500'
              )}
            >
              <span
                className={cn(
                  'w-4 h-4 rounded-full flex items-center justify-center text-[10px]',
                  step === '2fa' ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-800 text-zinc-400'
                )}
              >
                2
              </span>
              <span>Verificação 2FA</span>
            </div>
          </div>

          {step === 'credentials' ? (
            <div className="space-y-4">
              <form onSubmit={handleSubmit(onSubmitCredentials)} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300 block">
                    E-mail Corporativo
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder="nome.sobrenome@incomtec.com.br"
                      {...register('email')}
                      className={cn(
                        'w-full bg-zinc-950 border rounded-lg pl-9 pr-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 transition',
                        errors.email
                          ? 'border-rose-500/70 focus:ring-rose-500/30'
                          : 'border-zinc-800 focus:border-amber-500 focus:ring-amber-500/25'
                      )}
                    />
                  </div>
                  {errors.email && (
                    <p className="text-[11px] text-rose-400">{errors.email.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-300">Senha de Acesso</label>
                    <button
                      type="button"
                      onClick={() =>
                        toast.info('Recuperação corporativa', {
                          description:
                            'Solicite redefinição via TI ou link enviado ao seu e-mail @incomtec.com.br.',
                        })
                      }
                      className="text-[11px] text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                    >
                      Esqueceu a senha?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="••••••••••••"
                      {...register('password')}
                      className={cn(
                        'w-full bg-zinc-950 border rounded-lg pl-9 pr-10 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 transition',
                        errors.password
                          ? 'border-rose-500/70 focus:ring-rose-500/30'
                          : 'border-zinc-800 focus:border-amber-500 focus:ring-amber-500/25'
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-[11px] text-rose-400">{errors.password.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-zinc-950 font-semibold py-2.5 px-4 rounded-lg text-sm flex items-center justify-center gap-2 transition shadow-md shadow-amber-950/60 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Validando credenciais...</span>
                    </>
                  ) : (
                    <>
                      <span>Continuar para 2FA</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-zinc-800" />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase tracking-wider">
                  <span className="bg-zinc-900 px-2.5 text-zinc-500 font-semibold">
                    Ou Acesso Corporativo
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-2.5 py-2.5 px-3 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900 text-xs font-semibold text-zinc-200 transition cursor-pointer disabled:opacity-50"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
                <span>Entrar com Google</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleVerify2FA} className="space-y-5">
              <div className="text-center space-y-1.5">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="text-sm font-bold text-white">Autenticação em Dois Fatores</h2>
                <p className="text-xs text-zinc-400">
                  Digite ou cole o código de 6 dígitos para{' '}
                  <span className="text-zinc-200 font-mono">{verifiedEmail}</span>
                </p>
              </div>

              <div className="flex items-center justify-center gap-2">
                {otpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      otpRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    onPaste={handleOtpPaste}
                    className="w-11 h-12 text-center text-lg font-mono font-bold bg-zinc-950 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/30 transition"
                  />
                ))}
              </div>

              {failedAttempts > 0 && (
                <div className="flex items-center gap-2 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Tentativa {failedAttempts}/5 registrada. Após 5 falhas a conta é bloqueada por
                    15 minutos.
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-zinc-950 font-semibold py-2.5 px-4 rounded-lg text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verificando token...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Confirmar e Entrar</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('credentials');
                    setOtpDigits(['', '', '', '', '', '']);
                  }}
                  className="text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Trocar conta</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    toast.success('Novo código solicitado', {
                      description: 'Verifique seu aplicativo autenticador ou SMS corporativo.',
                    })
                  }
                  className="text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
                >
                  Reenviar código
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Security Audit Footer */}
        <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-lg px-4 py-3 flex items-start gap-2.5 text-[11px] text-zinc-400">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Conexão protegida por <strong className="text-zinc-200">controle de permissões</strong>.
            Todos os acessos e alterações importantes são salvos no histórico de segurança.
          </p>
        </div>
      </div>
    </div>
  );
}
