import * as THREE from 'three';
import { resolveStackTier, type StackTier } from '../types';

export interface CrateTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

const CRATE_W = 0.56;
const CRATE_H = 0.44;
const CRATE_D = 0.56;
const GAP_X = 0.68;
const GAP_Z = 0.68;
const BASE_Y = 0.34;

// Determinístico para manter a pilha orgânica mas estável entre re-renders
function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Gera coordenadas 3D das caixinhas em 4 níveis físicos de empilhamento:
 * - empty: 0 caixas
 * - low (1-15): 1 camada (até 6 caixas)
 * - medium (16-60): 2 camadas (7 a 14 caixas)
 * - high (61-200): 3 camadas (15 a 24 caixas)
 * - very_high (201+): 4 camadas em torre industrial completa (25 a 36 caixas)
 */
export function buildCrateStackTransforms(
  skuCount: number,
  seedOffset = 0
): { tier: StackTier; crates: CrateTransform[]; topY: number } {
  const tier = resolveStackTier(skuCount);
  if (tier === 'empty') {
    return { tier, crates: [], topY: BASE_Y + 0.2 };
  }

  let targetBoxes = 0;
  if (tier === 'low') {
    targetBoxes = Math.min(6, Math.max(1, Math.ceil((skuCount / 15) * 6)));
  } else if (tier === 'medium') {
    targetBoxes = 6 + Math.min(8, Math.max(2, Math.ceil(((skuCount - 15) / 45) * 8)));
  } else if (tier === 'high') {
    targetBoxes = 14 + Math.min(10, Math.max(3, Math.ceil(((skuCount - 60) / 140) * 10)));
  } else {
    targetBoxes = 24 + Math.min(12, Math.max(4, Math.ceil(((skuCount - 200) / 300) * 12)));
  }

  // Grade 3x3 por camada (9 posições possíveis por andar -> 4 andares = 36 caixas)
  const layerOrder: Array<[number, number]> = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [0, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
  ];

  const crates: CrateTransform[] = [];
  let maxTopY = BASE_Y;

  for (let i = 0; i < targetBoxes; i++) {
    const layer = Math.floor(i / 9);
    const slotInLayer = i % 9;
    const [gx, gz] = layerOrder[slotInLayer];
    const jitterX = (pseudoRand(seedOffset + i * 3 + 1) - 0.5) * 0.05;
    const jitterZ = (pseudoRand(seedOffset + i * 3 + 2) - 0.5) * 0.05;
    const yaw = (pseudoRand(seedOffset + i * 3 + 3) - 0.5) * 0.14;
    const y = BASE_Y + CRATE_H / 2 + layer * (CRATE_H + 0.025);
    maxTopY = Math.max(maxTopY, y + CRATE_H / 2);

    crates.push({
      x: gx * GAP_X + jitterX,
      y,
      z: gz * GAP_Z + jitterZ,
      yaw,
      scale: layer === 3 ? 0.96 : 1,
    });
  }

  return { tier, crates, topY: maxTopY };
}

export interface CrateInstancedStack {
  group: THREE.Group;
  bodyMesh: THREE.InstancedMesh;
  lidMesh: THREE.InstancedMesh;
  setCount: (skuCount: number, accentHex: number, isDark: boolean) => { tier: StackTier; topY: number };
  dispose: () => void;
}

const MAX_CRATES_PER_DEPOT = 36;

export function createCrateInstancedStack(seedOffset: number): CrateInstancedStack {
  const group = new THREE.Group();

  const bodyGeo = new THREE.BoxGeometry(CRATE_W, CRATE_H * 0.84, CRATE_D);
  const lidGeo = new THREE.BoxGeometry(CRATE_W * 1.04, CRATE_H * 0.18, CRATE_D * 1.04);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.42,
    metalness: 0.25,
  });
  const lidMat = new THREE.MeshStandardMaterial({
    color: 0x9b111e,
    emissive: 0x9b111e,
    emissiveIntensity: 0.28,
    roughness: 0.28,
    metalness: 0.45,
  });

  const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, MAX_CRATES_PER_DEPOT);
  const lidMesh = new THREE.InstancedMesh(lidGeo, lidMat, MAX_CRATES_PER_DEPOT);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  lidMesh.castShadow = true;

  bodyMesh.count = 0;
  lidMesh.count = 0;

  group.add(bodyMesh, lidMesh);

  const dummy = new THREE.Object3D();

  const setCount = (skuCount: number, accentHex: number, isDark: boolean) => {
    const { tier, crates, topY } = buildCrateStackTransforms(skuCount, seedOffset);

    bodyMat.color.setHex(isDark ? 0x232329 : 0xe4e4e7);
    lidMat.color.setHex(accentHex);
    lidMat.emissive.setHex(accentHex);
    lidMat.emissiveIntensity =
      tier === 'very_high' ? 0.55 : tier === 'high' ? 0.4 : tier === 'medium' ? 0.28 : 0.18;

    bodyMesh.count = crates.length;
    lidMesh.count = crates.length;

    crates.forEach((c, idx) => {
      dummy.position.set(c.x, c.y - CRATE_H * 0.08, c.z);
      dummy.rotation.set(0, c.yaw, 0);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      bodyMesh.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(c.x, c.y + CRATE_H * 0.41, c.z);
      dummy.rotation.set(0, c.yaw, 0);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      lidMesh.setMatrixAt(idx, dummy.matrix);
    });

    bodyMesh.instanceMatrix.needsUpdate = true;
    lidMesh.instanceMatrix.needsUpdate = true;

    return { tier, topY };
  };

  const dispose = () => {
    bodyGeo.dispose();
    lidGeo.dispose();
    bodyMat.dispose();
    lidMat.dispose();
  };

  return { group, bodyMesh, lidMesh, setCount, dispose };
}
