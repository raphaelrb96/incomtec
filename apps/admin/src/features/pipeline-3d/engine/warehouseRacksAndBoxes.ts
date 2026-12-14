import * as THREE from 'three';
import { resolveStackTier, type StackTier } from '../types';
import { createKraftCardboardPBR, createWoodPalletTexture } from './pbrTextureFactory';

export interface DepartmentRackBundle {
  group: THREE.Group;
  setProductCount: (skuCount: number) => { tier: StackTier; visibleBoxes: number };
  dispose: () => void;
}

interface BoxSlot {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  yaw: number;
}

const MAX_BOXES_PER_DEPT = 120;

function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Constrói um setor de armazenagem realista dentro do galpão:
 * - 2 estantes porta-paletes metálicas altas (3 níveis cada) com longarinas na cor do departamento
 * - Paletes de madeira PBR em cada nível e na área frontal de triagem
 * - Até 120 caixas de papelão kraft realistas (InstancedMesh) preenchendo conforme os SKUs reais!
 */
export function createDepartmentRackBay(
  accentHex: number,
  accentCss: string,
  facingNorth: boolean,
  seedOffset: number
): DepartmentRackBundle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Orientação: se o depósito fica ao sul (z > 0), as prateleiras ficam atrás (sul) e paletes na frente (norte, virados pra esteira)
  // Se fica ao norte (z < 0), prateleiras ficam atrás (norte) e paletes na frente (sul, virados pra esteira)
  const dirSign = facingNorth ? 1 : -1;

  const steelUprightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e222b,
      roughness: 0.42,
      metalness: 0.78,
    })
  );
  const beamMat = track(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.16,
      roughness: 0.36,
      metalness: 0.48,
    })
  );
  const woodTex = track(createWoodPalletTexture());
  const woodMat = track(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.86,
      metalness: 0.04,
    })
  );

  const cardboardPbr = createKraftCardboardPBR(accentCss);
  disposables.push(cardboardPbr);
  const boxMat = track(
    new THREE.MeshStandardMaterial({
      map: cardboardPbr.map,
      bumpMap: cardboardPbr.bumpMap,
      bumpScale: 0.018,
      roughness: 0.84,
      metalness: 0.03,
    })
  );

  // Geometrias compartilhadas da estrutura de porta-paletes
  const RACK_W = 4.4;
  const RACK_D = 1.65;
  const RACK_H = 5.4;
  const SHELF_LEVELS = [0.3, 2.05, 3.8];

  const uprightGeo = track(new THREE.BoxGeometry(0.14, RACK_H, 0.14));
  const crossBraceGeo = track(new THREE.BoxGeometry(0.08, 0.08, RACK_D));
  const beamGeo = track(new THREE.BoxGeometry(RACK_W, 0.14, 0.09));
  const palletGeo = track(new THREE.BoxGeometry(1.9, 0.14, 1.45));

  const rackPositionsX = [-2.55, 2.55];
  const rackZ = -dirSign * 2.85; // Fundo do setor

  const slots: BoxSlot[] = [];
  let slotSeed = seedOffset;

  const pushBoxSlot = (x: number, baseY: number, z: number) => {
    const r1 = pseudoRand(slotSeed++);
    const r2 = pseudoRand(slotSeed++);
    const r3 = pseudoRand(slotSeed++);
    const sx = 0.78 + r1 * 0.16;
    const sy = 0.62 + r2 * 0.16;
    const sz = 0.74 + r3 * 0.14;
    slots.push({
      x: x + (r1 - 0.5) * 0.06,
      y: baseY + sy / 2,
      z: z + (r2 - 0.5) * 0.05,
      sx,
      sy,
      sz,
      yaw: (r3 - 0.5) * 0.12,
    });
  };

  // 1. Constrói os 2 Porta-Paletes Metálicos Altos (lado a lado no fundo da baia)
  for (const rx of rackPositionsX) {
    // 4 montantes verticais por estante
    for (const ux of [-RACK_W / 2, RACK_W / 2]) {
      for (const uz of [-RACK_D / 2, RACK_D / 2]) {
        const up = new THREE.Mesh(uprightGeo, steelUprightMat);
        up.position.set(rx + ux, RACK_H / 2 + 0.14, rackZ + uz);
        up.castShadow = true;
        up.receiveShadow = true;
        group.add(up);
      }
      // Travessas laterais horizontais
      for (const cy of [1.1, 2.9, 4.6]) {
        const brace = new THREE.Mesh(crossBraceGeo, steelUprightMat);
        brace.position.set(rx + ux, cy, rackZ);
        group.add(brace);
      }
    }

    // 3 Níveis de longarinas + 2 paletes de madeira por nível
    for (const sy of SHELF_LEVELS) {
      for (const bz of [-RACK_D / 2, RACK_D / 2]) {
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(rx, sy + 0.14, rackZ + bz);
        beam.castShadow = true;
        group.add(beam);
      }

      for (const pxOffset of [-1.06, 1.06]) {
        const pallet = new THREE.Mesh(palletGeo, woodMat);
        pallet.position.set(rx + pxOffset, sy + 0.25, rackZ);
        pallet.castShadow = true;
        pallet.receiveShadow = true;
        group.add(pallet);
      }
    }
  }

  // 2. Paletes de Madeira no Chão (Área Frontal de Triagem, virada para a Esteira!)
  const floorPalletXs = [-3.3, -1.1, 1.1, 3.3];
  const floorPalletZ = dirSign * 1.95;
  for (const fx of floorPalletXs) {
    const pallet = new THREE.Mesh(palletGeo, woodMat);
    pallet.position.set(fx, 0.21, floorPalletZ);
    pallet.castShadow = true;
    pallet.receiveShadow = true;
    group.add(pallet);
  }

  // 3. Ordem inteligente de preenchimento das caixas de papelão (do mais visível até lotar tudo!)
  // Camada A (0..15): 1ª camada nos paletes frontais do chão (8 caixas) + 1ª prateleira base (8 caixas)
  for (const fx of floorPalletXs) {
    pushBoxSlot(fx - 0.44, 0.28, floorPalletZ);
    pushBoxSlot(fx + 0.44, 0.28, floorPalletZ);
  }
  for (const rx of rackPositionsX) {
    for (const px of [-1.5, -0.62, 0.62, 1.5]) {
      pushBoxSlot(rx + px, SHELF_LEVELS[0] + 0.32, rackZ + 0.26);
    }
  }

  // Camada B (16..47): Restante da 1ª prateleira (fundo + 2ª fila empilhada) + 2ª camada nos paletes frontais
  for (const rx of rackPositionsX) {
    for (const px of [-1.5, -0.62, 0.62, 1.5]) {
      pushBoxSlot(rx + px, SHELF_LEVELS[0] + 0.32, rackZ - 0.36);
      pushBoxSlot(rx + px, SHELF_LEVELS[0] + 1.02, rackZ + 0.08);
    }
  }
  for (const fx of floorPalletXs) {
    pushBoxSlot(fx - 0.44, 0.98, floorPalletZ);
    pushBoxSlot(fx + 0.44, 0.98, floorPalletZ);
  }

  // Camada C (48..83): 2º andar inteiro das duas estantes (frente, fundo e topo)
  for (const rx of rackPositionsX) {
    for (const px of [-1.5, -0.62, 0.62, 1.5]) {
      pushBoxSlot(rx + px, SHELF_LEVELS[1] + 0.32, rackZ + 0.26);
      pushBoxSlot(rx + px, SHELF_LEVELS[1] + 0.32, rackZ - 0.36);
      pushBoxSlot(rx + px, SHELF_LEVELS[1] + 1.02, rackZ + 0.02);
    }
  }

  // Camada D (84..120): 3º andar inteiro + 3ª pilha nos paletes frontais (Galpão LOTADO!)
  for (const rx of rackPositionsX) {
    for (const px of [-1.5, -0.62, 0.62, 1.5]) {
      pushBoxSlot(rx + px, SHELF_LEVELS[2] + 0.32, rackZ + 0.26);
      pushBoxSlot(rx + px, SHELF_LEVELS[2] + 0.32, rackZ - 0.36);
      pushBoxSlot(rx + px, SHELF_LEVELS[2] + 1.02, rackZ + 0.02);
    }
  }
  for (const fx of floorPalletXs) {
    pushBoxSlot(fx - 0.42, 1.68, floorPalletZ);
    pushBoxSlot(fx + 0.42, 1.68, floorPalletZ);
  }

  // InstancedMesh das Caixas de Papelão Kraft Reais
  const boxGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const instancedBoxes = new THREE.InstancedMesh(
    boxGeo,
    boxMat,
    Math.min(MAX_BOXES_PER_DEPT, slots.length)
  );
  instancedBoxes.castShadow = true;
  instancedBoxes.receiveShadow = true;
  instancedBoxes.count = 0;

  const dummy = new THREE.Object3D();
  const maxSlots = Math.min(MAX_BOXES_PER_DEPT, slots.length);
  for (let i = 0; i < maxSlots; i++) {
    const s = slots[i];
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(0, s.yaw, 0);
    dummy.scale.set(s.sx, s.sy, s.sz);
    dummy.updateMatrix();
    instancedBoxes.setMatrixAt(i, dummy.matrix);
  }
  instancedBoxes.instanceMatrix.needsUpdate = true;
  group.add(instancedBoxes);

  const setProductCount = (skuCount: number) => {
    const tier = resolveStackTier(skuCount);
    let visibleBoxes = 0;

    if (skuCount <= 0) {
      visibleBoxes = 0;
    } else if (skuCount <= 15) {
      // 1 caixa por SKU real até 15 SKUs!
      visibleBoxes = Math.min(maxSlots, skuCount);
    } else if (skuCount <= 60) {
      // Nível Médio: 16..52 caixas
      visibleBoxes = Math.min(
        maxSlots,
        16 + Math.ceil(((skuCount - 15) / 45) * 36)
      );
    } else if (skuCount <= 200) {
      // Nível Alto: 53..92 caixas
      visibleBoxes = Math.min(
        maxSlots,
        52 + Math.ceil(((skuCount - 60) / 140) * 40)
      );
    } else {
      // Nível Muito Alto / Lotado: 93..maxSlots caixas (prateleiras e paletes cheios!)
      visibleBoxes = Math.min(
        maxSlots,
        92 + Math.ceil(Math.min(1, (skuCount - 200) / 250) * (maxSlots - 92))
      );
    }

    instancedBoxes.count = visibleBoxes;
    return { tier, visibleBoxes };
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return { group, setProductCount, dispose };
}
