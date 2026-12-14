'use client';

import React from 'react';
import Link from 'next/link';
import {
  Activity,
  Award,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  FolderTree,
  Globe,
  Layers,
  Package,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { SideDrawer } from '@/components/ui/SideDrawer';
import {
  resolveStackTier,
  STACK_TIER_LABELS,
  type Pipeline3DSkuSummary,
  type Pipeline3DTelemetry,
  type StationId,
} from '../types';
import { cn } from '@/lib/utils';

interface StationInspectorDrawerProps {
  stationId: StationId | null;
  telemetry: Pipeline3DTelemetry;
  onClose: () => void;
  onEnterAgentsWorld: () => void;
  onReturnMacroWorld: () => void;
}

const STATION_META: Record<
  StationId,
  {
    title: string;
    subtitle: string;
    description: string;
    accentClass: string;
    primaryHref: string;
    primaryLabel: string;
  }
> = {
  entry_ai: {
    title: '01 · Porta de Entrada (Motor de IA)',
    subtitle: 'Portal de entrada para o Sub-Universo dos Agentes',
    description:
      'Orquestra planejamento, descoberta de marcas, best sellers iniciais, importação estratégica e filas automáticas no servidor.',
    accentClass: 'text-[#9b111e]',
    primaryHref: '/catalogo/importacao?view=busca',
    primaryLabel: 'Abrir Busca & Planejamento',
  },
  depot_pending: {
    title: '02 · Depósito Pendentes',
    subtitle: 'Etapa 1 da Esteira · Rascunhos Aguardando Análise',
    description:
      'Todo produto recém-gerado pela IA ou importado via Raw Text entra aqui primeiro para validação de dados, preços e especificações.',
    accentClass: 'text-amber-400',
    primaryHref: '/catalogo/importacao?view=produtos',
    primaryLabel: 'Revisar Pendentes na Esteira',
  },
  depot_analyzed: {
    title: '03 · Depósito Analisados (Cotação)',
    subtitle: 'Etapa 2 da Esteira · Somente Cotação',
    description:
      'Itens já revisados que ainda não possuem preço de custo + preço de venda completos. Disponíveis apenas para cotação B2B.',
    accentClass: 'text-rose-400',
    primaryHref: '/catalogo/importacao?view=produtos',
    primaryLabel: 'Abrir Analisados na Esteira',
  },
  depot_published: {
    title: '04 · Depósito Publicados',
    subtitle: 'Etapa 3 da Esteira · Loja Oficial com Preço',
    description:
      'Produtos com preço de custo e preço de venda completos, disponíveis para cotação e liberados para venda na loja oficial.',
    accentClass: 'text-emerald-400',
    primaryHref: '/catalogo/importacao?view=produtos',
    primaryLabel: 'Ver Publicados na Esteira',
  },
  depot_available: {
    title: '05 · Depósito Disponíveis',
    subtitle: 'Etapa 4 da Esteira · Preço + Estoque Confirmado',
    description:
      'Produtos publicados com preço completo, disponíveis para cotação e com estoque próprio ou de fornecedor ativo.',
    accentClass: 'text-sky-400',
    primaryHref: '/catalogo/importacao?view=produtos',
    primaryLabel: 'Ver Disponíveis na Esteira',
  },
  exit_storefront: {
    title: '06 · Porta de Saída (Site Oficial)',
    subtitle: 'Catálogo Oficial B2B INCOMTEC ao Vivo',
    description:
      'Vitrine pública onde os produtos publicados e disponíveis chegam aos clientes e compradores industriais.',
    accentClass: 'text-emerald-400',
    primaryHref: '/produtos',
    primaryLabel: 'Gerenciar Catálogo de Produtos',
  },
  agent_taxonomy: {
    title: 'Agente A1 · Recorte & Taxonomia',
    subtitle: 'Seção → Departamento → Categoria + Modelo Gemini',
    description:
      'Recebe o recorte selecionado na busca, resolve a integração de IA ativa e prepara o contexto paramétrico da categoria.',
    accentClass: 'text-sky-400',
    primaryHref: '/catalogo/importacao?view=busca',
    primaryLabel: 'Iniciar Nova Busca',
  },
  agent_brands: {
    title: 'Agente A2 · Marcas & Logos',
    subtitle: 'Descoberta + Sincronização Automática em brands',
    description:
      'Identifica fabricantes líderes do setor via Google Search, valida logomarcas públicas e grava automaticamente na coleção de marcas.',
    accentClass: 'text-rose-400',
    primaryHref: '/marcas',
    primaryLabel: 'Abrir Coleção de Marcas',
  },
  agent_architect: {
    title: 'Agente A3 · Arquiteto 4 Níveis',
    subtitle: 'Marca → Subcategoria → Subcoleção → Lotes',
    description:
      'Gera um único template estrutural da categoria e replica em código por Marca Pai (zero tokens extras) salvando em ai_category_plans.',
    accentClass: 'text-purple-400',
    primaryHref: '/catalogo/importacao/lotes',
    primaryLabel: 'Ver Planejamentos em Lote',
  },
  agent_bestsellers: {
    title: 'Agente A4 · Best Sellers Auto',
    subtitle: 'Preenchimento Estratégico Inicial no Planejamento',
    description:
      'Quando o switch automático está ligado na busca, busca imediatamente os produtos campeões de venda e encaixa em Marca, Subcategoria e Subcoleção.',
    accentClass: 'text-amber-400',
    primaryHref: '/catalogo/importacao/lotes',
    primaryLabel: 'Ver Planos com Best Sellers',
  },
  agent_executors: {
    title: 'Agente A5 · Hub dos 3 Motores',
    subtitle: 'Individual · Importação Estratégica · Fila no Servidor',
    description:
      'Executa lotes individuais, encaixe raso por subcategoria ou a fila sequencial 100% no servidor com trava atômica de 90s e pausa automática em erro crítico.',
    accentClass: 'text-red-400',
    primaryHref: '/catalogo/importacao/lotes',
    primaryLabel: 'Controlar Trabalhos em Lote',
  },
  agent_validator: {
    title: 'Agente A6 · Validador & Despacho',
    subtitle: 'Preços (Venda > Custo), Imagens, MPN e Telemetria',
    description:
      'Valida URLs de imagem via HEAD/GET, deduplica MPNs contra products e import_pipeline, registra consumo em ai_usage_logs e despacha para Pendentes.',
    accentClass: 'text-emerald-400',
    primaryHref: '/ia/logs',
    primaryLabel: 'Ver Logs & Métricas de IA',
  },
};

export function StationInspectorDrawer({
  stationId,
  telemetry,
  onClose,
  onEnterAgentsWorld,
  onReturnMacroWorld,
}: StationInspectorDrawerProps) {
  if (!stationId) {
    return (
      <SideDrawer open={false} onClose={onClose} title="">
        <div />
      </SideDrawer>
    );
  }

  const meta = STATION_META[stationId];

  const depotSkuMap: Partial<Record<StationId, Pipeline3DSkuSummary[]>> = {
    depot_pending: telemetry.depots.pending,
    depot_analyzed: telemetry.depots.analyzed,
    depot_published: telemetry.depots.published,
    depot_available: telemetry.depots.available,
  };

  const depotSkus = depotSkuMap[stationId];
  const stackTier = depotSkus ? resolveStackTier(depotSkus.length) : null;

  const renderIcon = () => {
    if (stationId === 'entry_ai' || stationId === 'agent_executors')
      return <Cpu className={cn('w-4 h-4', meta.accentClass)} />;
    if (stationId === 'exit_storefront')
      return <Globe className={cn('w-4 h-4', meta.accentClass)} />;
    if (stationId === 'depot_pending')
      return <Clock className={cn('w-4 h-4', meta.accentClass)} />;
    if (stationId === 'depot_analyzed')
      return <CheckCircle2 className={cn('w-4 h-4', meta.accentClass)} />;
    if (stationId === 'depot_published' || stationId === 'agent_bestsellers')
      return <Sparkles className={cn('w-4 h-4', meta.accentClass)} />;
    if (stationId === 'depot_available')
      return <Package className={cn('w-4 h-4', meta.accentClass)} />;
    if (stationId === 'agent_brands')
      return <Award className={cn('w-4 h-4', meta.accentClass)} />;
    if (stationId === 'agent_architect')
      return <FolderTree className={cn('w-4 h-4', meta.accentClass)} />;
    if (stationId === 'agent_validator')
      return <ShieldCheck className={cn('w-4 h-4', meta.accentClass)} />;
    return <Layers className={cn('w-4 h-4', meta.accentClass)} />;
  };

  return (
    <SideDrawer
      open={Boolean(stationId)}
      onClose={onClose}
      title={meta.title}
      subtitle={meta.subtitle}
      icon={renderIcon()}
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={meta.primaryHref}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#9b111e] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#7d0d18]"
          >
            <span>{meta.primaryLabel}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            Fechar
          </button>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        <p className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 leading-relaxed text-zinc-300">
          {meta.description}
        </p>

        {/* Ação especial para mergulhar ou voltar de mundo */}
        {stationId === 'entry_ai' && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onEnterAgentsWorld();
            }}
            className="cursor-pointer w-full flex items-center justify-center gap-2 rounded-xl bg-[#9b111e] px-4 py-3 text-xs font-extrabold text-white shadow-lg transition hover:bg-[#7d0d18]"
          >
            <Sparkles className="w-4 h-4" />
            <span>Mergulhar no Sub-Universo 3D dos Agentes</span>
          </button>
        )}

        {stationId === 'agent_validator' && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onReturnMacroWorld();
            }}
            className="cursor-pointer w-full flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
          >
            <Package className="w-4 h-4" />
            <span>Acompanhar Despacho na Esteira Principal (Mundo 1)</span>
          </button>
        )}

        {/* Visão de Depósito (SKUs reais) */}
        {depotSkus && stackTier && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Volume no Depósito
                </p>
                <p className="mt-0.5 text-xl font-extrabold text-white tabular-nums">
                  {depotSkus.length} SKUs
                </p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Nível de Empilhamento
                </p>
                <p className={cn('mt-0.5 text-xl font-extrabold', meta.accentClass)}>
                  {STACK_TIER_LABELS[stackTier]}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Últimos Produtos neste Depósito ({Math.min(12, depotSkus.length)} de {depotSkus.length})
              </h4>
              {depotSkus.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 p-6 text-center text-zinc-500">
                  Este depósito está vazio no momento.
                </div>
              ) : (
                <div className="space-y-2">
                  {depotSkus.slice(0, 12).map((sku) => (
                    <div
                      key={sku.id}
                      className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-2.5"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950">
                        {sku.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={sku.imageUrl}
                            alt={sku.title}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <Package className="h-4 w-4 text-zinc-600" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-white">{sku.title}</p>
                        <p className="truncate font-mono text-[10px] text-zinc-400">
                          {sku.mpn || 'Sem MPN'} · {sku.manufacturer || 'Fabricante N/I'}
                        </p>
                        <p className="truncate text-[10px] text-zinc-500">
                          {sku.departmentName} › {sku.categoryName}
                          {sku.planSubcollection ? ` › ${sku.planSubcollection}` : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right font-mono text-[10px]">
                        <p className="font-bold text-emerald-400">
                          {sku.price ? `R$ ${sku.price.toFixed(2)}` : 'Cotação'}
                        </p>
                        {sku.costPrice ? (
                          <p className="text-zinc-500">Custo R$ {sku.costPrice.toFixed(2)}</p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Visão da Porta de Saída (Site Oficial) */}
        {stationId === 'exit_storefront' && (
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Catálogo Vivo
              </p>
              <p className="mt-0.5 text-xl font-extrabold text-emerald-400 tabular-nums">
                {telemetry.liveStorefrontProductsCount}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Publicados
              </p>
              <p className="mt-0.5 text-xl font-extrabold text-white tabular-nums">
                {telemetry.depots.published.length}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Em Estoque
              </p>
              <p className="mt-0.5 text-xl font-extrabold text-sky-400 tabular-nums">
                {telemetry.depots.available.length}
              </p>
            </div>
          </div>
        )}

        {/* Visão de Agentes (Mundo 2) */}
        {stationId.startsWith('agent_') && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Planos Criados
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-white tabular-nums">
                  {telemetry.plans.length}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Marcas no Catálogo
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-white tabular-nums">
                  {telemetry.totalCatalogBrands}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Lotes Concluídos
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-emerald-400 tabular-nums">
                  {telemetry.completedPlannedBatches}/{telemetry.totalPlannedBatches}
                </p>
              </div>
            </div>

            {telemetry.runningPlans.length > 0 && (
              <div className="rounded-xl border border-red-600/40 bg-[#9b111e]/15 p-3 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-red-300">
                  <Activity className="w-3.5 h-3.5 animate-pulse" />
                  <span>Fila Automática Ativa no Servidor ({telemetry.runningPlans.length})</span>
                </div>
                {telemetry.runningPlans.map((rp) => (
                  <Link
                    key={rp.id}
                    href={`/catalogo/importacao/lotes/${encodeURIComponent(rp.id)}`}
                    className="block rounded-lg border border-red-600/30 bg-zinc-950/70 px-2.5 py-2 hover:border-red-500 transition"
                  >
                    <p className="font-bold text-white">{rp.categoryName}</p>
                    <p className="text-[10px] text-zinc-400 truncate">
                      {rp.queueCurrentBatchTitle || 'Processando próximo lote...'} ·{' '}
                      {rp.queueProcessedCount}/{rp.queueTotalCount} lotes · +{rp.queueCreatedSkus} SKUs
                    </p>
                  </Link>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Telemetria Recente dos Agentes ({telemetry.recentAiLogs.length})
              </h4>
              {telemetry.recentAiLogs.length === 0 ? (
                <p className="text-zinc-500 italic">Nenhum log recente registrado.</p>
              ) : (
                <div className="space-y-1.5">
                  {telemetry.recentAiLogs.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold text-zinc-200 truncate">
                          {log.feature} · {log.model}
                        </span>
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[9px] font-bold uppercase',
                            log.status === 'success'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-red-500/15 text-red-300'
                          )}
                        >
                          {log.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 line-clamp-1">
                        {log.outputSummary || log.inputSummary}
                      </p>
                      <p className="font-mono text-[10px] text-zinc-500">
                        {log.totalTokens > 0 ? `${log.totalTokens.toLocaleString()} tokens · ` : ''}
                        {(log.latencyMs / 1000).toFixed(1)}s
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </SideDrawer>
  );
}
