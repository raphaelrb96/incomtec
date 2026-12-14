import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return [canvas, ctx];
}

function configureRepeat(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Concreto industrial polido com juntas de dilataÃ§Ã£o, granulaÃ§Ã£o mineral e variaÃ§Ã£o real de rugosidade.
 */
export function createIndustrialConcretePBR(isDark: boolean, repeatX = 12, repeatY = 8): PbrTextureSet {
  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  // Base
  aCtx.fillStyle = isDark ? '#1c1e24' : '#d5d8de';
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = isDark ? '#8c8c8c' : '#a8a8a8';
  rCtx.fillRect(0, 0, size, size);

  // Manchas suaves de concreto queimado / epÃ³xi industrial
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = 28 + Math.random() * 88;
    const gA = aCtx.createRadialGradient(x, y, 2, x, y, rad);
    const tone = isDark
      ? i % 2 === 0
        ? 'rgba(38, 42, 52, 0.22)'
        : 'rgba(12, 13, 17, 0.28)'
      : i % 2 === 0
        ? 'rgba(240, 242, 246, 0.28)'
        : 'rgba(175, 180, 190, 0.22)';
    gA.addColorStop(0, tone);
    gA.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = gA;
    aCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    const gR = rCtx.createRadialGradient(x, y, 2, x, y, rad);
    const rTone = i % 2 === 0 ? 'rgba(65,65,65,0.28)' : 'rgba(205,205,205,0.22)';
    gR.addColorStop(0, rTone);
    gR.addColorStop(1, 'rgba(128,128,128,0)');
    rCtx.fillStyle = gR;
    rCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Micro-agregado mineral (grÃ£os finos de concreto)
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 1 + Math.random() * 1.8;
    const light = Math.random() > 0.5;
    aCtx.fillStyle = isDark
      ? light
        ? 'rgba(255,255,255,0.032)'
        : 'rgba(0,0,0,0.06)'
      : light
        ? 'rgba(255,255,255,0.12)'
        : 'rgba(60,65,75,0.06)';
    aCtx.fillRect(x, y, s, s);

    bCtx.fillStyle = light ? 'rgba(180,180,180,0.16)' : 'rgba(70,70,70,0.18)';
    bCtx.fillRect(x, y, s, s);
  }

  // Juntas de dilataÃ§Ã£o (placas de concreto 2x2 no tile)
  const drawGroove = (ctx: CanvasRenderingContext2D, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(size, 0);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, size);
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.stroke();
  };

  drawGroove(aCtx, isDark ? 'rgba(8, 9, 12, 0.72)' : 'rgba(125, 130, 142, 0.55)', 3);
  drawGroove(bCtx, '#242424', 4);
  drawGroove(rCtx, '#f0f0f0', 4);

  const map = configureRepeat(new THREE.CanvasTexture(albedoC), repeatX, repeatY, true);
  const bumpMap = configureRepeat(new THREE.CanvasTexture(bumpC), repeatX, repeatY, false);
  const roughnessMap = configureRepeat(new THREE.CanvasTexture(roughC), repeatX, repeatY, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Chapa metÃ¡lica corrugada realista para paredes industriais do galpÃ£o.
 */
export function createCorrugatedMetalPBR(isDark: boolean, repeatX = 10, repeatY = 2): PbrTextureSet {
  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  const ribs = 16;
  const ribW = size / ribs;

  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;

    // Albedo metÃ¡lico com sombreamento de vinco
    const gradA = aCtx.createLinearGradient(x, 0, x + ribW, 0);
    if (isDark) {
      gradA.addColorStop(0, '#17191f');
      gradA.addColorStop(0.25, '#252933');
      gradA.addColorStop(0.5, '#2c313d');
      gradA.addColorStop(0.75, '#1d2028');
      gradA.addColorStop(1, '#15171d');
    } else {
      gradA.addColorStop(0, '#c2c7d0');
      gradA.addColorStop(0.25, '#dde1e8');
      gradA.addColorStop(0.5, '#e8ebf0');
      gradA.addColorStop(0.75, '#cdd2db');
      gradA.addColorStop(1, '#bcc2cc');
    }
    aCtx.fillStyle = gradA;
    aCtx.fillRect(x, 0, ribW + 0.5, size);

    // Bump senoidal dos frisos metÃ¡licos
    const gradB = bCtx.createLinearGradient(x, 0, x + ribW, 0);
    gradB.addColorStop(0, '#383838');
    gradB.addColorStop(0.28, '#dcdcdc');
    gradB.addColorStop(0.62, '#dcdcdc');
    gradB.addColorStop(0.9, '#383838');
    gradB.addColorStop(1, '#383838');
    bCtx.fillStyle = gradB;
    bCtx.fillRect(x, 0, ribW + 0.5, size);

    // Roughness levemente mais polida nas cristas
    const gradR = rCtx.createLinearGradient(x, 0, x + ribW, 0);
    gradR.addColorStop(0, '#a8a8a8');
    gradR.addColorStop(0.45, '#686868');
    gradR.addColorStop(1, '#a8a8a8');
    rCtx.fillStyle = gradR;
    rCtx.fillRect(x, 0, ribW + 0.5, size);
  }

  // Emenda horizontal de painel + rebites sutis
  aCtx.fillStyle = isDark ? 'rgba(0,0,0,0.45)' : 'rgba(100,108,120,0.35)';
  aCtx.fillRect(0, size / 2 - 2, size, 4);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, size / 2 - 2, size, 4);

  const map = configureRepeat(new THREE.CanvasTexture(albedoC), repeatX, repeatY, true);
  const bumpMap = configureRepeat(new THREE.CanvasTexture(bumpC), repeatX, repeatY, false);
  const roughnessMap = configureRepeat(new THREE.CanvasTexture(roughC), repeatX, repeatY, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Decalque realista pintado no piso de concreto para cada uma das 6 baias/operaÃ§Ãµes.
 */
export function createBayFloorDecalTexture(
  code: string,
  title: string,
  subtitle: string,
  accentColor: string,
  isDark: boolean
): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);

  ctx.clearRect(0, 0, size, size);

  // Fundo sutil de pintura epÃ³xi industrial na baia
  ctx.fillStyle = isDark ? 'rgba(15, 17, 23, 0.55)' : 'rgba(255, 255, 255, 0.52)';
  ctx.fillRect(18, 18, size - 36, size - 36);

  // Moldura principal da baia
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  // Faixa de seguranÃ§a zebrada na borda frontal (bottom)
  ctx.save();
  ctx.beginPath();
  ctx.rect(24, size - 54, size - 48, 30);
  ctx.clip();
  ctx.fillStyle = isDark ? 'rgba(20,22,28,0.85)' : 'rgba(35,38,45,0.85)';
  ctx.fillRect(24, size - 54, size - 48, 30);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 14;
  for (let x = -40; x < size + 40; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, size - 20);
    ctx.lineTo(x + 26, size - 58);
    ctx.stroke();
  }
  ctx.restore();

  // Cantoneiras tÃ©cnicas internas
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(24,24,27,0.22)';
  ctx.lineWidth = 3;
  const inset = 44;
  const arm = 36;
  const corners: Array<[number, number, number, number]> = [
    [inset, inset, 1, 1],
    [size - inset, inset, -1, 1],
    [inset, size - 74, 1, -1],
    [size - inset, size - 74, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * arm, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * arm);
    ctx.stroke();
  }

  // EstÃªncil industrial grande do cÃ³digo da baia (01..06)
  ctx.fillStyle = accentColor;
  ctx.font = '800 54px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(code, 48, 96);

  // TÃ­tulo da operaÃ§Ã£o pintado no piso
  ctx.fillStyle = isDark ? 'rgba(244, 244, 245, 0.9)' : 'rgba(24, 24, 27, 0.9)';
  ctx.font = '800 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(title.toUpperCase(), 48, size - 110);

  ctx.fillStyle = isDark ? 'rgba(161, 161, 170, 0.85)' : 'rgba(82, 82, 91, 0.88)';
  ctx.font = '600 21px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 48, size - 78);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Textura PBR realista de Caixa de PapelÃ£o Kraft (fibra de papelÃ£o ondulado + fita adesiva + etiqueta de cÃ³digo de barras + selo da etapa).
 */
export function createKraftCardboardPBR(stageAccentCss: string): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);

  // Base papelÃ£o kraft autÃªntico
  aCtx.fillStyle = '#b98d5c';
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Fibras finas e granulaÃ§Ã£o de papelÃ£o kraft
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 1 + Math.random() * 5;
    const h = 1 + Math.random() * 1.5;
    aCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(90, 58, 28, 0.14)' : 'rgba(232, 198, 152, 0.14)';
    aCtx.fillRect(x, y, w, h);
    bCtx.fillStyle = Math.random() > 0.5 ? 'rgba(155,155,155,0.22)' : 'rgba(95,95,95,0.22)';
    bCtx.fillRect(x, y, w, h);
  }

  // Vincos sutis das bordas da caixa
  aCtx.strokeStyle = 'rgba(72, 46, 20, 0.45)';
  aCtx.lineWidth = 10;
  aCtx.strokeRect(5, 5, size - 10, size - 10);

  // Linha central da aba fechada + fita adesiva marrom/creme translÃºcida
  aCtx.fillStyle = 'rgba(65, 42, 18, 0.35)';
  aCtx.fillRect(0, size / 2 - 2, size, 4);
  aCtx.fillStyle = 'rgba(218, 182, 132, 0.72)';
  aCtx.fillRect(0, size / 2 - 28, size, 56);
  aCtx.strokeStyle = 'rgba(140, 102, 58, 0.45)';
  aCtx.lineWidth = 2;
  aCtx.strokeRect(0, size / 2 - 28, size, 56);

  bCtx.fillStyle = '#9c9c9c';
  bCtx.fillRect(0, size / 2 - 28, size, 56);

  // Etiqueta branca de logÃ­stica com cÃ³digo de barras + faixa colorida do departamento
  const lx = 44;
  const ly = 44;
  const lw = 196;
  const lh = 132;
  aCtx.fillStyle = '#f5f5f4';
  aCtx.fillRect(lx, ly, lw, lh);

  // Faixa de cor da etapa no topo da etiqueta
  aCtx.fillStyle = stageAccentCss;
  aCtx.fillRect(lx, ly, lw, 24);

  // Texto "INCOMTEC SKU"
  aCtx.fillStyle = '#ffffff';
  aCtx.font = '800 13px system-ui, sans-serif';
  aCtx.fillText('INCOMTEC Â· B2B', lx + 10, ly + 17);

  // CÃ³digo de barras realista
  aCtx.fillStyle = '#18181b';
  let bx = lx + 14;
  for (let i = 0; i < 34; i++) {
    const bw = i % 3 === 0 ? 4 : i % 2 === 0 ? 2 : 3;
    aCtx.fillRect(bx, ly + 42, bw, 58);
    bx += bw + (i % 4 === 0 ? 4 : 2);
    if (bx > lx + lw - 16) break;
  }
  aCtx.fillStyle = '#52525b';
  aCtx.font = '700 12px monospace';
  aCtx.fillText('SKU-IND-24V', lx + 14, ly + 118);

  // Ãcones logÃ­sticos impressos em marrom escuro no canto inferior direito
  aCtx.fillStyle = 'rgba(58, 36, 16, 0.72)';
  aCtx.font = '900 32px system-ui, sans-serif';
  aCtx.fillText('â†‘â†‘', size - 94, size - 48);
  aCtx.fillRect(size - 98, size - 38, 56, 5);

  const map = new THREE.CanvasTexture(albedoC);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.anisotropy = 4;
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.needsUpdate = true;

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Textura de madeira natural industrial para paletes de galpÃ£o.
 */
export function createWoodPalletTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9c784c';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 600; i++) {
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(70, 46, 22, 0.18)' : 'rgba(210, 174, 126, 0.15)';
    ctx.fillRect(0, y, 256, 1 + Math.random() * 2);
  }

  // DivisÃµes entre tÃ¡buas do palete
  ctx.fillStyle = 'rgba(35, 22, 10, 0.65)';
  for (const y of [48, 102, 154, 208]) {
    ctx.fillRect(0, y, 256, 5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Textura de tapete rolante industrial preto com gomos transversais (para rolagem contÃ­nua via offset.x).
 */
export function createConveyorBeltTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#12141a';
  ctx.fillRect(0, 0, 256, 256);

  // Ranhuras metÃ¡licas/borracha de traÃ§Ã£o
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = '#1e222c';
    ctx.fillRect(x, 0, 12, 256);
    ctx.fillStyle = '#090a0d';
    ctx.fillRect(x + 12, 0, 4, 256);
  }

  // Setas direcionais sutis pintadas no centro da esteira
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
  ctx.lineWidth = 5;
  for (let x = 32; x < 256; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x - 14, 104);
    ctx.lineTo(x + 14, 128);
    ctx.lineTo(x - 14, 152);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 1);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Letreiro arquitetÃ´nico iluminado da parede traseira do GalpÃ£o INCOMTEC.
 */
export function createWarehouseFasciaSignTexture(isDark: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 192);

  ctx.fillStyle = isDark ? '#111318' : '#18181b';
  ctx.fillRect(0, 0, 1024, 192);

  // Barra lateral vermelha rubi
  ctx.fillStyle = '#9b111e';
  ctx.fillRect(0, 0, 22, 192);
  ctx.fillRect(0, 178, 1024, 14);

  // Borda superior metÃ¡lica sutil
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(22, 0, 1002, 3);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 68px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('INCOMTEC', 64, 104);

  ctx.fillStyle = '#ef4444';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('CENTRO AUTOMATIZADO DE IMPORTAÃ‡ÃƒO & ESTEIRA B2B', 66, 148);

  // Tag direita
  ctx.fillStyle = 'rgba(155, 17, 30, 0.25)';
  ctx.fillRect(760, 48, 220, 74);
  ctx.strokeStyle = '#9b111e';
  ctx.lineWidth = 3;
  ctx.strokeRect(760, 48, 220, 74);
  ctx.fillStyle = '#fca5a5';
  ctx.font = '800 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DIGITAL TWIN', 870, 82);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px monospace';
  ctx.fillText('OPERANDO AO VIVO', 870, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
