import * as THREE from 'three';
import type { MacroStationId, Pipeline3DTelemetry } from '../types';
import { createCrateInstancedStack, type CrateInstancedStack } from './crateStackBuilder';
import type { WorldLayoutSolution } from './responsiveLayout';

export interface InteractiveStationHandle {
  id: MacroStationId;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  hoverOffsetY: number;
  labelHeight: number;
}

export interface WorldMacroController {
  group: THREE.Group;
  stations: InteractiveStationHandle[];
  applyLayout: (layout: WorldLayoutSolution) => void;
  syncTelemetry: (telemetry: Pipeline3DTelemetry, isDark: boolean) => void;
  update: (
    dt: number,
    elapsed: number,
    hoveredId: string | null,
    selectedId: string | null,
    isAiActive: boolean
  ) => void;
  getPortalWorldPosition: () => THREE.Vector3;
  dispose: () => void;
}

const MACRO_ORDER: MacroStationId[] = [
  'entry_ai',
  'depot_pending',
  'depot_analyzed',
  'depot_published',
  'depot_available',
  'exit_storefront',
];

const DEPOT_ACCENTS: Record<
  'depot_pending' | 'depot_analyzed' | 'depot_published' | 'depot_available',
  number
> = {
  depot_pending: 0xf59e0b,
  depot_analyzed: 0xe11d48,
  depot_published: 0x10b981,
  depot_available: 0x0ea5e9,
};

export function createWorldMacroScene(): WorldMacroController {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  // Materiais base compartilhados (atualizados no toggle Dark/Light)
  const padDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.48,
      metalness: 0.35,
    })
  );
  const padTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.35,
      metalness: 0.5,
    })
  );
  const railMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3f3f46,
      roughness: 0.4,
      metalness: 0.65,
    })
  );
  const beltSpineMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9b111e,
      emissive: 0x9b111e,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.3,
    })
  );

  // Referências animáveis
  const stations: InteractiveStationHandle[] = [];
  const glowRings = new Map<MacroStationId, THREE.Mesh>();
  const depotStacks = new Map<
    'depot_pending' | 'depot_analyzed' | 'depot_published' | 'depot_available',
    { stack: CrateInstancedStack; beaconMat: THREE.MeshStandardMaterial; pillarMesh: THREE.Mesh }
  >();

  // Portal de Entrada (Motor de IA) refs
  let portalCore: THREE.Mesh | null = null;
  let portalRing1: THREE.Mesh | null = null;
  let portalRing2: THREE.Mesh | null = null;
  let portalRing3: THREE.Mesh | null = null;
  let portalOrbitGroup: THREE.Group | null = null;
  let portalHaloMat: THREE.MeshBasicMaterial | null = null;

  // Portal de Saída (Site Oficial) refs
  let exitShowcaseCard: THREE.Mesh | null = null;
  let exitHaloRing: THREE.Mesh | null = null;
  let exitParticles: THREE.Points | null = null;

  // Hitbox invisível generosa para cliques fáceis inclusive no mobile
  const sharedHitGeo = track(new THREE.CylinderGeometry(1.75, 1.75, 3.0, 16));
  const sharedHitMat = track(
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );

  const createSelectionRing = (accentHex: number) => {
    const geo = track(new THREE.RingGeometry(1.58, 1.74, 48));
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: accentHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.35,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.03;
    return mesh;
  };

  for (const id of MACRO_ORDER) {
    const root = new THREE.Group();
    const hitMesh = new THREE.Mesh(sharedHitGeo, sharedHitMat);
    hitMesh.position.y = 1.4;
    hitMesh.userData = { stationId: id, world: 'macro' };
    root.add(hitMesh);

    let labelHeight = 2.6;

    if (id === 'entry_ai') {
      // 01. PORTA DE ENTRADA — MOTOR DE IA (REATOR PORTAL RUBI)
      const baseGeo = track(new THREE.CylinderGeometry(1.45, 1.68, 0.34, 8));
      const baseMesh = new THREE.Mesh(baseGeo, padDarkMat);
      baseMesh.position.y = 0.17;
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      root.add(baseMesh);

      const wellGeo = track(new THREE.CylinderGeometry(1.12, 1.12, 0.06, 24));
      const wellMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x9b111e,
          emissive: 0xef4444,
          emissiveIntensity: 0.75,
          roughness: 0.2,
          metalness: 0.5,
        })
      );
      const wellMesh = new THREE.Mesh(wellGeo, wellMat);
      wellMesh.position.y = 0.35;
      root.add(wellMesh);

      // Anéis orbitais contra-rotativos
      const r1Geo = track(new THREE.TorusGeometry(0.96, 0.055, 16, 48));
      const r1Mat = track(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0x9b111e,
          emissiveIntensity: 0.9,
          metalness: 0.7,
          roughness: 0.2,
        })
      );
      portalRing1 = new THREE.Mesh(r1Geo, r1Mat);
      portalRing1.position.y = 1.55;
      root.add(portalRing1);

      const r2Geo = track(new THREE.TorusGeometry(0.74, 0.04, 14, 40));
      const r2Mat = track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfca5a5,
          emissiveIntensity: 0.75,
          metalness: 0.6,
          roughness: 0.2,
        })
      );
      portalRing2 = new THREE.Mesh(r2Geo, r2Mat);
      portalRing2.position.y = 1.55;
      root.add(portalRing2);

      const r3Geo = track(new THREE.TorusGeometry(1.22, 0.025, 12, 48));
      const r3Mat = track(
        new THREE.MeshBasicMaterial({
          color: 0xff4d5e,
          transparent: true,
          opacity: 0.55,
        })
      );
      portalRing3 = new THREE.Mesh(r3Geo, r3Mat);
      portalRing3.position.y = 1.55;
      portalRing3.rotation.x = Math.PI / 2;
      root.add(portalRing3);

      // Núcleo cristalino flutuante (Icosaedro)
      const coreGeo = track(new THREE.IcosahedronGeometry(0.42, 0));
      const coreMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xff3b4d,
          emissive: 0x9b111e,
          emissiveIntensity: 1.25,
          roughness: 0.15,
          metalness: 0.6,
          flatShading: true,
        })
      );
      portalCore = new THREE.Mesh(coreGeo, coreMat);
      portalCore.position.y = 1.55;
      portalCore.castShadow = true;
      root.add(portalCore);

      // Satélites orbitando o núcleo
      portalOrbitGroup = new THREE.Group();
      portalOrbitGroup.position.y = 1.55;
      const satGeo = track(new THREE.OctahedronGeometry(0.1, 0));
      const satMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xef4444,
          emissiveIntensity: 0.9,
        })
      );
      for (let s = 0; s < 4; s++) {
        const angle = (s / 4) * Math.PI * 2;
        const sat = new THREE.Mesh(satGeo, satMat);
        sat.position.set(Math.cos(angle) * 1.18, (s % 2 === 0 ? 1 : -1) * 0.18, Math.sin(angle) * 1.18);
        portalOrbitGroup.add(sat);
      }
      root.add(portalOrbitGroup);

      // Halo translúcido de convite para clique
      const haloGeo = track(new THREE.RingGeometry(1.28, 1.52, 40));
      portalHaloMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.32,
        })
      );
      const halo = new THREE.Mesh(haloGeo, portalHaloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.37;
      root.add(halo);

      const selRing = createSelectionRing(0xef4444);
      glowRings.set(id, selRing);
      root.add(selRing);
      labelHeight = 2.95;
    } else if (id === 'exit_storefront') {
      // 06. PORTA DE SAÍDA — SITE OFICIAL INCOMTEC
      const baseGeo = track(new THREE.BoxGeometry(2.75, 0.32, 2.55));
      const baseMesh = new THREE.Mesh(baseGeo, padDarkMat);
      baseMesh.position.y = 0.16;
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      root.add(baseMesh);

      // Pilares arquitetônicos duplos (Branco & Rubi)
      const pillarGeo = track(new THREE.BoxGeometry(0.24, 2.25, 0.28));
      const pillarMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xf4f4f5,
          roughness: 0.25,
          metalness: 0.3,
        })
      );
      const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
      leftPillar.position.set(-1.02, 1.32, 0);
      leftPillar.castShadow = true;
      const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
      rightPillar.position.set(1.02, 1.32, 0);
      rightPillar.castShadow = true;

      const archGeo = track(new THREE.BoxGeometry(2.38, 0.24, 0.34));
      const archMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x9b111e,
          emissive: 0x9b111e,
          emissiveIntensity: 0.6,
          roughness: 0.25,
          metalness: 0.45,
        })
      );
      const arch = new THREE.Mesh(archGeo, archMat);
      arch.position.set(0, 2.48, 0);
      arch.castShadow = true;
      root.add(leftPillar, rightPillar, arch);

      // Vitrine holográfica translúcida no centro do arco
      const glassGeo = track(new THREE.PlaneGeometry(1.75, 1.95));
      const glassMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          roughness: 0.1,
        })
      );
      const glassPane = new THREE.Mesh(glassGeo, glassMat);
      glassPane.position.set(0, 1.35, 0);
      root.add(glassPane);

      // Card holográfico giratório representando o e-commerce ativo
      const cardGeo = track(new THREE.BoxGeometry(0.95, 0.62, 0.08));
      const cardMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0x10b981,
          emissiveIntensity: 0.45,
          roughness: 0.15,
          metalness: 0.3,
        })
      );
      exitShowcaseCard = new THREE.Mesh(cardGeo, cardMat);
      exitShowcaseCard.position.set(0, 1.45, 0.08);
      root.add(exitShowcaseCard);

      const exitRingGeo = track(new THREE.TorusGeometry(0.66, 0.03, 12, 36));
      const exitRingMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.55,
        })
      );
      exitHaloRing = new THREE.Mesh(exitRingGeo, exitRingMat);
      exitHaloRing.position.set(0, 1.45, 0.04);
      root.add(exitHaloRing);

      // Fonte celebratória de partículas subindo no portal de saída
      const pCount = 24;
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pPos[i * 3] = (Math.random() - 0.5) * 1.6;
        pPos[i * 3 + 1] = 0.4 + Math.random() * 2.2;
        pPos[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
      }
      const pGeo = track(new THREE.BufferGeometry());
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const pMat = track(
        new THREE.PointsMaterial({
          color: 0x34d399,
          size: 0.085,
          transparent: true,
          opacity: 0.8,
        })
      );
      exitParticles = new THREE.Points(pGeo, pMat);
      root.add(exitParticles);

      const selRing = createSelectionRing(0x10b981);
      glowRings.set(id, selRing);
      root.add(selRing);
      labelHeight = 2.95;
    } else {
      // 02 a 05. OS 4 DEPÓSITOS INDUSTRIAIS COM EMPILHAMENTO DE CAIXINHAS
      const accentHex = DEPOT_ACCENTS[id];

      // Base chanfrada de depósito (2 camadas)
      const lowerPadGeo = track(new THREE.BoxGeometry(2.75, 0.22, 2.75));
      const lowerPad = new THREE.Mesh(lowerPadGeo, padDarkMat);
      lowerPad.position.y = 0.11;
      lowerPad.castShadow = true;
      lowerPad.receiveShadow = true;
      root.add(lowerPad);

      const upperPadGeo = track(new THREE.BoxGeometry(2.42, 0.12, 2.42));
      const upperPad = new THREE.Mesh(upperPadGeo, padTrimMat);
      upperPad.position.y = 0.28;
      upperPad.receiveShadow = true;
      root.add(upperPad);

      // 4 balizadores luminosos nos cantos do depósito
      const bollardGeo = track(new THREE.CylinderGeometry(0.055, 0.07, 0.46, 10));
      const tipGeo = track(new THREE.SphereGeometry(0.065, 10, 10));
      const beaconMat = track(
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.85,
          roughness: 0.2,
        })
      );

      const corners: Array<[number, number]> = [
        [-1.18, -1.18],
        [1.18, -1.18],
        [-1.18, 1.18],
        [1.18, 1.18],
      ];
      for (const [cx, cz] of corners) {
        const b = new THREE.Mesh(bollardGeo, railMat);
        b.position.set(cx, 0.44, cz);
        const tip = new THREE.Mesh(tipGeo, beaconMat);
        tip.position.set(cx, 0.7, cz);
        root.add(b, tip);
      }

      // Coluna lateral vertical de medição de volume (cresce com o nível de empilhamento!)
      const pillarGeo = track(new THREE.BoxGeometry(0.12, 1.0, 0.12));
      const pillarMesh = new THREE.Mesh(pillarGeo, beaconMat);
      pillarMesh.position.set(-1.28, 0.5, -1.28);
      root.add(pillarMesh);

      // InstancedMesh das caixinhas (4 níveis)
      const stack = createCrateInstancedStack(MACRO_ORDER.indexOf(id) * 100);
      root.add(stack.group);
      depotStacks.set(id, { stack, beaconMat, pillarMesh });

      const selRing = createSelectionRing(accentHex);
      glowRings.set(id, selRing);
      root.add(selRing);
      labelHeight = 2.4;
    }

    group.add(root);
    stations.push({ id, root, hitMesh, hoverOffsetY: 0, labelHeight });
  }

  // Grupo dinâmico das esteiras + pacotes deslizantes
  const conveyorsGroup = new THREE.Group();
  group.add(conveyorsGroup);
  let conveyorDisposables: Array<{ dispose: () => void }> = [];
  let activeCurves: THREE.CatmullRomCurve3[] = [];

  interface RollingPacket {
    mesh: THREE.Mesh;
    curveIndex: number;
    t: number;
    speed: number;
  }
  const rollingPackets: RollingPacket[] = [];

  const clearConveyors = () => {
    while (conveyorsGroup.children.length > 0) {
      conveyorsGroup.remove(conveyorsGroup.children[0]);
    }
    conveyorDisposables.forEach((d) => d.dispose());
    conveyorDisposables = [];
    rollingPackets.length = 0;
  };

  const applyLayout = (layout: WorldLayoutSolution) => {
    stations.forEach((st, idx) => {
      const slot = layout.slots[idx];
      if (!slot) return;
      st.root.position.copy(slot.position);
      st.root.rotation.y = slot.facingYaw;
    });

    clearConveyors();
    activeCurves = layout.conveyorCurves;

    const pktGeo = new THREE.BoxGeometry(0.28, 0.2, 0.28);
    const pktMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xef4444,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.35,
    });
    conveyorDisposables.push(pktGeo, pktMat);

    layout.conveyorCurves.forEach((curve, curveIndex) => {
      // Trilho central luminoso da esteira
      const spineGeo = new THREE.TubeGeometry(curve, 28, 0.085, 8, false);
      const spineMesh = new THREE.Mesh(spineGeo, beltSpineMat);
      spineMesh.receiveShadow = true;
      conveyorsGroup.add(spineMesh);
      conveyorDisposables.push(spineGeo);

      // Base mais larga da esteira
      const deckGeo = new THREE.TubeGeometry(curve, 28, 0.2, 6, false);
      const deckMesh = new THREE.Mesh(deckGeo, railMat);
      deckMesh.position.y = -0.08;
      deckMesh.scale.set(1, 0.32, 1);
      deckMesh.receiveShadow = true;
      conveyorsGroup.add(deckMesh);
      conveyorDisposables.push(deckGeo);

      // 3 caixinhas luminosas percorrendo cada trecho de esteira
      const packetsPerSegment = 3;
      for (let p = 0; p < packetsPerSegment; p++) {
        const mesh = new THREE.Mesh(pktGeo, pktMat);
        mesh.castShadow = true;
        conveyorsGroup.add(mesh);
        rollingPackets.push({
          mesh,
          curveIndex,
          t: p / packetsPerSegment,
          speed: 0.14 + (curveIndex % 2) * 0.02,
        });
      }
    });
  };

  // Partículas atmosféricas suaves pairando sobre o universo
  const dustCount = 90;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 30;
    dustPos[i * 3 + 1] = 0.6 + Math.random() * 5.5;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 16;
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = track(
    new THREE.PointsMaterial({
      color: 0xef4444,
      size: 0.07,
      transparent: true,
      opacity: 0.4,
    })
  );
  const ambientDust = new THREE.Points(dustGeo, dustMat);
  group.add(ambientDust);

  const syncTelemetry = (telemetry: Pipeline3DTelemetry, isDark: boolean) => {
    padDarkMat.color.setHex(isDark ? 0x18181b : 0xf4f4f5);
    padTrimMat.color.setHex(isDark ? 0x27272a : 0xe4e4e7);
    railMat.color.setHex(isDark ? 0x3f3f46 : 0xd4d4d8);
    dustMat.opacity = isDark ? 0.42 : 0.25;

    const counts: Record<
      'depot_pending' | 'depot_analyzed' | 'depot_published' | 'depot_available',
      number
    > = {
      depot_pending: telemetry.depots.pending.length,
      depot_analyzed: telemetry.depots.analyzed.length,
      depot_published: telemetry.depots.published.length,
      depot_available: telemetry.depots.available.length,
    };

    for (const [depotId, bundle] of depotStacks.entries()) {
      const count = counts[depotId];
      const { tier, topY } = bundle.stack.setCount(count, DEPOT_ACCENTS[depotId], isDark);

      const levelScaleY =
        tier === 'very_high' ? 2.4 : tier === 'high' ? 1.8 : tier === 'medium' ? 1.2 : tier === 'low' ? 0.65 : 0.18;
      bundle.pillarMesh.scale.y = levelScaleY;
      bundle.pillarMesh.position.y = 0.25 + levelScaleY / 2;
      bundle.beaconMat.emissiveIntensity =
        tier === 'very_high' ? 1.35 : tier === 'high' ? 1.0 : tier === 'empty' ? 0.25 : 0.75;

      const st = stations.find((s) => s.id === depotId);
      if (st) {
        st.labelHeight = Math.max(1.85, topY + 0.75);
      }
    }
  };

  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  const update = (
    dt: number,
    elapsed: number,
    hoveredId: string | null,
    selectedId: string | null,
    isAiActive: boolean
  ) => {
    const speedMult = isAiActive ? 2.4 : 1.0;

    // Animação do Portal Motor de IA
    if (portalCore) {
      portalCore.rotation.y += dt * 0.9 * speedMult;
      portalCore.rotation.x += dt * 0.45 * speedMult;
      portalCore.position.y = 1.55 + Math.sin(elapsed * 2.4) * 0.12;
      const hoverBoost = hoveredId === 'entry_ai' ? 1.18 : 1.0;
      const pulse = 1 + Math.sin(elapsed * 3.5 * speedMult) * 0.06;
      portalCore.scale.setScalar(hoverBoost * pulse);
    }
    if (portalRing1) {
      portalRing1.rotation.x = elapsed * 0.75 * speedMult;
      portalRing1.rotation.y = elapsed * 0.55 * speedMult;
    }
    if (portalRing2) {
      portalRing2.rotation.y = -elapsed * 1.1 * speedMult;
      portalRing2.rotation.z = elapsed * 0.6 * speedMult;
    }
    if (portalRing3) {
      portalRing3.rotation.z = -elapsed * 0.4 * speedMult;
      portalRing3.position.y = 1.55 + Math.cos(elapsed * 2.0) * 0.08;
    }
    if (portalOrbitGroup) {
      portalOrbitGroup.rotation.y += dt * 1.25 * speedMult;
    }
    if (portalHaloMat) {
      portalHaloMat.opacity = 0.26 + Math.sin(elapsed * 3.2) * 0.12 + (hoveredId === 'entry_ai' ? 0.22 : 0);
    }

    // Animação da Porta de Saída (Site Oficial)
    if (exitShowcaseCard) {
      exitShowcaseCard.rotation.y = Math.sin(elapsed * 1.1) * 0.35;
      exitShowcaseCard.position.y = 1.45 + Math.sin(elapsed * 2.1) * 0.08;
    }
    if (exitHaloRing) {
      exitHaloRing.rotation.z = elapsed * 0.5;
    }
    if (exitParticles) {
      const attr = exitParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let py = attr.getY(i) + dt * 0.55;
        if (py > 2.65) py = 0.38;
        attr.setY(i, py);
      }
      attr.needsUpdate = true;
    }

    // Levitação suave no hover + brilho do anel de seleção
    for (const st of stations) {
      const isHovered = hoveredId === st.id;
      const isSelected = selectedId === st.id;
      const targetY = isHovered || isSelected ? 0.16 : 0;
      st.hoverOffsetY += (targetY - st.hoverOffsetY) * Math.min(1, dt * 10);
      st.root.position.y = st.hoverOffsetY;

      const ring = glowRings.get(st.id);
      if (ring) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        const targetOpacity = isSelected ? 0.92 : isHovered ? 0.72 : 0.26;
        mat.opacity += (targetOpacity - mat.opacity) * Math.min(1, dt * 10);
        const targetScale = isHovered || isSelected ? 1.07 : 1.0;
        ring.scale.lerp(tmpPos.set(targetScale, targetScale, 1), Math.min(1, dt * 10));
      }
    }

    // Pacotes deslizando pelas esteiras
    for (const pkt of rollingPackets) {
      const curve = activeCurves[pkt.curveIndex];
      if (!curve) continue;
      pkt.t = (pkt.t + dt * pkt.speed * speedMult) % 1;
      curve.getPointAt(pkt.t, tmpPos);
      curve.getTangentAt(pkt.t, tmpTan);
      pkt.mesh.position.set(tmpPos.x, tmpPos.y + 0.14 + Math.sin(elapsed * 6 + pkt.t * 10) * 0.02, tmpPos.z);
      pkt.mesh.rotation.y = Math.atan2(tmpTan.x, tmpTan.z);
    }

    // Poeira luminosa ambiente
    ambientDust.rotation.y = elapsed * 0.03;
  };

  const getPortalWorldPosition = () => {
    const entry = stations.find((s) => s.id === 'entry_ai');
    if (!entry) return new THREE.Vector3(0, 1.5, 0);
    return new THREE.Vector3(entry.root.position.x, entry.root.position.y + 1.55, entry.root.position.z);
  };

  const dispose = () => {
    clearConveyors();
    depotStacks.forEach((b) => b.stack.dispose());
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    stations,
    applyLayout,
    syncTelemetry,
    update,
    getPortalWorldPosition,
    dispose,
  };
}
