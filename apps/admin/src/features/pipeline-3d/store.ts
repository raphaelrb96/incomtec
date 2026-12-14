import { create } from 'zustand';
import type { LayoutMode, StationId, UniverseWorld } from './types';

export type LightingPreset = 'obsidian' | 'studio';

interface Pipeline3DUIState {
  world: UniverseWorld;
  layoutMode: LayoutMode;
  lightingPreset: LightingPreset;
  selectedStation: StationId | null;
  hoveredStation: StationId | null;
  aoEnabled: boolean;
  setWorld: (world: UniverseWorld) => void;
  setLayoutMode: (mode: LayoutMode) => void;
  setLightingPreset: (preset: LightingPreset) => void;
  setSelectedStation: (id: StationId | null) => void;
  setHoveredStation: (id: StationId | null) => void;
  setAoEnabled: (enabled: boolean) => void;
}

export const usePipeline3DStore = create<Pipeline3DUIState>((set) => ({
  world: 'macro',
  layoutMode: 'desktop_arc',
  lightingPreset: 'obsidian',
  selectedStation: null,
  hoveredStation: null,
  aoEnabled: true,
  setWorld: (world) => set({ world }),
  setLayoutMode: (layoutMode) => set({ layoutMode }),
  setLightingPreset: (lightingPreset) => set({ lightingPreset }),
  setSelectedStation: (selectedStation) => set({ selectedStation }),
  setHoveredStation: (hoveredStation) => set({ hoveredStation }),
  setAoEnabled: (aoEnabled) => set({ aoEnabled }),
}));
