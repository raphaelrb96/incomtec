'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { X, Lock, Mail, User, Building2, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { signInWithEmail, signUpWithEmail } from '@/lib/auth/authService';
import { saveCustomerData } from '@/lib/firestore/consumerService';

export function AuthQuickModal() {
  const { isAuthModalOpen, closeAuthModal } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [accountType, setAccountType] = useState<'pf' | 'pj'>('pf');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isAuthModalOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
    } catch {
      setError('E-mail ou senha inválidos. Verifique seus dados.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    setSubmitting(true);
    try {
      const userProfile = await signUpWithEmail(
        email,
        password,
        accountType === 'pj' && companyName ? companyName : displayName,
        'customer_buyer'
      );
      await saveCustomerData(userProfile.uid, {
        uid: userProfile.uid,
        accountType,
        displayName,
        email,
        phone,
        cpf: accountType === 'pf' ? documentId : undefined,
        cnpj: accountType === 'pj' ? documentId : undefined,
        companyName: accountType === 'pj' ? companyName : undefined,
        addresses: [],
      });
    } catch {
      setError('Não foi possível criar a conta. Verifique se o e-mail já está em uso.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        onClick={closeAuthModal}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
      />

      <div className="relative w-full max-w-md bg-zinc-950 border border-amber-500/30 rounded-3xl shadow-2xl overflow-hidden text-white z-10">
        {/* Topo */}
        <div className="px-6 pt-6 pb-4 border-b border-white/[0.08] flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-amber-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              Acesso Rápido INCOMTEC
            </span>
            <h2 className="text-lg font-black text-white mt-1">
              {mode === 'login' ? 'Entre para continuar' : 'Crie sua conta em segundos'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Você não perderá a tela atual — sua ação será concluída automaticamente.
            </p>
          </div>

          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Abas Entrar / Criar Conta */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-900 border border-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Já tenho conta
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                mode === 'register'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Cadastro Rápido
            </button>
          </div>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-zinc-300 block">E-mail</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="compras@empresa.com.br"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-zinc-300">Senha</label>
                  <Link
                    href="/recuperar-senha"
                    onClick={closeAuthModal}
                    className="text-[11px] text-amber-400 hover:underline"
                  >
                    Esqueci a senha
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-extrabold text-xs inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {submitting ? 'Autenticando...' : 'Entrar e continuar'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleQuickRegister} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAccountType('pf')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    accountType === 'pf'
                      ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                      : 'border-white/10 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  <User className="w-3.5 h-3.5" /> Pessoa Física
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType('pj')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    accountType === 'pj'
                      ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                      : 'border-white/10 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" /> Empresa (PJ)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={accountType === 'pj' ? 'Seu nome' : 'Nome completo'}
                  className="px-3 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="WhatsApp / Telefone"
                  className="px-3 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              {accountType === 'pj' && (
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Razão Social da Empresa"
                  className="w-full px-3 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              )}

              <input
                type="text"
                required
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                placeholder={accountType === 'pj' ? 'CNPJ (00.000.000/0001-00)' : 'CPF (000.000.000-00)'}
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-mail"
                  className="px-3 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Senha (mín. 6)"
                  className="px-3 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-extrabold text-xs inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {submitting ? 'Criando conta...' : 'Criar conta e continuar'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          <div className="mt-4 pt-4 border-t border-white/[0.06] text-center">
            <Link
              href={mode === 'login' ? '/entrar' : '/cadastro'}
              onClick={closeAuthModal}
              className="text-[11px] text-zinc-400 hover:text-amber-400 transition-colors"
            >
              Prefere abrir a página completa de {mode === 'login' ? 'login' : 'cadastro'}?
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
