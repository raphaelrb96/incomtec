'use client';

import React from 'react';

export function SplashScreen() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-zinc-950 text-zinc-100">
      <div className="flex flex-col items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500/10 border border-amber-500/30">
          <span className="text-xl font-bold tracking-wider text-amber-400">
            IN
          </span>
        </div>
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
