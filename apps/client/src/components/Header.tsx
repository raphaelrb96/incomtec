'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Search, 
  ShoppingCart, 
  Heart, 
  User, 
  FileText, 
  Menu, 
  PhoneCall, 
  ShieldCheck,
  Cpu,
  Boxes
} from 'lucide-react';
import { Button } from './ui/Button';

export function Header() {
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <header className="w-full bg-white border-b border-zinc-200 sticky top-0 z-50 shadow-md">
      {/* Faixa Superior Institucional / B2B */}
      <div className="bg-white text-zinc-600 text-xs py-1.5 px-4 sm:px-8 flex justify-between items-center border-b border-zinc-200/80">
        <div className="flex items-center space-x-6">
          <span className="flex items-center gap-1.5 text-[#9b111e] font-semibold">
            <span className="w-2 h-2 rounded-full bg-[#9b111e] animate-pulse"></span>
            Mais de 120.000 componentes industriais a pronta entrega
          </span>
          <span className="hidden md:inline text-zinc-600">|</span>
          <span className="hidden md:flex items-center gap-1">
            <PhoneCall className="w-3.5 h-3.5 text-zinc-600" />
            Suporte de Engenharia e Vendas: 0800 591 0000
          </span>
        </div>
        <div className="flex items-center space-x-4">
          <Link href="/cotacoes/nova" className="text-[#9b111e] hover:text-[#9b111e] font-bold flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" />
            Upload de Planilha / BOM
          </Link>
          <span className="text-zinc-600">|</span>
          <Link href="/carteira" className="hover:text-zinc-800">Carteira & Faturamento PJ</Link>
        </div>
      </div>

      {/* Barra Principal: Logo, Busca Técnica, Ações */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
          <img
            src="/incomtec-logo.svg"
            alt="INCOMTEC"
            className="w-10 h-10 rounded-lg shadow-md shadow-rose-900/20 group-hover:scale-105 transition-transform object-cover"
          />
          <div>
            <span className="text-xl font-black text-zinc-900 tracking-tight flex items-center gap-1.5">
              INCOMTEC <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#9b111e]/15 border border-[#9b111e]/30 text-[#9b111e] font-bold uppercase tracking-wider font-mono">B2B HEAVY-DUTY</span>
            </span>
            <p className="text-[10px] text-zinc-600 font-semibold uppercase tracking-widest -mt-0.5">Automação & Peças Industriais</p>
          </div>
        </Link>

        {/* Barra de Busca Especializada */}
        <div className="flex-1 max-w-2xl hidden md:block">
          <form onSubmit={(e) => { e.preventDefault(); }} className="relative flex items-center">
            <div className="absolute left-3.5 pointer-events-none text-zinc-600">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Busque por Part Number (MPN), SKU, Fabricante, ou Especificação (ex: Sensor M12 PNP)..."
              className="w-full pl-10 pr-24 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:bg-zinc-850 focus:outline-none focus:ring-2 focus:ring-[#9b111e] focus:border-[#9b111e] transition placeholder:text-zinc-500 text-zinc-900"
            />
            <Button 
              type="submit" 
              size="sm" 
              className="absolute right-1 top-1 bottom-1 h-auto text-xs px-3 font-bold"
            >
              Pesquisar
            </Button>
          </form>
        </div>

        {/* Ações Rápidas */}
        <div className="flex items-center space-x-1 sm:space-x-3">
          <Link href="/cotacoes/nova">
            <Button variant="quote" size="sm" className="hidden lg:flex items-center gap-1.5">
              <FileText className="w-4 h-4" />
              <span>Solicitar Cotação</span>
            </Button>
          </Link>

          <Link href="/favoritos">
            <button 
              title="Lista de Favoritos / Projetos"
              className="p-2 text-zinc-600 hover:text-[#9b111e] hover:bg-zinc-100 rounded-lg transition relative"
            >
              <Heart className="w-5 h-5" />
            </button>
          </Link>

          <Link href="/carrinho">
            <button 
              title="Carrinho de Compras"
              className="p-2 text-zinc-600 hover:text-[#9b111e] hover:bg-zinc-100 rounded-lg transition relative"
            >
              <ShoppingCart className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-4 h-4 bg-orange-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                0
              </span>
            </button>
          </Link>

          <div className="h-6 w-px bg-zinc-100 mx-1 hidden sm:block"></div>

          <Link href="/entrar">
            <Button variant="outline" size="sm" className="flex items-center gap-1.5">
              <User className="w-4 h-4 text-[#9b111e]" />
              <span className="hidden sm:inline">Entrar PF / PJ</span>
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
