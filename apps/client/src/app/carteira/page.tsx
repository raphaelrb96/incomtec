'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Wallet,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getUserFinance,
  type FinanceRecord,
} from '@/lib/firestore/consumerService';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';

export default function CarteiraPage() {
  const { firebaseUser } = useAuth();
  const [finance, setFinance] = useState<FinanceRecord>({
    walletBalance: 0,
    creditLimitTotal: 0,
    creditUsed: 0,
    transactions: [],
  });

  useEffect(() => {
    if (!firebaseUser) return;
    getUserFinance(firebaseUser.uid).then(setFinance);
  }, [firebaseUser]);

  const walletBalance = finance.walletBalance;
  const transactions = finance.transactions;

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        <main className="max-w-5xl w-full mx-auto py-8 px-4 sm:px-6 flex-1 space-y-6">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#9b111e] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar para a vitrine
            </Link>
            <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
              <Wallet className="w-6 h-6 text-[#9b111e]" />
              Carteira Digital
            </h1>
            <p className="text-sm text-slate-500">
              Acompanhe seu saldo disponível, cashback e histórico de movimentações.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Saldo em Carteira */}
            <div className="bg-[#fafaf9] text-zinc-900 rounded-2xl p-6 shadow-sm border border-[#9b111e]/25 flex flex-col justify-between">
              <div>
                <span className="text-xs font-medium text-zinc-600">
                  Saldo Disponível em Carteira
                </span>
                <p className="text-3xl font-black text-[#9b111e] mt-2">
                  R$ {walletBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
                <p className="text-xs text-zinc-600 mt-1">
                  Utilize no checkout combinado com Pix, Cartão ou Boleto.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-zinc-200 flex items-center justify-between text-xs">
                <span className="text-emerald-400 font-semibold">Pagamento Seguro ativo</span>
                <Link href="/checkout" className="text-[#9b111e] hover:underline font-bold">
                  Usar no checkout →
                </Link>
              </div>
            </div>

            {/* Segurança Financeira */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  <ShieldCheck className="w-4 h-4" />
                  Ambiente Protegido
                </div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Reembolsos & Cashback em um só lugar
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Qualquer crédito proveniente de estornos ou campanhas promocionais fica disponível aqui para uso imediato em novos pedidos.
                </p>
              </div>
              <Link
                href="/pedidos"
                className="text-xs font-bold text-[#9b111e] hover:underline"
              >
                Ver meus pedidos e notas fiscais →
              </Link>
            </div>
          </div>

          {/* Extrato */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-extrabold text-slate-900">Extrato Financeiro</h2>
            </div>
            {transactions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Nenhuma movimentação registrada na carteira ainda.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {transactions.map((tx) => (
                  <div key={tx.id} className="px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-2 rounded-lg ${
                          tx.type === 'credit'
                            ? 'bg-emerald-50 text-emerald-600'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {tx.type === 'credit' ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{tx.description}</p>
                        <p className="text-xs text-slate-500">{tx.date}</p>
                      </div>
                    </div>
                    <span
                      className={`text-sm font-black ${
                        tx.type === 'credit' ? 'text-emerald-600' : 'text-slate-900'
                      }`}
                    >
                      {tx.type === 'credit' ? '+' : '-'} R${' '}
                      {tx.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
