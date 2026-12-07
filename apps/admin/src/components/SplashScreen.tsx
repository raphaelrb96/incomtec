'use client';

import React from 'react';

export function SplashScreen() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950 text-zinc-100">
      <div className="flex flex-col items-center gap-4">
        <img
          src="/incomtec-logo.svg"
          alt="INCOMTEC"
          className="h-14 w-14 rounded-xl shadow-lg shadow-amber-500/20 object-cover"
        />
        <div className="flex flex-col items-center gap-1">
          <h1 className="text-lg font-semibold tracking-widest text-zinc-100">
            INCOMTEC
          </h1>
          <p className="text-xs text-zinc-400">
            Verificando sessão e permissões...
          </p>
        </div>
        <div className="mt-2 h-1 w-36 overflow-hidden rounded-full bg-zinc-800">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-amber-500" />
        </div>
      </div>
    </div>
  );
}
