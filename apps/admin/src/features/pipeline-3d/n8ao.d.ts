declare module 'n8ao' {
  import type * as THREE from 'three';
  import type { Pass } from 'postprocessing';

  export interface N8AOConfiguration {
    aoSamples: number;
    denoiseSamples: number;
    denoiseRadius: number;
    aoRadius: number;
    distanceFalloff: number;
    intensity: number;
    halfRes: boolean;
    color: THREE.Color;
    screenSpaceRadius: boolean;
  }

  export class N8AOPostPass extends Pass {
    constructor(
      scene: THREE.Scene,
      camera: THREE.Camera,
      width?: number,
      height?: number
    );
    configuration: N8AOConfiguration;
    setQualityMode(mode: 'Performance' | 'Low' | 'Medium' | 'High' | 'Ultra'): void;
    dispose(): void;
  }
}
