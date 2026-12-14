import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import CameraControls from 'camera-controls';
import {
  BloomEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import type {
  LayoutMode,
  MacroStationId,
  Pipeline3DTelemetry,
  ProjectedStationBadge,
  StationId,
  UniverseWorld,
} from '../types';
import { resolveLayoutMode } from './responsiveLayout';
import {
  createWorldWarehouseBase,
  type WorldWarehouseBaseController,
} from './worldWarehouseBase';

CameraControls.install({ THREE });

export interface Pipeline3DEngineCallbacks {
  onHoverChange?: (stationId: StationId | null) => void;
  onStationClick?: (stationId: StationId, world: UniverseWorld) => void;
  onLayoutModeChange?: (mode: LayoutMode) => void;
  onBadgesProject?: (badges: ProjectedStationBadge[]) => void;
}

export class Pipeline3DEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private n8aoPass: N8AOPostPass;
  private bloomEffect: BloomEffect;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: CameraControls;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private callbacks: Pipeline3DEngineCallbacks;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rubyRimLight: THREE.PointLight;
  private coolFillLight: THREE.PointLight;

  private warehouseBase: WorldWarehouseBaseController;
  private isAiActive = false;

  // Raycaster & interação
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-99, -99);
  private hoveredStation: StationId | null = null;
  private selectedStation: StationId | null = null;
  private pointerDownPos = { x: 0, y: 0 };

  private rafId = 0;
  private lastFrameMs = 0;
  private elapsedSec = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;
  private projectVec = new THREE.Vector3();

  constructor(container: HTMLElement, callbacks: Pipeline3DEngineCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x06070a);
    this.scene.fog = new THREE.FogExp2(0x06070a, 0.0046);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.4, 480);
    this.camera.position.set(14, 48, 72);

    // Antialias nativo desligado pois usamos SMAA no EffectComposer (pmndrs/postprocessing)
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping; // ToneMapping via EffectPass

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    // Iluminação IBL PBR realista (RoomEnvironment + PMREMGenerator)
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.55;

    // Iluminação arquitetônica de galpão
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x18181b, 0.55);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff7ed, 2.05);
    this.keyLight.position.set(42, 68, 46);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 210;
    this.keyLight.shadow.camera.left = -68;
    this.keyLight.shadow.camera.right = 68;
    this.keyLight.shadow.camera.top = 56;
    this.keyLight.shadow.camera.bottom = -56;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.04;
    this.scene.add(this.keyLight);

    this.rubyRimLight = new THREE.PointLight(0xef4444, 65, 85, 1.4);
    this.rubyRimLight.position.set(-34, 14, -12);
    this.scene.add(this.rubyRimLight);

    this.coolFillLight = new THREE.PointLight(0x38bdf8, 45, 90, 1.4);
    this.coolFillLight.position.set(36, 15, 14);
    this.scene.add(this.coolFillLight);

    // Galpão Industrial Escuro Realista (Paredes + Esteira + Scanner + Porta-Paletes + Caixas Kraft)
    this.warehouseBase = createWorldWarehouseBase();
    this.scene.add(this.warehouseBase.group);

    // CameraControls estilo jogo RTS/Tycoon (damped, zoom no cursor, pan + orbit, fitToBox)
    this.controls = new CameraControls(this.camera, this.renderer.domElement);
    this.controls.smoothTime = 0.24;
    this.controls.draggingSmoothTime = 0.14;
    this.controls.dollyToCursor = true;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 165;
    this.controls.minPolarAngle = THREE.MathUtils.degToRad(14);
    this.controls.maxPolarAngle = THREE.MathUtils.degToRad(74);
    this.controls.minAzimuthAngle = -THREE.MathUtils.degToRad(75);
    this.controls.maxAzimuthAngle = THREE.MathUtils.degToRad(75);

    // Pipeline de Pós-Processamento AAA: RenderPass -> N8AO -> Selective Bloom + ACES + SMAA
    this.composer = new EffectComposer(this.renderer, {
      frameBufferType: THREE.HalfFloatType,
    });
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.n8aoPass = new N8AOPostPass(this.scene, this.camera, width, height);
    this.n8aoPass.setQualityMode('Medium');
    this.n8aoPass.configuration.aoRadius = 3.2;
    this.n8aoPass.configuration.distanceFalloff = 1.0;
    this.n8aoPass.configuration.intensity = 2.4;
    this.n8aoPass.configuration.halfRes = false;
    this.composer.addPass(this.n8aoPass);

    this.bloomEffect = new BloomEffect({
      mipmapBlur: true,
      luminanceThreshold: 0.92,
      luminanceSmoothing: 0.18,
      intensity: 0.58,
      radius: 0.55,
    });
    const toneMappingEffect = new ToneMappingEffect({
      mode: ToneMappingMode.ACES_FILMIC,
    });
    const smaaEffect = new SMAAEffect({
      preset: SMAAPreset.HIGH,
    });
    const effectPass = new EffectPass(
      this.camera,
      this.bloomEffect,
      toneMappingEffect,
      smaaEffect
    );
    this.composer.addPass(effectPass);

    // Enquadramento matemático inicial garantindo 100% das 6 baias visíveis
    this.fitHallToViewport(false);
    this.callbacks.onLayoutModeChange?.(resolveLayoutMode(width, height));

    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public fitHallToViewport(animated = true) {
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    const aspect = width / height;

    // Ângulo isométrico arquitetônico elegante (vendo fundo + lateral esquerda sem obstrução)
    const azimuth = aspect < 0.9 ? 0.06 : 0.16;
    const polar = aspect < 0.9 ? THREE.MathUtils.degToRad(48) : THREE.MathUtils.degToRad(56);
    void this.controls.rotateTo(azimuth, polar, animated);
    void this.controls.fitToBox(this.warehouseBase.floorBoundsBox, animated, {
      paddingTop: aspect < 0.9 ? 4.0 : 2.5,
      paddingBottom: aspect < 0.9 ? 5.0 : 3.0,
      paddingLeft: 2.5,
      paddingRight: 2.5,
    });
  }

  public flyToStation(stationId: MacroStationId) {
    const bounds = this.warehouseBase.getBayBounds(stationId);
    if (!bounds) return;
    void this.controls.fitToBox(bounds, true, {
      paddingTop: 2.2,
      paddingBottom: 2.2,
      paddingLeft: 2.5,
      paddingRight: 2.5,
    });
  }

  public zoomStep(delta: number) {
    void this.controls.dolly(delta, true);
  }

  public syncTelemetry(telemetry: Pipeline3DTelemetry) {
    this.isAiActive = telemetry.isAnyAiActive;
    this.warehouseBase.syncTelemetry(telemetry);
  }

  public setSelectedStation(id: StationId | null) {
    this.selectedStation = id;
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.callbacks.onLayoutModeChange?.(resolveLayoutMode(width, height));
    this.fitHallToViewport(false);
  }

  private pickStation(clientX: number, clientY: number): StationId | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.warehouseBase.bays.map((b) => b.hitMesh),
      false
    );
    if (hits.length > 0) {
      return (hits[0].object.userData?.stationId as StationId | undefined) || null;
    }
    return null;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.buttons !== 0) return;
    const hit = this.pickStation(e.clientX, e.clientY);
    if (hit !== this.hoveredStation) {
      this.hoveredStation = hit;
      this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      this.callbacks.onHoverChange?.(hit);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const dx = Math.abs(e.clientX - this.pointerDownPos.x);
    const dy = Math.abs(e.clientY - this.pointerDownPos.y);
    if (dx <= 5 && dy <= 5) {
      const hit = this.pickStation(e.clientX, e.clientY);
      if (hit) {
        this.callbacks.onStationClick?.(hit, 'macro');
      }
    }
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
  }

  private unbindEvents() {
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
  }

  private emitProjectedBadges() {
    if (!this.callbacks.onBadgesProject) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return;

    const badges: ProjectedStationBadge[] = this.warehouseBase.bays.map((bay) => {
      this.projectVec.set(
        bay.root.position.x,
        bay.root.position.y + bay.labelHeight,
        bay.root.position.z
      );
      this.projectVec.project(this.camera);

      const visible = this.projectVec.z >= -1 && this.projectVec.z <= 1;
      const screenX = (this.projectVec.x * 0.5 + 0.5) * width;
      const screenY = (-this.projectVec.y * 0.5 + 0.5) * height;

      return {
        id: bay.id,
        world: 'macro',
        screenX,
        screenY,
        visible,
        hovered: this.hoveredStation === bay.id,
        selected: this.selectedStation === bay.id,
      };
    });

    this.callbacks.onBadgesProject(badges);
  }

  private loop = (nowMs: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    if (document.hidden) {
      this.lastFrameMs = nowMs;
      return;
    }

    const dt = Math.min((nowMs - this.lastFrameMs) / 1000, 0.05);
    this.lastFrameMs = nowMs;
    this.elapsedSec += dt;

    this.controls.update(dt);
    this.warehouseBase.update(
      dt,
      this.elapsedSec,
      this.hoveredStation,
      this.selectedStation,
      this.isAiActive
    );

    this.composer.render(dt);
    this.emitProjectedBadges();
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.controls.dispose();
    this.warehouseBase.dispose();
    this.n8aoPass.dispose();
    this.composer.dispose();
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
