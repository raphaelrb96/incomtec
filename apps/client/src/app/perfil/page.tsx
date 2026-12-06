'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  User,
  Building2,
  MapPin,
  Plus,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getCustomerData,
  saveCustomerData,
  type CustomerAddress,
} from '@/lib/firestore/consumerService';
import { DynamicHeader } from '@/components/renderer/DynamicHeader';
import { DynamicFooter } from '@/components/renderer/DynamicFooter';
import { ThemeTokenInjector } from '@/components/renderer/ThemeTokenInjector';

export default function PerfilPage() {
  const { firebaseUser, profile, signOut } = useAuth();
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [savedNotice, setSavedNotice] = useState(false);

  const [newLabel, setNewLabel] = useState('');
  const [newCep, setNewCep] = useState('');
  const [newStreet, setNewStreet] = useState('');
  const [newNumber, setNewNumber] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newState, setNewState] = useState('');

  useEffect(() => {
    if (!firebaseUser) return;
    getCustomerData(firebaseUser.uid)
      .then((data) => {
        if (data?.addresses) setAddresses(data.addresses);
      })
      .finally(() => setLoadingData(false));
  }, [firebaseUser]);

  const persistAddresses = async (nextAddresses: CustomerAddress[]) => {
    setAddresses(nextAddresses);
    if (!firebaseUser) return;
    await saveCustomerData(firebaseUser.uid, { addresses: nextAddresses });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel || !newCep || !newStreet) return;
    const next = [
      ...addresses,
      {
        id: `addr-${Date.now()}`,
        label: newLabel,
        cep: newCep,
        street: newStreet,
        number: newNumber || 'S/N',
        city: newCity || 'São Paulo',
        state: newState || 'SP',
        isDefault: addresses.length === 0,
      },
    ];
    setNewLabel('');
    setNewCep('');
    setNewStreet('');
    setNewNumber('');
    setNewCity('');
    setNewState('');
    await persistAddresses(next);
  };

  const setDefaultAddress = async (id: string) => {
    const next = addresses.map((addr) => ({ ...addr, isDefault: addr.id === id }));
    await persistAddresses(next);
  };

  const removeAddress = async (id: string) => {
    const next = addresses.filter((addr) => addr.id !== id);
    await persistAddresses(next);
  };

  return (
    <ThemeTokenInjector>
      <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
        <DynamicHeader />

        <main className="max-w-4xl w-full mx-auto py-8 px-4 sm:px-6 flex-1 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-amber-600 mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar para a vitrine
              </Link>
              <h1 className="text-2xl font-black text-slate-900">Meu Perfil & Endereços</h1>
              <p className="text-sm text-slate-500">
                Gerencie seus dados cadastrais, fiscais e locais de entrega.
              </p>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:border-rose-300 hover:text-rose-600 text-xs font-bold cursor-pointer self-start sm:self-auto"
            >
              Sair da conta
            </button>
          </div>

          {savedNotice && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Alterações salvas com sucesso!
            </div>
          )}

          {/* Dados Cadastrais */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/70">
                  {profile?.companyId ? <Building2 className="w-5 h-5" /> : <User className="w-5 h-5" />}
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    {profile?.displayName || 'Comprador INCOMTEC'}
                  </h2>
                  <p className="text-xs text-slate-500">{profile?.email}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="w-3.5 h-3.5" />
                Conta Ativa
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
              <div>
                <span className="block text-xs font-semibold text-slate-500">Perfil</span>
                <span className="text-slate-900 font-bold">
                  {profile?.role === 'customer_buyer' ? 'Comprador (PF/PJ)' : profile?.role}
                </span>
              </div>
              <div>
                <span className="block text-xs font-semibold text-slate-500">E-mail Verificado</span>
                <span className="text-slate-900 font-bold">
                  {profile?.isEmailVerified ? 'Sim' : 'Pendente'}
                </span>
              </div>
            </div>
          </div>

          {/* Endereços */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-amber-600" />
              <h2 className="text-base font-extrabold text-slate-900">
                Endereços de Faturamento e Entrega
              </h2>
            </div>

            {loadingData ? (
              <div className="h-24 rounded-xl bg-slate-100 animate-pulse" />
            ) : addresses.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhum endereço cadastrado ainda.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`p-4 rounded-xl border ${
                      addr.isDefault ? 'border-amber-500 bg-amber-50/40' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm font-bold text-slate-900">{addr.label}</span>
                      {addr.isDefault && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          Padrão
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">
                      {addr.street}, {addr.number} — {addr.city}/{addr.state}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">CEP: {addr.cep}</p>
                    <div className="mt-3 flex items-center gap-3">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => setDefaultAddress(addr.id)}
                          className="text-xs font-bold text-amber-600 hover:underline cursor-pointer"
                        >
                          Definir como padrão
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeAddress(addr.id)}
                        className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline ml-auto cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remover
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddAddress} className="pt-5 border-t border-slate-100 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Adicionar novo endereço
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Identificação (ex: Sede)"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500"
                />
                <input
                  type="text"
                  placeholder="CEP (00000-000)"
                  value={newCep}
                  onChange={(e) => setNewCep(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500"
                />
                <input
                  type="text"
                  placeholder="Rua / Avenida"
                  value={newStreet}
                  onChange={(e) => setNewStreet(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500"
                />
                <input
                  type="text"
                  placeholder="Número"
                  value={newNumber}
                  onChange={(e) => setNewNumber(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500"
                />
                <input
                  type="text"
                  placeholder="Cidade"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500"
                />
                <input
                  type="text"
                  placeholder="UF (ex: SP)"
                  value={newState}
                  onChange={(e) => setNewState(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Adicionar endereço
              </button>
            </form>
          </div>
        </main>

        <DynamicFooter />
      </div>
    </ThemeTokenInjector>
  );
}
