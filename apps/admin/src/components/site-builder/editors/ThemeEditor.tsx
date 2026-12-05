'use client';

import React from 'react';
import type { ThemeTokens } from '@/types/site-builder';
import { ColorPickerField } from '../controls/ColorPickerField';
import { SpacingSelectField } from '../controls/SpacingSelectField';

interface ThemeEditorProps {
  value: ThemeTokens;
  onChange: (next: ThemeTokens) => void;
}

export function ThemeEditor({ value, onChange }: ThemeEditorProps) {
  return (
    <div className="space-y-4">
      <ColorPickerField
        label="Dourado Principal"
        value={value.goldPrimary}
        onChange={(goldPrimary) => onChange({ ...value, goldPrimary })}
      />
      <ColorPickerField
        label="Dourado Hover"
        value={value.goldHover}
        onChange={(goldHover) => onChange({ ...value, goldHover })}
      />
      <ColorPickerField
        label="Gradiente Dourado (Início)"
        value={value.goldGradientFrom}
        onChange={(goldGradientFrom) => onChange({ ...value, goldGradientFrom })}
      />
      <ColorPickerField
        label="Gradiente Dourado (Fim)"
        value={value.goldGradientTo}
        onChange={(goldGradientTo) => onChange({ ...value, goldGradientTo })}
      />
      <ColorPickerField
        label="Superfície Escura (Grafite)"
        value={value.surfaceDark}
        onChange={(surfaceDark) => onChange({ ...value, surfaceDark })}
      />
      <ColorPickerField
        label="Superfície Clara (Fundo)"
        value={value.surfaceLight}
        onChange={(surfaceLight) => onChange({ ...value, surfaceLight })}
      />
      <ColorPickerField
        label="Texto Principal"
        value={value.textPrimary}
        onChange={(textPrimary) => onChange({ ...value, textPrimary })}
      />
      <ColorPickerField
        label="Texto Secundário (Muted)"
        value={value.textMuted}
        onChange={(textMuted) => onChange({ ...value, textMuted })}
      />

      <SpacingSelectField
        label="Arredondamento Global (Border Radius)"
        value={value.borderRadius}
        options={[
          { label: 'Reto (none)', value: 'none' },
          { label: 'Médio (md)', value: 'md' },
          { label: 'Grande (xl)', value: 'xl' },
          { label: 'Extra Grande (2xl)', value: '2xl' },
        ]}
        onChange={(borderRadius) =>
          onChange({ ...value, borderRadius: borderRadius as ThemeTokens['borderRadius'] })
        }
      />

      <SpacingSelectField
        label="Largura Máxima do Container"
        value={value.containerMaxWidth}
        options={[
          { label: 'Compacto (6xl)', value: '6xl' },
          { label: 'Padrão (7xl)', value: '7xl' },
          { label: 'Tela Cheia (full)', value: 'full' },
        ]}
        onChange={(containerMaxWidth) =>
          onChange({
            ...value,
            containerMaxWidth: containerMaxWidth as ThemeTokens['containerMaxWidth'],
          })
        }
      />
    </div>
  );
}
