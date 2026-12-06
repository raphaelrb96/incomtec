'use client';

import React, { useState } from 'react';
import type { HeroBentoCard, HeroConfig } from '@/types/site-builder';
import { ColorPickerField } from '../controls/ColorPickerField';
import { ImageUploadField } from '../controls/ImageUploadField';
import { SpacingSelectField } from '../controls/SpacingSelectField';

type HeroSubTab = 'layout' | 'texts' | 'ctas' | 'metrics' | 'bento';

interface HeroEditorProps {
  value: HeroConfig;
  onChange: (next: HeroConfig) => void;
}

export function HeroEditor({ value, onChange }: HeroEditorProps) {
  const [subTab, setSubTab] = useState<HeroSubTab>('layout');

  const updateMetric = (
    index: number,
    patch: Partial<{ value: string; label: string; valueColor: string }>
  ) => {
    const next = [...value.metrics];
    next[index] = { ...next[index], ...patch };
    onChange({ ...value, metrics: next });
  };

  const updateBento = (index: number, patch: Partial<HeroBentoCard>) => {
    const next = [...value.bentoCards];
    next[index] = { ...next[index], ...patch };
    onChange({ ...value, bentoCards: next });
  };

  const tabs: Array<{ id: HeroSubTab; label: string }> = [
    { id: 'layout', label: 'Layout' },
    { id: 'texts', label: 'Textos' },
    { id: 'ctas', label: 'CTAs' },
    { id: 'metrics', label: 'Métricas' },
    { id: 'bento', label: 'Bento' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
              subTab === tab.id
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === 'layout' && (
        <div className="space-y-4">
          <SpacingSelectField
            label="Variante de Layout"
            value={value.layoutVariant}
            options={[
              { label: 'Split + Bento Showcase', value: 'split_bento' },
              { label: 'Centralizado', value: 'centered' },
              { label: 'Banner Full Width', value: 'full_banner' },
            ]}
            onChange={(layoutVariant) =>
              onChange({
                ...value,
                layoutVariant: layoutVariant as HeroConfig['layoutVariant'],
              })
            }
          />

          <SpacingSelectField
            label="Espaçamento Vertical"
            value={value.paddingY}
            options={[
              { label: 'Compacto', value: 'compact' },
              { label: 'Normal', value: 'normal' },
              { label: 'Espaçoso', value: 'spacious' },
            ]}
            onChange={(paddingY) =>
              onChange({ ...value, paddingY: paddingY as HeroConfig['paddingY'] })
            }
          />

          <SpacingSelectField
            label="Tipo de Fundo"
            value={value.backgroundType}
            options={[
              { label: 'Gradiente Radial Dourado/Grafite', value: 'radial_gold_dark' },
              { label: 'Sólido Grafite', value: 'solid' },
              { label: 'Imagem com Overlay', value: 'image_with_overlay' },
            ]}
            onChange={(backgroundType) =>
              onChange({
                ...value,
                backgroundType: backgroundType as HeroConfig['backgroundType'],
              })
            }
          />

          <SpacingSelectField
            label="Painel Dinâmico à Direita"
            value={value.rightPanelMode || 'auto_offers_or_departments'}
            options={[
              { label: 'Auto (Ofertas ou Departamentos)', value: 'auto_offers_or_departments' },
              { label: 'Carrossel de Departamentos', value: 'departments_carousel' },
              { label: 'Somente Ofertas de Produtos', value: 'offers_only' },
              { label: 'Ocultar Painel Direito', value: 'hidden' },
            ]}
            onChange={(rightPanelMode) =>
              onChange({
                ...value,
                rightPanelMode: rightPanelMode as HeroConfig['rightPanelMode'],
              })
            }
          />

          <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer">
            <span className="text-xs font-medium text-zinc-200">
              Malha Técnica Blueprint no Fundo
            </span>
            <input
              type="checkbox"
              checked={value.showGridPattern !== false}
              onChange={(e) => onChange({ ...value, showGridPattern: e.target.checked })}
              className="accent-amber-500 w-4 h-4"
            />
          </label>

          {value.backgroundType === 'image_with_overlay' && (
            <>
              <ImageUploadField
                label="Imagem de Fundo da Hero"
                value={value.backgroundImageUrl || ''}
                folder="site-builder/hero"
                aiContext={{
                  entityType: 'department',
                  entityName: 'Banner Principal Automação Industrial',
                }}
                onChange={(backgroundImageUrl) =>
                  onChange({ ...value, backgroundImageUrl })
                }
              />

              <div>
                <div className="flex items-center justify-between text-xs text-zinc-300 mb-1.5">
                  <span>Opacidade do Overlay</span>
                  <span className="font-mono text-amber-400">{value.overlayOpacity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={95}
                  value={value.overlayOpacity}
                  onChange={(e) =>
                    onChange({ ...value, overlayOpacity: Number(e.target.value) })
                  }
                  className="w-full accent-amber-500"
                />
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'texts' && (
        <div className="space-y-4">
          <label className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 cursor-pointer">
            <span className="text-xs font-medium text-zinc-200">Exibir Badge Superior</span>
            <input
              type="checkbox"
              checked={value.badge.isVisible}
              onChange={(e) =>
                onChange({
                  ...value,
                  badge: { ...value.badge, isVisible: e.target.checked },
                })
              }
              className="accent-amber-500 w-4 h-4"
            />
          </label>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Texto do Badge
            </label>
            <input
              type="text"
              value={value.badge.text}
              onChange={(e) =>
                onChange({
                  ...value,
                  badge: { ...value.badge, text: e.target.value },
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            />
          </div>

          <SpacingSelectField
            label="Tamanho do Título"
            value={value.titleSize}
            options={[
              { label: 'Médio (3xl)', value: '3xl' },
              { label: 'Grande (4xl)', value: '4xl' },
              { label: 'Extra Grande (5xl)', value: '5xl' },
            ]}
            onChange={(titleSize) =>
              onChange({ ...value, titleSize: titleSize as HeroConfig['titleSize'] })
            }
          />

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Prefixo do Título
            </label>
            <input
              type="text"
              value={value.titlePrefix}
              onChange={(e) => onChange({ ...value, titlePrefix: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-amber-400 mb-1.5">
              Destaque Dourado do Título
            </label>
            <input
              type="text"
              value={value.titleHighlight}
              onChange={(e) => onChange({ ...value, titleHighlight: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-amber-500/40 text-xs text-amber-300"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Sufixo do Título
            </label>
            <input
              type="text"
              value={value.titleSuffix}
              onChange={(e) => onChange({ ...value, titleSuffix: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Subtítulo
            </label>
            <textarea
              rows={3}
              value={value.subtitle}
              onChange={(e) => onChange({ ...value, subtitle: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100"
            />
          </div>
        </div>
      )}

      {subTab === 'ctas' && (
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-400">Botão Primário</span>
              <input
                type="checkbox"
                checked={value.primaryCta.isVisible}
                onChange={(e) =>
                  onChange({
                    ...value,
                    primaryCta: { ...value.primaryCta, isVisible: e.target.checked },
                  })
                }
                className="accent-amber-500 w-4 h-4"
              />
            </div>

            <input
              type="text"
              placeholder="Texto do botão"
              value={value.primaryCta.label}
              onChange={(e) =>
                onChange({
                  ...value,
                  primaryCta: { ...value.primaryCta, label: e.target.value },
                })
              }
              className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
            />
            <input
              type="text"
              placeholder="Link de destino"
              value={value.primaryCta.href}
              onChange={(e) =>
                onChange({
                  ...value,
                  primaryCta: { ...value.primaryCta, href: e.target.value },
                })
              }
              className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 font-mono"
            />
            <ColorPickerField
              label="Cor de Fundo"
              value={value.primaryCta.bgColor}
              onChange={(bgColor) =>
                onChange({
                  ...value,
                  primaryCta: { ...value.primaryCta, bgColor },
                })
              }
            />
            <ColorPickerField
              label="Cor do Texto"
              value={value.primaryCta.textColor}
              onChange={(textColor) =>
                onChange({
                  ...value,
                  primaryCta: { ...value.primaryCta, textColor },
                })
              }
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-300">Botão Secundário</span>
              <input
                type="checkbox"
                checked={value.secondaryCta.isVisible}
                onChange={(e) =>
                  onChange({
                    ...value,
                    secondaryCta: {
                      ...value.secondaryCta,
                      isVisible: e.target.checked,
                    },
                  })
                }
                className="accent-amber-500 w-4 h-4"
              />
            </div>

            <input
              type="text"
              placeholder="Texto do botão"
              value={value.secondaryCta.label}
              onChange={(e) =>
                onChange({
                  ...value,
                  secondaryCta: { ...value.secondaryCta, label: e.target.value },
                })
              }
              className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
            />
            <input
              type="text"
              placeholder="Link de destino"
              value={value.secondaryCta.href}
              onChange={(e) =>
                onChange({
                  ...value,
                  secondaryCta: { ...value.secondaryCta, href: e.target.value },
                })
              }
              className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 font-mono"
            />
          </div>
        </div>
      )}

      {subTab === 'metrics' && (
        <div className="space-y-3">
          {value.metrics.map((metric, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2.5"
            >
              <p className="text-[11px] font-semibold text-amber-400">
                Métrica #{idx + 1}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Valor (+1.200)"
                  value={metric.value}
                  onChange={(e) => updateMetric(idx, { value: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                />
                <input
                  type="text"
                  placeholder="Legenda"
                  value={metric.label}
                  onChange={(e) => updateMetric(idx, { label: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                />
              </div>
              <ColorPickerField
                label="Cor do Valor"
                value={metric.valueColor}
                onChange={(valueColor) => updateMetric(idx, { valueColor })}
              />
            </div>
          ))}
        </div>
      )}

      {subTab === 'bento' && (
        <div className="space-y-3">
          {value.bentoCards.map((card, idx) => (
            <div
              key={card.id || idx}
              className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-amber-400">
                  Bento Card #{idx + 1}
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300">
                  <input
                    type="checkbox"
                    checked={card.isVisible}
                    onChange={(e) =>
                      updateBento(idx, { isVisible: e.target.checked })
                    }
                    className="accent-amber-500"
                  />
                  Visível
                </label>
              </div>

              <SpacingSelectField
                label="Tamanho"
                value={card.size}
                options={[
                  { label: 'Largo (Wide)', value: 'wide' },
                  { label: 'Quadrado (Square)', value: 'square' },
                ]}
                onChange={(size) =>
                  updateBento(idx, { size: size as HeroBentoCard['size'] })
                }
              />

              <input
                type="text"
                placeholder="Tag"
                value={card.tagText}
                onChange={(e) => updateBento(idx, { tagText: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
              <input
                type="text"
                placeholder="Título"
                value={card.title}
                onChange={(e) => updateBento(idx, { title: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
              <input
                type="text"
                placeholder="Subtítulo"
                value={card.subtitle}
                onChange={(e) => updateBento(idx, { subtitle: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />

              <ImageUploadField
                label="Imagem do Card"
                value={card.imageUrl}
                folder="site-builder/bento"
                aiContext={{
                  entityType: 'product',
                  entityName: card.title || 'Componente Industrial',
                  secondaryName: card.subtitle || undefined,
                }}
                onChange={(imageUrl) => updateBento(idx, { imageUrl })}
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Texto do link"
                  value={card.linkLabel}
                  onChange={(e) => updateBento(idx, { linkLabel: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                />
                <input
                  type="text"
                  placeholder="URL do link"
                  value={card.linkUrl}
                  onChange={(e) => updateBento(idx, { linkUrl: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 font-mono"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
