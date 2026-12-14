import * as THREE from 'three';
import type { AgentStationId, Pipeline3DTelemetry } from '../types';
import type { WorldLayoutSolution } from './responsiveLayout';

export interface AgentStationHandle {
  id: AgentStationId;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  hoverOffsetY: number;
  labelHeight: number;
}

export interface WorldAgentsController {
  group: THREE.Group;
  stations: AgentStationHandle[];
  applyLayout: (layout: WorldLayoutSolution) => void;
  syncTelemetry: (telemetry: Pipeline3DTelemetry, isDark: boolean) => void;
  update: (
    dt: number,
    elapsed: number,
    hoveredId: string | null,
    selectedId: string | null,
    isAiActive: boolean
  ) => void;
  dispose: () => void;
}

const AGENT_ORDER: AgentStationId[] = [
  'agent_taxonomy',
  'agent_brands',
  'agent_architect',
  'agent_bestsellers',
  'agent_executors',
  'agent_validator',
];

const AGENT_COLORS: Record<AgentStationId, number> = {
  agent_taxonomy: 0x38bdf8, // Ciano
  agent_brands: 0xf43f5e, // Rosa Rubi
  agent_architect: 0xa855f7, // Violeta Neural
  agent_bestsellers: 0xf59e0b, // Âmbar Ouro
  agent_executors: 0xef4444, // Vermelho Rubi Ativo
  agent_validator: 0x10b981, // Esmeralda Validação
};

export function createWorldAgentsScene(): WorldAgentsController {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const pedestalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111116,
      roughness: 0.38,
      metalness: 0.55,
    })
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.3,
      metalness: 0.6,
    })
  );
  const conduitMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x9b111e,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.4,
    })
  );

  const sharedHitGeo = track(new THREE.CylinderGeometry(1.72, 1.72, 3.0, 16));
  const sharedHitMat = track(
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );

  const stations: AgentStationHandle[] = [];
  const glowRings = new Map<AgentStationId, THREE.Mesh>();

  // Referências de esculturas animadas por agente
  let a1Cube: THREE.Mesh | null = null;
  let a1ScanRing: THREE.Mesh | null = null;
  let a2Orbit: THREE.Group | null = null;
  let a3Tree: THREE.Group | null = null;
  let a4Crown: THREE.Mesh | null = null;
  let a4Ring1: THREE.Mesh | null = null;
  let a4Ring2: THREE.Mesh | null = null;
  let a5RotorIndividual: THREE.Mesh | null = null;
  let a5RotorStrategic: THREE.Mesh | null = null;
  let a5RotorQueue: THREE.Mesh | null = null;
  let a5QueueMat: THREE.MeshStandardMaterial | null = null;
  let a6ScanBeam: THREE.Mesh | null = null;
  let a6WarpRing: THREE.Mesh | null = null;

  for (const id of AGENT_ORDER) {
    const accent = AGENT_COLORS[id];
    const root = new THREE.Group();

    const hitMesh = new THREE.Mesh(sharedHitGeo, sharedHitMat);
    hitMesh.position.y = 1.4;
    hitMesh.userData = { stationId: id, world: 'agents' };
    root.add(hitMesh);

    // Pedestal hexagonal sci-fi com anel luminoso
    const baseGeo = track(new THREE.CylinderGeometry(1.38, 1.56, 0.26, 6));
    const baseMesh = new THREE.Mesh(baseGeo, pedestalMat);
    baseMesh.position.y = 0.13;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    root.add(baseMesh);

    const innerGeo = track(new THREE.CylinderGeometry(1.08, 1.15, 0.08, 6));
    const innerMesh = new THREE.Mesh(innerGeo, trimMat);
    innerMesh.position.y = 0.29;
    root.add(innerMesh);

    const ringGeo = track(new THREE.RingGeometry(1.5, 1.66, 48));
    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: accent,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.4,
      })
    );
    const selRing = new THREE.Mesh(ringGeo, ringMat);
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.y = 0.03;
    glowRings.set(id, selRing);
    root.add(selRing);

    const accentMat = track(
      new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.78,
        roughness: 0.2,
        metalness: 0.55,
      })
    );

    if (id === 'agent_taxonomy') {
      // A1: Cubo de dados + anel scanner subindo e descendo
      const cubeGeo = track(new THREE.BoxGeometry(0.76, 0.76, 0.76));
      a1Cube = new THREE.Mesh(cubeGeo, accentMat);
      a1Cube.position.y = 1.32;
      a1Cube.castShadow = true;
      root.add(a1Cube);

      const scanGeo = track(new THREE.TorusGeometry(0.84, 0.038, 12, 36));
      const scanMat = track(
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 })
      );
      a1ScanRing = new THREE.Mesh(scanGeo, scanMat);
      a1ScanRing.rotation.x = Math.PI / 2;
      a1ScanRing.position.y = 1.32;
      root.add(a1ScanRing);
    } else if (id === 'agent_brands') {
      // A2: Núcleo central + 5 medalhões orbitando representando marcas sincronizadas
      const hubGeo = track(new THREE.CylinderGeometry(0.32, 0.44, 1.15, 16));
      const hub = new THREE.Mesh(hubGeo, accentMat);
      hub.position.y = 0.92;
      hub.castShadow = true;
      root.add(hub);

      a2Orbit = new THREE.Group();
      a2Orbit.position.y = 1.45;
      const medGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 16));
      const medMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: accent,
          emissiveIntensity: 0.45,
          roughness: 0.2,
          metalness: 0.4,
        })
      );
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const med = new THREE.Mesh(medGeo, medMat);
        med.rotation.x = Math.PI / 2;
        med.rotation.z = ang;
        med.position.set(Math.cos(ang) * 0.92, Math.sin(ang * 2) * 0.16, Math.sin(ang) * 0.92);
        a2Orbit.add(med);
      }
      root.add(a2Orbit);
    } else if (id === 'agent_architect') {
      // A3: Árvore holográfica 4 níveis em pirâmide giratória
      a3Tree = new THREE.Group();
      a3Tree.position.y = 0.55;
      const nodeGeo = track(new THREE.OctahedronGeometry(0.16, 0));
      const apex = new THREE.Mesh(nodeGeo, accentMat);
      apex.position.set(0, 1.55, 0);
      apex.scale.setScalar(1.35);
      a3Tree.add(apex);

      const midMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xe9d5ff,
          emissive: accent,
          emissiveIntensity: 0.65,
        })
      );
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const mid = new THREE.Mesh(nodeGeo, midMat);
        mid.position.set(Math.cos(ang) * 0.58, 0.95, Math.sin(ang) * 0.58);
        a3Tree.add(mid);
      }
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(nodeGeo, accentMat);
        leaf.scale.setScalar(0.72);
        leaf.position.set(Math.cos(ang) * 0.92, 0.35, Math.sin(ang) * 0.92);
        a3Tree.add(leaf);
      }
      root.add(a3Tree);
    } else if (id === 'agent_bestsellers') {
      // A4: Estrela / Octaedro Best-Seller flutuante com anéis duplos
      const crownGeo = track(new THREE.OctahedronGeometry(0.48, 0));
      a4Crown = new THREE.Mesh(crownGeo, accentMat);
      a4Crown.position.y = 1.45;
      a4Crown.castShadow = true;
      root.add(a4Crown);

      const r1Geo = track(new THREE.TorusGeometry(0.84, 0.032, 12, 36));
      a4Ring1 = new THREE.Mesh(r1Geo, accentMat);
      a4Ring1.position.y = 1.45;
      root.add(a4Ring1);

      const r2Geo = track(new THREE.TorusGeometry(0.66, 0.025, 10, 32));
      const r2Mat = track(
        new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.7 })
      );
      a4Ring2 = new THREE.Mesh(r2Geo, r2Mat);
      a4Ring2.position.y = 1.45;
      root.add(a4Ring2);
    } else if (id === 'agent_executors') {
      // A5: 3 Turbinas Paralelas (Individual | Estratégico | Fila Automática Servidor)
      const bridgeGeo = track(new THREE.BoxGeometry(2.15, 0.24, 0.85));
      const bridge = new THREE.Mesh(bridgeGeo, trimMat);
      bridge.position.y = 0.48;
      root.add(bridge);

      const rotorGeo = track(new THREE.TorusKnotGeometry(0.24, 0.075, 48, 8, 2, 3));
      const indMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xe4e4e7,
          emissive: 0x71717a,
          emissiveIntensity: 0.4,
          roughness: 0.25,
        })
      );
      const stratMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 0.7,
          roughness: 0.2,
        })
      );
      a5QueueMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xff3b4d,
          emissive: 0x9b111e,
          emissiveIntensity: 1.0,
          roughness: 0.15,
          metalness: 0.5,
        })
      );

      a5RotorIndividual = new THREE.Mesh(rotorGeo, indMat);
      a5RotorIndividual.position.set(-0.74, 1.32, 0);
      a5RotorStrategic = new THREE.Mesh(rotorGeo, stratMat);
      a5RotorStrategic.position.set(0, 1.48, 0);
      a5RotorQueue = new THREE.Mesh(rotorGeo, a5QueueMat);
      a5RotorQueue.position.set(0.74, 1.32, 0);
      a5RotorQueue.scale.setScalar(1.15);

      root.add(a5RotorIndividual, a5RotorStrategic, a5RotorQueue);
    } else if (id === 'agent_validator') {
      // A6: Pórtico Laser de Validação + Anel Warp de Saída para o Mundo 1
      const archGeo = track(new THREE.TorusGeometry(0.95, 0.09, 14, 36, Math.PI));
      const arch = new THREE.Mesh(archGeo, accentMat);
      arch.position.y = 0.45;
      root.add(arch);

      const beamGeo = track(new THREE.BoxGeometry(1.68, 0.05, 0.06));
      const beamMat = track(
        new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.85 })
      );
      a6ScanBeam = new THREE.Mesh(beamGeo, beamMat);
      a6ScanBeam.position.y = 1.0;
      root.add(a6ScanBeam);

      const warpGeo = track(new THREE.TorusGeometry(0.55, 0.04, 12, 32));
      const warpMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 1.1,
        })
      );
      a6WarpRing = new THREE.Mesh(warpGeo, warpMat);
      a6WarpRing.position.set(0, 1.28, 0.18);
      root.add(a6WarpRing);
    }

    group.add(root);
    stations.push({ id, root, hitMesh, hoverOffsetY: 0, labelHeight: 2.7 });
  }

  // Condutos neurais entre agentes + esferas de dados trafegando
  const conduitsGroup = new THREE.Group();
  group.add(conduitsGroup);
  let conduitDisposables: Array<{ dispose: () => void }> = [];
  let activeCurves: THREE.CatmullRomCurve3[] = [];

  interface DataPulse {
    mesh: THREE.Mesh;
    curveIndex: number;
    t: number;
    speed: number;
  }
  const pulses: DataPulse[] = [];

  const clearConduits = () => {
    while (conduitsGroup.children.length > 0) {
      conduitsGroup.remove(conduitsGroup.children[0]);
    }
    conduitDisposables.forEach((d) => d.dispose());
    conduitDisposables = [];
    pulses.length = 0;
  };

  const applyLayout = (layout: WorldLayoutSolution) => {
    stations.forEach((st, idx) => {
      const slot = layout.slots[idx];
      if (!slot) return;
      st.root.position.copy(slot.position);
      st.root.rotation.y = slot.facingYaw;
    });

    clearConduits();
    activeCurves = layout.conveyorCurves;

    const pulseGeo = new THREE.SphereGeometry(0.12, 12, 12);
    const pulseMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.2,
    });
    conduitDisposables.push(pulseGeo, pulseMat);

    layout.conveyorCurves.forEach((curve, curveIndex) => {
      const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.055, 8, false);
      const tubeMesh = new THREE.Mesh(tubeGeo, conduitMat);
      conduitsGroup.add(tubeMesh);
      conduitDisposables.push(tubeGeo);

      for (let p = 0; p < 3; p++) {
        const mesh = new THREE.Mesh(pulseGeo, pulseMat);
        conduitsGroup.add(mesh);
        pulses.push({
          mesh,
          curveIndex,
          t: p / 3,
          speed: 0.24 + (curveIndex % 2) * 0.04,
        });
      }
    });
  };

  // Estrelas neurais ambiente do sub-universo
  const starCount = 110;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 32;
    starPos[i * 3 + 1] = 0.4 + Math.random() * 6.5;
    starPos[i * 3 + 2] = (Math.random() - 0.5) * 18;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = track(
    new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.075,
      transparent: true,
      opacity: 0.45,
    })
  );
  const neuralStars = new THREE.Points(starGeo, starMat);
  group.add(neuralStars);

  const syncTelemetry = (_telemetry: Pipeline3DTelemetry, isDark: boolean) => {
    pedestalMat.color.setHex(isDark ? 0x111116 : 0xf4f4f5);
    trimMat.color.setHex(isDark ? 0x27272a : 0xe4e4e7);
    starMat.opacity = isDark ? 0.45 : 0.25;
  };

  const tmpVec = new THREE.Vector3();

  const update = (
    dt: number,
    elapsed: number,
    hoveredId: string | null,
    selectedId: string | null,
    isAiActive: boolean
  ) => {
    const turbo = isAiActive ? 2.6 : 1.0;

    if (a1Cube) {
      a1Cube.rotation.y += dt * 0.8;
      a1Cube.rotation.x += dt * 0.35;
      a1Cube.position.y = 1.32 + Math.sin(elapsed * 2.2) * 0.08;
    }
    if (a1ScanRing) {
      a1ScanRing.position.y = 1.32 + Math.sin(elapsed * 3.4) * 0.42;
      a1ScanRing.rotation.z = elapsed * 1.1;
    }
    if (a2Orbit) {
      a2Orbit.rotation.y += dt * 1.05;
    }
    if (a3Tree) {
      a3Tree.rotation.y += dt * 0.72;
    }
    if (a4Crown) {
      a4Crown.rotation.y += dt * 1.1;
      a4Crown.position.y = 1.45 + Math.sin(elapsed * 2.6) * 0.1;
    }
    if (a4Ring1) {
      a4Ring1.rotation.x = elapsed * 0.9;
      a4Ring1.rotation.y = elapsed * 0.6;
    }
    if (a4Ring2) {
      a4Ring2.rotation.y = -elapsed * 1.2;
      a4Ring2.rotation.z = elapsed * 0.7;
    }
    if (a5RotorIndividual) {
      a5RotorIndividual.rotation.y += dt * 1.1;
      a5RotorIndividual.rotation.x += dt * 0.4;
    }
    if (a5RotorStrategic) {
      a5RotorStrategic.rotation.y -= dt * 1.5;
      a5RotorStrategic.rotation.z += dt * 0.6;
    }
    if (a5RotorQueue) {
      a5RotorQueue.rotation.y += dt * 2.1 * turbo;
      a5RotorQueue.rotation.x += dt * 1.2 * turbo;
    }
    if (a5QueueMat) {
      a5QueueMat.emissiveIntensity = isAiActive
        ? 1.25 + Math.sin(elapsed * 8) * 0.45
        : 0.85;
    }
    if (a6ScanBeam) {
      a6ScanBeam.position.y = 0.68 + ((Math.sin(elapsed * 3.8) + 1) / 2) * 0.82;
    }
    if (a6WarpRing) {
      a6WarpRing.rotation.z -= dt * 1.6 * turbo;
      const sc = 1 + Math.sin(elapsed * 3.2) * 0.08;
      a6WarpRing.scale.setScalar(sc);
    }

    for (const st of stations) {
      const isHovered = hoveredId === st.id;
      const isSelected = selectedId === st.id;
      const targetY = isHovered || isSelected ? 0.18 : 0;
      st.hoverOffsetY += (targetY - st.hoverOffsetY) * Math.min(1, dt * 10);
      st.root.position.y = st.hoverOffsetY;

      const ring = glowRings.get(st.id);
      if (ring) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        const targetOp = isSelected ? 0.95 : isHovered ? 0.75 : 0.32;
        mat.opacity += (targetOp - mat.opacity) * Math.min(1, dt * 10);
        const s = isHovered || isSelected ? 1.08 : 1.0;
        ring.scale.lerp(tmpVec.set(s, s, 1), Math.min(1, dt * 10));
      }
    }

    for (const pulse of pulses) {
      const curve = activeCurves[pulse.curveIndex];
      if (!curve) continue;
      pulse.t = (pulse.t + dt * pulse.speed * turbo) % 1;
      curve.getPointAt(pulse.t, tmpVec);
      pulse.mesh.position.set(tmpVec.x, tmpVec.y + 0.08, tmpVec.z);
    }

    neuralStars.rotation.y = -elapsed * 0.04;
  };

  const dispose = () => {
    clearConduits();
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    stations,
    applyLayout,
    syncTelemetry,
    update,
    dispose,
  };
}
