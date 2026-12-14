'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { Loader2, Sparkles } from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';

const Pipeline3DCanvas = dynamic(
  () =>
    import('@/features/pipeline-3d/components/Pipeline3DCanvas').then(
      (mod) => mod.Pipeline3DCanvas
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[calc(100vh-5.5rem)] min-h-[560px] flex-col items-center justify-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-950 text-zinc-300">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-red-600/35 bg-[#9b111e]/15 text-[#9b111e]">
          <Sparkles className="h-6 w-6 animate-pulse" />
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <Loader2 className="h-4 w-4 animate-spin text-[#9b111e]" />
          <span>Inicializando Universo 3D INCOMTEC...</span>
        </div>
      </div>
    ),
  }
);

export default function Universo3DPage() {
  return (
    <AdminShell title="Universo 3D · Esteira & Agentes">
      <Pipeline3DCanvas />
    </AdminShell>
  );
}
