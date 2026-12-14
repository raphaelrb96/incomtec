import * as THREE from 'three';
import type { LayoutMode } from '../types';

export interface StationSlotLayout {
  index: number;
  position: THREE.Vector3;
  facingYaw: number;
}

export interface WorldLayoutSolution {
  mode: LayoutMode;
  slots: StationSlotLayout[];
  conveyorCurves: THREE.CatmullRomCurve3[];
  boundingBox: THREE.Box3;
  cameraPosition: THREE.Vector3;
  cameraTarget: THREE.Vector3;
}

export function resolveLayoutMode(width: number, height: number): LayoutMode {
  const aspect = width / Math.max(height, 1);
  if (aspect >= 1.35) return 'desktop_arc';
  if (aspect >= 0.85) return 'tablet_serpentine';
  return 'mobile_zigzag';
}

export function computeWorldLayout(
  width: number,
  height: number,
  fovDeg = 38
): WorldLayoutSolution {
  const aspect = width / Math.max(height, 1);
  const mode = resolveLayoutMode(width, height);

  const slots: StationSlotLayout[] = [];

  if (mode === 'desktop_arc') {
    // 6 estações em arco panorâmico suave (todas perfeitamente visíveis lado a lado)
    const spacingX = 4.35;
    const startX = -((5 * spacingX) / 2);
    for (let i = 0; i < 6; i++) {
      const t = (i / 5) * 2 - 1; // -1 .. +1
      const x = startX + i * spacingX;
      const z = Math.pow(t, 2) * 1.45 - 0.5;
      slots.push({
        index: i,
        position: new THREE.Vector3(x, 0, z),
        facingYaw: -t * 0.14,
      });
    }
  } else if (mode === 'tablet_serpentine') {
    // Serpentina em S (2 linhas x 3 estações)
    const coords: Array<[number, number]> = [
      [-4.6, -2.9],
      [0.0, -2.9],
      [4.6, -2.9],
      [4.6, 2.9],
      [0.0, 2.9],
      [-4.6, 2.9],
    ];
    coords.forEach(([x, z], i) => {
      slots.push({
        index: i,
        position: new THREE.Vector3(x, 0, z),
        facingYaw: 0,
      });
    });
  } else {
    // Mobile Portrait: Zig-Zag Vertical (3 linhas x 2 colunas)
    const coords: Array<[number, number]> = [
      [-2.55, -5.2],
      [2.55, -5.2],
      [2.55, 0.0],
      [-2.55, 0.0],
      [-2.55, 5.2],
      [2.55, 5.2],
    ];
    coords.forEach(([x, z], i) => {
      slots.push({
        index: i,
        position: new THREE.Vector3(x, 0, z),
        facingYaw: 0,
      });
    });
  }

  // Gera curvas suaves de esteira conectando i -> i+1
  const conveyorCurves: THREE.CatmullRomCurve3[] = [];
  for (let i = 0; i < slots.length - 1; i++) {
    const a = slots[i].position.clone();
    const b = slots[i + 1].position.clone();
    const mid = a.clone().lerp(b, 0.5);
    const sameRow = Math.abs(a.z - b.z) < 0.8;

    if (sameRow) {
      const p1 = a.clone().lerp(b, 0.25);
      const p2 = a.clone().lerp(b, 0.75);
      p1.y = 0.22;
      p2.y = 0.22;
      a.y = 0.22;
      b.y = 0.22;
      conveyorCurves.push(new THREE.CatmullRomCurve3([a, p1, mid.setY(0.22), p2, b]));
    } else {
      // Curva lateral suave entre linhas (serpentina / zig-zag)
      const sideSign = a.x >= 0 ? 1 : -1;
      const bow = new THREE.Vector3(a.x + sideSign * 1.15, 0.22, mid.z);
      a.y = 0.22;
      b.y = 0.22;
      conveyorCurves.push(new THREE.CatmullRomCurve3([a, bow, b]));
    }
  }

  // Calcula bounding box completo (incluindo largura das bases + altura máxima nível 4 + folga p/ HUD)
  const boundingBox = new THREE.Box3();
  const padRadius = 2.05;
  for (const s of slots) {
    boundingBox.expandByPoint(new THREE.Vector3(s.position.x - padRadius, -0.3, s.position.z - padRadius));
    boundingBox.expandByPoint(new THREE.Vector3(s.position.x + padRadius, 3.6, s.position.z + padRadius));
  }

  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  boundingBox.getCenter(center);
  boundingBox.getSize(size);

  // Elevação e ângulo isométrico adaptativo
  const pitchRad = mode === 'mobile_zigzag' ? THREE.MathUtils.degToRad(50) : mode === 'tablet_serpentine' ? THREE.MathUtils.degToRad(44) : THREE.MathUtils.degToRad(34);
  const yawRad = mode === 'desktop_arc' ? 0 : 0;

  const viewDir = new THREE.Vector3(
    Math.sin(yawRad) * Math.cos(pitchRad),
    Math.sin(pitchRad),
    Math.cos(yawRad) * Math.cos(pitchRad)
  ).normalize();

  // Projeção exata dos 8 cantos da Box3 no espaço da câmera para garantir 0 corte
  const vFov = THREE.MathUtils.degToRad(fovDeg);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), viewDir).normalize();
  const up = new THREE.Vector3().crossVectors(viewDir, right).normalize();

  const corners = [
    new THREE.Vector3(boundingBox.min.x, boundingBox.min.y, boundingBox.min.z),
    new THREE.Vector3(boundingBox.min.x, boundingBox.min.y, boundingBox.max.z),
    new THREE.Vector3(boundingBox.min.x, boundingBox.max.y, boundingBox.min.z),
    new THREE.Vector3(boundingBox.min.x, boundingBox.max.y, boundingBox.max.z),
    new THREE.Vector3(boundingBox.max.x, boundingBox.min.y, boundingBox.min.z),
    new THREE.Vector3(boundingBox.max.x, boundingBox.min.y, boundingBox.max.z),
    new THREE.Vector3(boundingBox.max.x, boundingBox.max.y, boundingBox.min.z),
    new THREE.Vector3(boundingBox.max.x, boundingBox.max.y, boundingBox.max.z),
  ];

  let maxHalfW = 0;
  let maxHalfH = 0;
  let maxDepth = 0;

  for (const c of corners) {
    const rel = c.clone().sub(center);
    maxHalfW = Math.max(maxHalfW, Math.abs(rel.dot(right)));
    maxHalfH = Math.max(maxHalfH, Math.abs(rel.dot(up)));
    maxDepth = Math.max(maxDepth, Math.abs(rel.dot(viewDir)));
  }

  const paddingFactor = mode === 'mobile_zigzag' ? 1.24 : 1.18;
  const distH = (maxHalfW * paddingFactor) / Math.tan(hFov / 2);
  const distV = (maxHalfH * paddingFactor) / Math.tan(vFov / 2);
  const distance = Math.max(distH, distV) + maxDepth * 0.65;

  const cameraTarget = center.clone().add(new THREE.Vector3(0, 0.35, 0));
  const cameraPosition = cameraTarget.clone().addScaledVector(viewDir, distance);

  return {
    mode,
    slots,
    conveyorCurves,
    boundingBox,
    cameraPosition,
    cameraTarget,
  };
}
