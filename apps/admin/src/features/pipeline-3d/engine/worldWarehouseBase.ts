import * as THREE from 'three';
import type { MacroStationId, Pipeline3DTelemetry } from '../types';
import {
  createBayFloorDecalTexture,
  createConveyorBeltTexture,
  createCorrugatedMetalPBR,
  createIndustrialConcretePBR,
  createKraftCardboardPBR,
  createWarehouseFasciaSignTexture,
} from './pbrTextureFactory';
import { createDepartmentRackBay, type DepartmentRackBundle } from './warehouseRacksAndBoxes';

export interface WarehouseBayHandle {
  id: MacroStationId;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  boundsBox: THREE.Box3;
  labelHeight: number;
  ledMat: THREE.MeshStandardMaterial;
}

export interface WorldWarehouseBaseController {
  group: THREE.Group;
  bays: WarehouseBayHandle[];
  floorBoundsBox: THREE.Box3;
  syncTelemetry: (telemetry: Pipeline3DTelemetry) => void;
  update: (
    dt: number,
    elapsed: number,
    hoveredId: string | null,
    selectedId: string | null,
    isAiActive: boolean
  ) => void;
  getBayBounds: (id: MacroStationId) => THREE.Box3 | null;
  dispose: () => void;
}

interface SectorSpec {
  id: MacroStationId;
  code: string;
  title: string;
  subtitle: string;
  accentHex: number;
  accentCss: string;
  x: number;
  z: number;
  width: number;
  depth: number;
}

/**
 * Galpão Industrial Escuro Amplo INCOMTEC (88m x 48m x 15m de pé-direito):
 * - Totalmente fechado em estilo galpão logístico escuro (paredes metálicas pretas/grafite + treliças aéreas)
 * - Muito espaço entre setores para sensação real de jogo/operação industrial
 * - Esteira rolante preta central (64m) conectando 01 Motor IA -> Scanner Óptico -> 4 Depósitos com Porta-Paletes & Caixas Kraft -> 06 Site Oficial
 */
const SECTOR_SPECS: SectorSpec[] = [
  {
    id: 'entry_ai',
    code: '01',
    title: 'Motor de IA',
    subtitle: 'Porta de Entrada',
    accentHex: 0xef4444,
    accentCss: '#ef4444',
    x: -34,
    z: 0,
    width: 9.5,
    depth: 10.5,
  },
  {
    id: 'depot_pending',
    code: '02',
    title: 'Pendentes',
    subtitle: 'Rascunhos',
    accentHex: 0xf59e0b,
    accentCss: '#f59e0b',
    x: -17.5,
    z: -11.8,
    width: 11.8,
    depth: 10.6,
  },
  {
    id: 'depot_analyzed',
    code: '03',
    title: 'Analisados',
    subtitle: 'Cotação B2B',
    accentHex: 0xe11d48,
    accentCss: '#e11d48',
    x: -5.0,
    z: 11.8,
    width: 11.8,
    depth: 10.6,
  },
  {
    id: 'depot_published',
    code: '04',
    title: 'Publicados',
    subtitle: 'Loja Oficial',
    accentHex: 0x10b981,
    accentCss: '#10b981',
    x: 7.5,
    z: -11.8,
    width: 11.8,
    depth: 10.6,
  },
  {
    id: 'depot_available',
    code: '05',
    title: 'Disponíveis',
    subtitle: 'Em Estoque',
    accentHex: 0x0ea5e9,
    accentCss: '#0ea5e9',
    x: 20.0,
    z: 11.8,
    width: 11.8,
    depth: 10.6,
  },
  {
    id: 'exit_storefront',
    code: '06',
    title: 'Site Oficial',
    subtitle: 'Porta de Saída',
    accentHex: 0x34d399,
    accentCss: '#34d399',
    x: 35.5,
    z: 0,
    width: 9.5,
    depth: 10.5,
  },
];

export function createWorldWarehouseBase(): WorldWarehouseBaseController {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const concretePbr = createIndustrialConcretePBR(true, 26, 15);
  disposables.push(concretePbr);
  const metalPbr = createCorrugatedMetalPBR(true, 22, 3);
  disposables.push(metalPbr);
  const signTex = track(createWarehouseFasciaSignTexture(true));
  const beltTex = track(createConveyorBeltTexture());
  const movingBoxPbr = createKraftCardboardPBR('#ef4444');
  disposables.push(movingBoxPbr);

  const HALL_W = 92;
  const HALL_D = 50;
  const WALL_H = 15.5;

  // 1. PISO GIGANTE DE CONCRETO INDUSTRIAL ESCURO (88m x 48m)
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: concretePbr.map,
      bumpMap: concretePbr.bumpMap,
      bumpScale: 0.035,
      roughnessMap: concretePbr.roughnessMap,
      roughness: 0.68,
      metalness: 0.16,
    })
  );
  const floorGeo = track(new THREE.BoxGeometry(HALL_W, 0.6, HALL_D));
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(1, -0.3, 0);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // 2. PAREDES DO GALPÃO ESCURO (FUNDO NORTE + LATERAL OESTE + LATERAL LESTE EM AÇO PRETO CORRUGADO)
  const darkWallMat = track(
    new THREE.MeshStandardMaterial({
      map: metalPbr.map,
      bumpMap: metalPbr.bumpMap,
      bumpScale: 0.08,
      roughnessMap: metalPbr.roughnessMap,
      color: 0x14161c,
      roughness: 0.56,
      metalness: 0.52,
    })
  );
  const dadoMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x161920,
      roughness: 0.85,
      metalness: 0.12,
    })
  );
  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f1116,
      roughness: 0.38,
      metalness: 0.82,
    })
  );
  const railSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2a2f3a,
      roughness: 0.35,
      metalness: 0.78,
    })
  );

  // Parede Traseira (Norte)
  const backWallGeo = track(new THREE.BoxGeometry(HALL_W, WALL_H, 0.5));
  const backWall = new THREE.Mesh(backWallGeo, darkWallMat);
  backWall.position.set(1, WALL_H / 2, -HALL_D / 2 - 0.25);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Rodapé de concreto armado
  const backDadoGeo = track(new THREE.BoxGeometry(HALL_W, 2.8, 0.7));
  const backDado = new THREE.Mesh(backDadoGeo, dadoMat);
  backDado.position.set(1, 1.4, -HALL_D / 2 - 0.1);
  backDado.receiveShadow = true;
  group.add(backDado);

  // Paredes Laterais (Oeste e Leste)
  const sideWallGeo = track(new THREE.BoxGeometry(0.5, WALL_H, HALL_D));
  const westWall = new THREE.Mesh(sideWallGeo, darkWallMat);
  westWall.position.set(1 - HALL_W / 2 - 0.25, WALL_H / 2, 0);
  westWall.receiveShadow = true;

  const eastWall = new THREE.Mesh(sideWallGeo, darkWallMat);
  eastWall.position.set(1 + HALL_W / 2 + 0.25, WALL_H / 2, 0);
  eastWall.receiveShadow = true;

  const sideDadoGeo = track(new THREE.BoxGeometry(0.7, 2.8, HALL_D));
  const westDado = new THREE.Mesh(sideDadoGeo, dadoMat);
  westDado.position.set(1 - HALL_W / 2 - 0.1, 1.4, 0);
  const eastDado = new THREE.Mesh(sideDadoGeo, dadoMat);
  eastDado.position.set(1 + HALL_W / 2 + 0.1, 1.4, 0);
  group.add(westWall, eastWall, westDado, eastDado);

  // Pilares Estruturais Metálicos H ao longo das paredes
  const colGeo = track(new THREE.BoxGeometry(0.65, WALL_H, 0.85));
  for (let x = -43; x <= 45; x += 11) {
    const col = new THREE.Mesh(colGeo, darkSteelMat);
    col.position.set(x, WALL_H / 2, -HALL_D / 2 + 0.35);
    col.castShadow = true;
    col.receiveShadow = true;
    group.add(col);
  }
  for (let z = -18; z <= 18; z += 12) {
    const colW = new THREE.Mesh(colGeo, darkSteelMat);
    colW.rotation.y = Math.PI / 2;
    colW.position.set(1 - HALL_W / 2 + 0.35, WALL_H / 2, z);
    const colE = new THREE.Mesh(colGeo, darkSteelMat);
    colE.rotation.y = Math.PI / 2;
    colE.position.set(1 + HALL_W / 2 - 0.35, WALL_H / 2, z);
    group.add(colW, colE);
  }

  // Treliças metálicas altas do galpão + luminárias LED lineares industriais
  const trussGeo = track(new THREE.BoxGeometry(HALL_W, 0.55, 0.45));
  const highBayBodyGeo = track(new THREE.BoxGeometry(6.5, 0.22, 0.55));
  const highBayLedGeo = track(new THREE.BoxGeometry(6.2, 0.08, 0.36));
  const highBayLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5e8,
      emissiveIntensity: 1.6,
      roughness: 0.1,
    })
  );

  for (const tz of [-16, -4, 8]) {
    const truss = new THREE.Mesh(trussGeo, darkSteelMat);
    truss.position.set(1, WALL_H - 0.5, tz);
    group.add(truss);

    for (const lx of [-28, -9, 10, 29]) {
      const body = new THREE.Mesh(highBayBodyGeo, darkSteelMat);
      body.position.set(lx, WALL_H - 0.9, tz);
      const led = new THREE.Mesh(highBayLedGeo, highBayLedMat);
      led.position.set(lx, WALL_H - 1.05, tz);
      group.add(body, led);
    }
  }

  // Friso LED Vermelho Rubi contínuo na parede traseira + Letreiro INCOMTEC
  const wallRubyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x9b111e,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    })
  );
  const wallRubyStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(HALL_W - 1, 0.14, 0.12)),
    wallRubyMat
  );
  wallRubyStrip.position.set(1, 2.9, -HALL_D / 2 + 0.25);
  group.add(wallRubyStrip);

  const signMat = track(
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: 0.42,
      roughness: 0.3,
      metalness: 0.35,
    })
  );
  const signMesh = new THREE.Mesh(track(new THREE.BoxGeometry(20, 3.6, 0.25)), signMat);
  signMesh.position.set(1, 9.2, -HALL_D / 2 + 0.35);
  group.add(signMesh);

  // 3. ESTEIRA ROLANTE PRETA REAL (64m) + RAMAIS LATERAIS + TÚNEL SCANNER ÓPTICO + CAIXAS EM MOVIMENTO
  const CONVEYOR_LEN = 64;
  const CONVEYOR_W = 2.2;
  const BELT_Y = 1.1;

  // Estrutura metálica da esteira central
  const convFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(CONVEYOR_LEN, 0.28, CONVEYOR_W + 0.34)),
    darkSteelMat
  );
  convFrame.position.set(0.8, BELT_Y - 0.14, 0);
  convFrame.castShadow = true;
  convFrame.receiveShadow = true;
  group.add(convFrame);

  // Guias laterais de aço
  const guardGeo = track(new THREE.BoxGeometry(CONVEYOR_LEN, 0.16, 0.08));
  const guardN = new THREE.Mesh(guardGeo, railSteelMat);
  guardN.position.set(0.8, BELT_Y + 0.08, -CONVEYOR_W / 2 - 0.14);
  const guardS = new THREE.Mesh(guardGeo, railSteelMat);
  guardS.position.set(0.8, BELT_Y + 0.08, CONVEYOR_W / 2 + 0.14);
  group.add(guardN, guardS);

  // Tapete rolante preto animado (scroll via beltTex.offset.x)
  const beltMat = track(
    new THREE.MeshStandardMaterial({
      map: beltTex,
      roughness: 0.62,
      metalness: 0.22,
    })
  );
  const beltMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(CONVEYOR_LEN, 0.05, CONVEYOR_W)),
    beltMat
  );
  beltMesh.position.set(0.8, BELT_Y, 0);
  beltMesh.receiveShadow = true;
  group.add(beltMesh);

  // Pernas de sustentação da esteira a cada 4m
  const legGeo = track(new THREE.BoxGeometry(0.16, BELT_Y - 0.15, 0.16));
  for (let lx = -29; lx <= 31; lx += 4.5) {
    for (const lz of [-CONVEYOR_W / 2 - 0.08, CONVEYOR_W / 2 + 0.08]) {
      const leg = new THREE.Mesh(legGeo, railSteelMat);
      leg.position.set(lx, (BELT_Y - 0.15) / 2, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  // Ramais de desvio (esteiras secundárias ligando a linha central a cada um dos 4 depósitos)
  const spurFrameGeo = track(new THREE.BoxGeometry(1.75, 0.22, 5.2));
  const spurBeltGeo = track(new THREE.BoxGeometry(1.45, 0.05, 5.2));
  for (const s of SECTOR_SPECS) {
    if (Math.abs(s.z) < 2) continue;
    const sz = s.z > 0 ? 3.85 : -3.85;
    const sf = new THREE.Mesh(spurFrameGeo, darkSteelMat);
    sf.position.set(s.x, BELT_Y - 0.12, sz);
    sf.castShadow = true;
    const sb = new THREE.Mesh(spurBeltGeo, beltMat);
    sb.position.set(s.x, BELT_Y, sz);
    sb.receiveShadow = true;
    group.add(sf, sb);
  }

  // TÚNEL SCANNER ÓPTICO / LASER (x = -24.5) sobre a esteira principal
  const scannerGroup = new THREE.Group();
  scannerGroup.position.set(-24.5, 0, 0);
  const scanArchLegGeo = track(new THREE.BoxGeometry(0.45, 3.4, 0.45));
  const scanLegN = new THREE.Mesh(scanArchLegGeo, railSteelMat);
  scanLegN.position.set(0, 1.7, -1.65);
  scanLegN.castShadow = true;
  const scanLegS = new THREE.Mesh(scanArchLegGeo, railSteelMat);
  scanLegS.position.set(0, 1.7, 1.65);
  scanLegS.castShadow = true;
  const scanTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.65, 3.8)), darkSteelMat);
  scanTop.position.set(0, 3.45, 0);
  scanTop.castShadow = true;
  const scanLaserMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    })
  );
  const scanCurtain = new THREE.Mesh(track(new THREE.PlaneGeometry(2.6, 2.2)), scanLaserMat);
  scanCurtain.rotation.y = Math.PI / 2;
  scanCurtain.position.set(0, 2.15, 0);
  const scanStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.56, 0.1, 3.84)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.8,
      })
    )
  );
  scanStrip.position.set(0, 3.15, 0);
  scannerGroup.add(scanLegN, scanLegS, scanTop, scanCurtain, scanStrip);
  group.add(scannerGroup);

  // Caixas de Papelão Kraft Reais deslizando continuamente sobre a esteira central!
  const conveyorBoxMat = track(
    new THREE.MeshStandardMaterial({
      map: movingBoxPbr.map,
      bumpMap: movingBoxPbr.bumpMap,
      bumpScale: 0.018,
      roughness: 0.84,
      metalness: 0.03,
    })
  );
  const movingBoxes: Array<{ mesh: THREE.Mesh; progress: number; speed: number }> = [];
  const movingBoxGeo = track(new THREE.BoxGeometry(0.95, 0.72, 0.88));
  const MOVING_COUNT = 14;
  for (let i = 0; i < MOVING_COUNT; i++) {
    const m = new THREE.Mesh(movingBoxGeo, conveyorBoxMat);
    m.castShadow = true;
    m.receiveShadow = true;
    m.rotation.y = ((i % 3) - 1) * 0.08;
    group.add(m);
    movingBoxes.push({
      mesh: m,
      progress: i / MOVING_COUNT,
      speed: 0.042,
    });
  }

  // 4. AS 6 OPERAÇÕES DO GALPÃO (PORTA ENTRADA IA + 4 DEPÓSITOS COM PRATELEIRAS/CAIXAS + PORTA SAÍDA SITE)
  const bays: WarehouseBayHandle[] = [];
  const depotRacks = new Map<
    'depot_pending' | 'depot_analyzed' | 'depot_published' | 'depot_available',
    DepartmentRackBundle
  >();

  const hitMat = track(
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  const bollardBodyGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 0.9, 12));
  const bollardBandGeo = track(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 12));

  for (let sIdx = 0; sIdx < SECTOR_SPECS.length; sIdx++) {
    const spec = SECTOR_SPECS[sIdx];
    const root = new THREE.Group();
    root.position.set(spec.x, 0, spec.z);

    // Decalque pintado no piso de concreto da baia
    const decalTex = track(
      createBayFloorDecalTexture(spec.code, spec.title, spec.subtitle, spec.accentCss, true)
    );
    const decalMat = track(
      new THREE.MeshStandardMaterial({
        map: decalTex,
        transparent: true,
        roughness: 0.62,
        metalness: 0.08,
        depthWrite: false,
      })
    );
    const decalMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(spec.width, spec.depth)),
      decalMat
    );
    decalMesh.rotation.x = -Math.PI / 2;
    decalMesh.position.y = 0.018;
    decalMesh.receiveShadow = true;
    root.add(decalMesh);

    const ledMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.accentHex,
        emissive: spec.accentHex,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      })
    );

    // LED embutido no perímetro da baia
    const ledFrontGeo = track(new THREE.BoxGeometry(spec.width + 0.15, 0.04, 0.1));
    const ledSideGeo = track(new THREE.BoxGeometry(0.1, 0.04, spec.depth + 0.15));
    const lN = new THREE.Mesh(ledFrontGeo, ledMat);
    lN.position.set(0, 0.02, -spec.depth / 2);
    const lS = new THREE.Mesh(ledFrontGeo, ledMat);
    lS.position.set(0, 0.02, spec.depth / 2);
    const lW = new THREE.Mesh(ledSideGeo, ledMat);
    lW.position.set(-spec.width / 2, 0.02, 0);
    const lE = new THREE.Mesh(ledSideGeo, ledMat);
    lE.position.set(spec.width / 2, 0.02, 0);
    root.add(lN, lS, lW, lE);

    // Balizadores industriais de aço nos 4 cantos
    const hw = spec.width / 2 - 0.2;
    const hd = spec.depth / 2 - 0.2;
    for (const [cx, cz] of [
      [-hw, -hd],
      [hw, -hd],
      [-hw, hd],
      [hw, hd],
    ]) {
      const post = new THREE.Mesh(bollardBodyGeo, railSteelMat);
      post.position.set(cx, 0.45, cz);
      post.castShadow = true;
      const band = new THREE.Mesh(bollardBandGeo, ledMat);
      band.position.set(cx, 0.72, cz);
      root.add(post, band);
    }

    let labelHeight = 6.2;

    if (spec.id === 'entry_ai') {
      // 01. PORTA DE ENTRADA — CÂMARA INDUSTRIAL MOTOR DE IA
      const housing = new THREE.Mesh(
        track(new THREE.BoxGeometry(6.2, 5.4, 6.8)),
        darkSteelMat
      );
      housing.position.set(-1.1, 2.7, 0);
      housing.castShadow = true;
      housing.receiveShadow = true;
      root.add(housing);

      // Pórtico frontal iluminado em Vermelho Rubi por onde sai a esteira
      const gateFrame = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.65, 3.8, 3.6)),
        railSteelMat
      );
      gateFrame.position.set(2.15, 1.9, 0);
      root.add(gateFrame);

      const gateGlow = new THREE.Mesh(
        track(new THREE.PlaneGeometry(2.8, 2.8)),
        track(
          new THREE.MeshBasicMaterial({
            color: 0xef4444,
            transparent: true,
            opacity: 0.42,
            side: THREE.DoubleSide,
          })
        )
      );
      gateGlow.rotation.y = Math.PI / 2;
      gateGlow.position.set(2.5, 1.8, 0);
      root.add(gateGlow);

      // Barra rubi luminosa no topo da câmara Motor de IA
      const topStrip = new THREE.Mesh(
        track(new THREE.BoxGeometry(6.4, 0.22, 7.0)),
        ledMat
      );
      topStrip.position.set(-1.1, 5.45, 0);
      root.add(topStrip);

      labelHeight = 6.8;
    } else if (spec.id === 'exit_storefront') {
      // 06. PORTA DE SAÍDA — VITRINE / EXPEDIÇÃO SITE OFICIAL INCOMTEC
      const housing = new THREE.Mesh(
        track(new THREE.BoxGeometry(6.2, 5.4, 6.8)),
        darkSteelMat
      );
      housing.position.set(1.1, 2.7, 0);
      housing.castShadow = true;
      housing.receiveShadow = true;
      root.add(housing);

      const gateFrame = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.65, 3.8, 3.6)),
        railSteelMat
      );
      gateFrame.position.set(-2.15, 1.9, 0);
      root.add(gateFrame);

      const glassPortal = new THREE.Mesh(
        track(new THREE.PlaneGeometry(2.8, 2.8)),
        track(
          new THREE.MeshBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.36,
            side: THREE.DoubleSide,
          })
        )
      );
      glassPortal.rotation.y = Math.PI / 2;
      glassPortal.position.set(-2.5, 1.8, 0);
      root.add(glassPortal);

      const topStrip = new THREE.Mesh(
        track(new THREE.BoxGeometry(6.4, 0.22, 7.0)),
        ledMat
      );
      topStrip.position.set(1.1, 5.45, 0);
      root.add(topStrip);

      labelHeight = 6.8;
    } else {
      // 02..05. OS 4 DEPÓSITOS COM PORTA-PALETES METÁLICOS + PALETES DE MADEIRA + CAIXAS DE PAPELÃO KRAFT
      const rackBay = createDepartmentRackBay(
        spec.accentHex,
        spec.accentCss,
        spec.z < 0, // se z < 0 (norte), frente aponta para sul (+z) em direção à esteira
        sIdx * 500
      );
      root.add(rackBay.group);
      depotRacks.set(spec.id, rackBay);
      labelHeight = 6.5;
    }

    // Hitbox clicável sobre toda a baia
    const hitMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(spec.width + 0.4, 5.8, spec.depth + 0.4)),
      hitMat
    );
    hitMesh.position.y = 2.9;
    hitMesh.userData = { stationId: spec.id, world: 'macro' };
    root.add(hitMesh);

    const boundsBox = new THREE.Box3(
      new THREE.Vector3(spec.x - spec.width / 2 - 1.5, 0, spec.z - spec.depth / 2 - 1.5),
      new THREE.Vector3(spec.x + spec.width / 2 + 1.5, 7.2, spec.z + spec.depth / 2 + 1.5)
    );

    group.add(root);
    bays.push({
      id: spec.id,
      root,
      hitMesh,
      boundsBox,
      labelHeight,
      ledMat,
    });
  }

  // Enquadramento amplo de todo o interior do galpão (todas as 6 operações sempre visíveis)
  const floorBoundsBox = new THREE.Box3(
    new THREE.Vector3(-42, 0, -22),
    new THREE.Vector3(44, 10.5, 22)
  );

  const syncTelemetry = (telemetry: Pipeline3DTelemetry) => {
    depotRacks.get('depot_pending')?.setProductCount(telemetry.depots.pending.length);
    depotRacks.get('depot_analyzed')?.setProductCount(telemetry.depots.analyzed.length);
    depotRacks.get('depot_published')?.setProductCount(telemetry.depots.published.length);
    depotRacks.get('depot_available')?.setProductCount(telemetry.depots.available.length);
  };

  const update = (
    dt: number,
    elapsed: number,
    hoveredId: string | null,
    selectedId: string | null,
    isAiActive: boolean
  ) => {
    const speedMult = isAiActive ? 2.2 : 1.0;

    // Rola a textura da esteira preta continuamente
    beltTex.offset.x -= dt * 0.9 * speedMult;

    // Pulsa a cortina laser do scanner óptico
    scanLaserMat.opacity = 0.24 + Math.sin(elapsed * 7.0) * 0.14;

    // Move as caixas de papelão kraft ao longo da esteira central (-31 -> +32)
    for (const item of movingBoxes) {
      item.progress = (item.progress + dt * item.speed * speedMult) % 1;
      const x = -31.0 + item.progress * 63.0;
      item.mesh.position.set(x, BELT_Y + 0.39, 0);
    }

    for (const bay of bays) {
      const isHovered = hoveredId === bay.id;
      const isSelected = selectedId === bay.id;
      const targetIntensity = isSelected
        ? 2.1
        : isHovered
          ? 1.7
          : bay.id === 'entry_ai' && isAiActive
            ? 1.55 + Math.sin(elapsed * 6) * 0.45
            : 0.95;
      bay.ledMat.emissiveIntensity +=
        (targetIntensity - bay.ledMat.emissiveIntensity) * Math.min(1, dt * 10);
    }
  };

  const getBayBounds = (id: MacroStationId): THREE.Box3 | null => {
    const found = bays.find((b) => b.id === id);
    return found ? found.boundsBox.clone() : null;
  };

  const dispose = () => {
    depotRacks.forEach((r) => r.dispose());
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    bays,
    floorBoundsBox,
    syncTelemetry,
    update,
    getBayBounds,
    dispose,
  };
}
