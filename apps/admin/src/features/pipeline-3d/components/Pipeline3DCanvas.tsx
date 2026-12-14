'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Cpu,
  ExternalLink,
  Layers,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { usePipeline3DData } from '../data/usePipeline3DData';
import { Pipeline3DEngine } from '../engine/Pipeline3DEngine';
import { usePipeline3DStore } from '../store';
import {
  resolveStackTier,
  STACK_TIER_LABELS,
  type MacroStationId,
  type ProjectedStationBadge,
  type StationId,
} from '../types';
import { StationInspectorDrawer } from './StationInspectorDrawer';
import { cn } from '@/lib/utils';

interface BayBadgeSpec {
  id: MacroStationId;
  code: string;
  label: string;
  metric: string;
  subtag: string;
  accentDot: string;
  isEntry?: boolean;
}

export function Pipeline3DCanvas() {
  const telemetry = usePipeline3DData();

  const selectedStation = usePipeline3DStore((s) => s.selectedStation);
  const setSelectedStation = usePipeline3DStore((s) => s.setSelectedStation);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Pipeline3DEngine | null>(null);
  const badgeElsRef = useRef<Map<StationId, HTMLButtonElement>>(new Map());
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectStation = useCallback(
    (id: StationId) => {
      setSelectedStation(id);
      engineRef.current?.setSelectedStation(id);
    },
    [setSelectedStation]
  );

  // Monta motor 3D escuro do Galpão Industrial Realista
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    try {
      const engine = new Pipeline3DEngine(el, {
        onStationClick: (id) => handleSelectStation(id),
        onBadgesProject: (badges: ProjectedStationBadge[]) => {
          for (const b of badges) {
            const node = badgeElsRef.current.get(b.id);
            if (!node) continue;
            if (!b.visible) {
              node.style.opacity = '0';
              node.style.pointerEvents = 'none';
              continue;
            }
            const scale = b.selected ? 1.07 : b.hovered ? 1.04 : 1;
            node.style.opacity = '1';
            node.style.pointerEvents = 'auto';
            node.style.transform = `translate3d(${b.screenX.toFixed(1)}px, ${b.screenY.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale})`;
          }
        },
      });
      engineRef.current = engine;
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Não foi possível inicializar o contexto WebGL 3D.'
      );
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [handleSelectStation]);

  useEffect(() => {
    engineRef.current?.syncTelemetry(telemetry);
  }, [telemetry]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedStation) {
        setSelectedStation(null);
        engineRef.current?.setSelectedStation(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedStation, setSelectedStation]);

  const bayBadges = useMemo<BayBadgeSpec[]>(() => {
    const pCount = telemetry.depots.pending.length;
    const aCount = telemetry.depots.analyzed.length;
    const pubCount = telemetry.depots.published.length;
    const avCount = telemetry.depots.available.length;

    return [
      {
        id: 'entry_ai',
        code: '01',
        label: 'Motor de IA',
        metric: telemetry.isAnyAiActive ? 'EM EXECUÇÃO' : `${telemetry.plans.length} planos`,
        subtag: 'Entrada IA',
        accentDot: 'bg-[#9b111e]',
        isEntry: true,
      },
      {
        id: 'depot_pending',
        code: '02',
        label: 'Pendentes',
        metric: `${pCount} SKUs`,
        subtag: STACK_TIER_LABELS[resolveStackTier(pCount)],
        accentDot: 'bg-amber-500',
      },
      {
        id: 'depot_analyzed',
        code: '03',
        label: 'Analisados',
        metric: `${aCount} SKUs`,
        subtag: STACK_TIER_LABELS[resolveStackTier(aCount)],
        accentDot: 'bg-rose-500',
      },
      {
        id: 'depot_published',
        code: '04',
        label: 'Publicados',
        metric: `${pubCount} SKUs`,
        subtag: STACK_TIER_LABELS[resolveStackTier(pubCount)],
        accentDot: 'bg-emerald-500',
      },
      {
        id: 'depot_available',
        code: '05',
        label: 'Disponíveis',
        metric: `${avCount} SKUs`,
        subtag: STACK_TIER_LABELS[resolveStackTier(avCount)],
        accentDot: 'bg-sky-500',
      },
      {
        id: 'exit_storefront',
        code: '06',
        label: 'Site Oficial',
        metric: `${telemetry.liveStorefrontProductsCount} vivos`,
        subtag: 'Saída Loja',
        accentDot: 'bg-emerald-400',
      },
    ];
  }, [telemetry]);

  if (webglError) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 p-8 text-center space-y-3">
        <Cpu className="h-10 w-10 text-[#9b111e]" />
        <h2 className="text-base font-extrabold text-white">WebGL 3D indisponível</h2>
        <p className="max-w-md text-xs text-zinc-400">{webglError}</p>
        <Link
          href="/catalogo/importacao"
          className="rounded-xl bg-[#9b111e] px-4 py-2 text-xs font-bold text-white"
        >
          Voltar para Importação
        </Link>
      </div>
    );
  }

  return (
    <div className="relative h-[calc(100vh-5.5rem)] min-h-[580px] w-full overflow-hidden rounded-2xl border border-zinc-800 bg-[#06070a] shadow-2xl select-none">
      {/* Canvas WebGL 3D (Somente Dark Industrial) */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Etiquetas 3D → 2D Projetadas sobre cada Operação */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {bayBadges.map((badge) => (
          <button
            key={badge.id}
            ref={(el) => {
              if (el) badgeElsRef.current.set(badge.id, el);
              else badgeElsRef.current.delete(badge.id);
            }}
            type="button"
            onClick={() => handleSelectStation(badge.id)}
            style={{ opacity: 0, willChange: 'transform, opacity' }}
            className={cn(
              'cursor-pointer absolute left-0 top-0 rounded-xl border px-2.5 py-1.5 text-left backdrop-blur-md shadow-xl transition-colors',
              badge.isEntry
                ? 'border-red-500/70 bg-[#9b111e]/92 text-white hover:bg-[#7d0d18]'
                : 'border-zinc-700/80 bg-zinc-950/85 text-white hover:border-red-500/70'
            )}
          >
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={cn('h-2 w-2 rounded-full shrink-0', badge.accentDot)} />
              <span
                className={cn(
                  'font-mono text-[9px] font-extrabold uppercase tracking-wider',
                  badge.isEntry ? 'text-red-100' : 'text-zinc-400'
                )}
              >
                {badge.code}
              </span>
              <span className="text-[11px] font-extrabold tracking-tight">{badge.label}</span>
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-2 whitespace-nowrap text-[10px]">
              <span className="font-mono font-bold tabular-nums text-zinc-100">{badge.metric}</span>
              <span
                className={cn(
                  'rounded px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider',
                  badge.isEntry ? 'bg-white/20 text-white' : 'bg-zinc-800/90 text-zinc-300'
                )}
              >
                {badge.subtag}
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* HUD Superior Esquerdo: Identidade & KPIs ao Vivo */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2.5 p-3 md:p-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/88 px-3 py-2 text-white backdrop-blur-md shadow-lg">
            <Layers className="h-4 w-4 text-[#9b111e]" />
            <div>
              <p className="text-[11px] font-extrabold leading-none">
                Galpão Automatizado INCOMTEC
              </p>
              <p className="mt-0.5 text-[10px] text-zinc-400">
                Esteira de Importação · Prateleiras & Caixas ao Vivo
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/85 px-3 py-2 text-[11px] text-zinc-300 backdrop-blur-md shadow-lg">
            <span>
              Esteira:{' '}
              <strong className="font-mono text-white">{telemetry.totalPipelineSkus} SKUs</strong>
            </span>
            <span className="text-zinc-700">|</span>
            <span>
              Site Oficial:{' '}
              <strong className="font-mono text-emerald-400">
                {telemetry.liveStorefrontProductsCount} vivos
              </strong>
            </span>
          </div>

          {telemetry.isAnyAiActive && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/50 bg-[#9b111e]/92 px-3 py-2 text-[11px] font-extrabold text-white shadow-lg">
              <Activity className="h-3.5 w-3.5 animate-pulse" />
              <span>IA Trabalhando</span>
            </span>
          )}
        </div>

        {/* HUD Superior Direito: Controles de Câmera + Link */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/88 backdrop-blur-md">
            <button
              type="button"
              onClick={() => engineRef.current?.zoomStep(12)}
              title="Aproximar Zoom"
              className="cursor-pointer p-2 text-zinc-300 hover:bg-[#9b111e] hover:text-white transition"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.zoomStep(-12)}
              title="Afastar Zoom"
              className="cursor-pointer p-2 text-zinc-300 hover:bg-[#9b111e] hover:text-white transition border-l border-zinc-800/70"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.fitHallToViewport(true)}
              title="Recentralizar Câmera"
              className="cursor-pointer p-2 text-zinc-300 hover:bg-[#9b111e] hover:text-white transition border-l border-zinc-800/70"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <Link
            href="/catalogo/importacao"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/88 px-3 py-2 text-xs font-bold text-zinc-200 backdrop-blur-md transition hover:border-red-600/50 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#9b111e]" />
            <span className="hidden sm:inline">Importação</span>
          </Link>
        </div>
      </div>

      {/* HUD Inferior: Navegação Rápida pelos 6 Setores */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-end justify-between gap-2 p-3 md:p-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/88 p-1.5 backdrop-blur-md shadow-xl">
          {bayBadges.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                engineRef.current?.flyToStation(b.id);
                handleSelectStation(b.id);
              }}
              className={cn(
                'cursor-pointer inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition',
                selectedStation === b.id
                  ? 'bg-[#9b111e] text-white'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              )}
            >
              <span className={cn('h-2 w-2 rounded-full', b.accentDot)} />
              <span>{b.code}</span>
              <span className="hidden sm:inline">{b.label}</span>
            </button>
          ))}
        </div>

        <div className="hidden xl:block rounded-xl border border-zinc-800 bg-zinc-950/82 px-3 py-2 text-[10px] font-medium text-zinc-400 backdrop-blur-md">
          Arraste p/ orbitar · Botão direito p/ mover · Scroll p/ zoom · Clique nos setores para ver os SKUs reais
        </div>
      </div>

      {/* Inspetor Contextual de Dados Reais */}
      <StationInspectorDrawer
        stationId={selectedStation}
        telemetry={telemetry}
        onClose={() => {
          setSelectedStation(null);
          engineRef.current?.setSelectedStation(null);
        }}
        onEnterAgentsWorld={() => {
          setSelectedStation(null);
        }}
        onReturnMacroWorld={() => {
          setSelectedStation(null);
        }}
      />
    </div>
  );
}
