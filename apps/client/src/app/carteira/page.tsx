'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Wallet,
  CreditCard,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  TrendingUp,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getUserFinance,
  requestCreditLimitIncrease,
  type FinanceRecord,
} from '@/lib/firestore/consumerService';
import { Button } from '@/components/ui/Button';

export default function CarteiraPage() {
  const { firebaseUser } = useAuth();
  const [finance, setFinance] = useState<FinanceRecord>({
    walletBalance: 0,
    creditLimitTotal: 0,
    creditUsed: 0,
    transactions: [],
  });
  const [limitRequested, setLimitRequested] = useState(false);

  useEffect(() => {
    if (!firebaseUser) return;
    getUserFinance(firebaseUser.uid).then((data) => {
      setFinance(data);
      if (data.limitIncreaseRequested) setLimitRequested(true);
    });
  }, [firebaseUser]);

  const walletBalance = finance.walletBalance;
  const creditLimitTotal = finance.creditLimitTotal;
  const creditUsed = finance.creditUsed;
  const creditAvailable = Math.max(0, creditLimitTotal - creditUsed);
  const usedPercent =
    creditLimitTotal > 0 ? Math.round((creditUsed / creditLimitTotal) * 100) : 0;
  const transactions = finance.transactions;

  const handleRequestIncrease = async () => {
    if (!firebaseUser) return;
    await requestCreditLimitIncrease(firebaseUser.uid);
    setLimitRequested(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para a vitrine
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="w-6 h-6 text-blue-600" />
            Carteira Digital & Crédito PJ
          </h1>
          <p className="text-sm text-slate-500">
            Acompanhe seu saldo disponível, cashback e limite de crédito para compras faturadas.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Saldo em Carteira */}
          <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-sm flex flex-col justify-between">
            <div>
              <span className="text-xs font-medium text-slate-400">Saldo Disponível em Carteira</span>
              <p className="text-3xl font-bold mt-2">
                R$ {walletBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Utilize no checkout combinado com Pix, Cartão ou Boleto.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
              <span className="text-emerald-400 font-semibold">Cashback ativo: 1,5% em compras</span>
              <Link href="/checkout" className="text-blue-400 hover:underline font-semibold">
                Usar no checkout →
              </Link>
            </div>
          </div>

          {/* Limite Faturado PJ */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-blue-600" />
                  Limite de Crédito Faturado (PJ)
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  Aprovado
                </span>
              </div>

              <p className="text-2xl font-bold text-slate-900 mt-2">
                R$ {creditAvailable.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}{' '}
                <span className="text-xs font-normal text-slate-500">disponível</span>
              </p>

              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden mt-3">
                <div
                  className="h-full bg-blue-600 rounded-full"
                  style={{ width: `${usedPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-500 mt-1.5">
                <span>Utilizado: R$ {creditUsed.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                <span>Total: R$ {creditLimitTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            <div className="mt-5">
              {limitRequested ? (
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  Solicitação de aumento enviada para análise!
                </div>
              ) : (
                <Button
                  variant="outline"
                  onClick={handleRequestIncrease}
                  className="w-full text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Solicitar aumento de limite
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Extrato */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Extrato Financeiro & Faturas</h2>
          </div>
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
                    <p className="text-sm font-semibold text-slate-900">{tx.description}</p>
                    <p className="text-xs text-slate-500">{tx.date}</p>
                  </div>
                </div>
                <span
                  className={`text-sm font-bold ${
                    tx.type === 'credit' ? 'text-emerald-600' : 'text-slate-900'
                  }`}
                >
                  {tx.type === 'credit' ? '+' : '-'} R${' '}
                  {tx.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
