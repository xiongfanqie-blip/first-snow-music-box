import * as THREE from 'three';
import {
  calculateDaysTogether,
  type BaseFinish,
  type CoupleKeepsake,
} from '../utils/keepsake';
import { computeCoverCrop } from '../utils/backdropStorage';
import type { PhotoFrameConfig } from '../utils/photoFrameStorage';

export const PHOTO_WALNUT_URL = '/src/assets/images/walnut_wood_tile_1795971585549.jpg';
export const PHOTO_WINTER_WINDOW_URL = '/src/assets/images/winter_window_bokeh_1795971584926.jpg';

export interface FinishPalette {
  woodBase: string;
  woodMid: string;
  woodDark: string;
  woodTintHex: number;
  metalHex: number;
  metalDarkHex: string;
  plaqueBgTop: string;
  plaqueBgBottom: string;
  plaqueInk: string;
  plaqueBorder: string;
}

export const FINISH_PALETTES: Record<BaseFinish, FinishPalette> = {
  walnut_brass: {
    woodBase: '#452b1c',
    woodMid: '#2e1a10',
    woodDark: '#170b06',
    woodTintHex: 0xffffff,
    metalHex: 0xc69949,
    metalDarkHex: '#4f340a',
    plaqueBgTop: '#cca65a',
    plaqueBgBottom: '#936a24',
    plaqueInk: '#1b0f03',
    plaqueBorder: '#472d09',
  },
  mahogany_rosegold: {
    woodBase: '#571f1b',
    woodMid: '#38120f',
    woodDark: '#1c0605',
    woodTintHex: 0xd4887a,
    metalHex: 0xe3a089,
    metalDarkHex: '#663528',
    plaqueBgTop: '#f0bda9',
    plaqueBgBottom: '#b0715b',
    plaqueInk: '#260e0a',
    plaqueBorder: '#5e3023',
  },
  maple_silver: {
    woodBase: '#b59268',
    woodMid: '#91704d',
    woodDark: '#634930',
    woodTintHex: 0xf2dbb9,
    metalHex: 0xd8dfe8,
    metalDarkHex: '#454d57',
    plaqueBgTop: '#ebf0f6',
    plaqueBgBottom: '#9fa8b5',
    plaqueInk: '#151b22',
    plaqueBorder: '#434b54',
  },
};

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const textureLoader = new THREE.TextureLoader();

/**
 * Generates a high-contrast dark-room candlelit studio HDR-style PMREM environment.
 * Unlike bright neutral RoomEnvironment (which washes dark wood & shadows gray),
 * this keeps shadow cavities deep, velvety, and de-hazed while casting razor-sharp
 * warm candle & cool winter-window specular reflections onto crystal, brass, and oiled walnut.
 */
export function createCandlelitEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x020203);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const addLightPanel = (
    w: number,
    h: number,
    pos: [number, number, number],
    look: [number, number, number],
    colorHex: number,
    intensity: number
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const col = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.lookAt(...look);
    envScene.add(mesh);
    geos.push(geo);
    mats.push(mat);
  };

  // 1. Motivated warm beeswax candle bounce on the left (rich, unclipped satin brass & walnut reflections)
  addLightPanel(4.8, 5.8, [-9.2, 2.7, 4.2], [0, 1.4, 0], 0xff9c44, 1.52);
  // 2. Muted overcast winter night window reflection on upper-back-right (subtle cool slate rim)
  addLightPanel(5.8, 6.4, [7.6, 5.8, -6.2], [0, 1.5, 0], 0x88a6c8, 1.25);
  // 3. Faint warm study ceiling bounce (sculpts turned walnut clearcoat without glare)
  addLightPanel(6.8, 2.2, [-1.2, 11.2, 1.8], [0, 0, 0], 0xcfb084, 0.56);
  // 4. Subtle cool night horizon rim behind window
  addLightPanel(10.0, 4.2, [0, 3.2, -12.0], [0, 1.5, 0], 0x1b2b42, 0.68);
  // 5. Controlled warm candle-side room bounce toward +Z (even burnished satin plaque sheen, zero clip)
  addLightPanel(5.6, 3.4, [-2.6, 1.8, 9.6], [0, 0.7, 0], 0xe6be80, 1.12);
  // 6. Soft balanced right front bounce for readable antique brass engraving across full curve
  addLightPanel(4.6, 3.0, [3.6, 1.8, 9.2], [0, 0.7, 0], 0xb29674, 0.84);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTarget = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  return envTarget;
}

/**
 * Loads the photorealistic seamless walnut hardwood scan with MirroredRepeatWrapping
 * so cylindrical/lathed surfaces show zero visible UV seams.
 */
export function loadPhotographicWalnutTexture(
  maxAnisotropy: number,
  repeatX = 2,
  repeatY = 1,
  onReady?: () => void
): THREE.Texture {
  const tex = textureLoader.load(PHOTO_WALNUT_URL, (loaded) => {
    loaded.needsUpdate = true;
    onReady?.();
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.MirroredRepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Loads the photorealistic Leica-bokeh snowy Christmas night forest & village lights photo
 * placed outside the frosted wooden cottage window.
 */
export function loadPhotographicWindowBackdrop(
  maxAnisotropy: number,
  onReady?: () => void
): THREE.Texture {
  const tex = textureLoader.load(PHOTO_WINTER_WINDOW_URL, (loaded) => {
    loaded.needsUpdate = true;
    onReady?.();
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates high-frequency seamless wood-pore bump & hand-rubbed satin lacquer roughness maps.
 */
export function createWoodMicroDetailMaps(
  maxAnisotropy: number,
  repeatX = 2,
  repeatY = 1,
  seed = 42
): { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const rand = seededRandom(seed);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  bCtx.fillStyle = '#868686';
  bCtx.fillRect(0, 0, size, size);

  // Hand-rubbed French-polish satin sheen (~0.28 -> gray 72) for rich, clear reflections
  rCtx.fillStyle = '#4e4e4e';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const xBase = (i / 240) * size;
    const amp = 2 + rand() * 7;
    const freq = 0.01 + rand() * 0.016;
    const phase = rand() * Math.PI * 2;
    const isPore = rand() > 0.42;

    bCtx.beginPath();
    rCtx.beginPath();
    for (let y = 0; y <= size; y += 8) {
      const x = xBase + Math.sin(y * freq + phase) * amp;
      if (y === 0) {
        bCtx.moveTo(x, y);
        rCtx.moveTo(x, y);
      } else {
        bCtx.lineTo(x, y);
        rCtx.lineTo(x, y);
      }
    }
    bCtx.strokeStyle = isPore ? 'rgba(55,55,55,0.34)' : 'rgba(182,182,182,0.22)';
    bCtx.lineWidth = 0.9 + rand() * 1.6;
    bCtx.stroke();

    rCtx.strokeStyle = isPore ? 'rgba(150,150,150,0.30)' : 'rgba(54,54,54,0.25)';
    rCtx.lineWidth = 1 + rand() * 1.5;
    rCtx.stroke();
  }

  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 18;
    bCtx.fillStyle = 'rgba(38,38,38,0.38)';
    bCtx.fillRect(x, y, 1.1, len);
    rCtx.fillStyle = 'rgba(176,176,176,0.32)';
    rCtx.fillRect(x, y, 1.2, len);
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.MirroredRepeatWrapping;
  bumpMap.wrapT = THREE.MirroredRepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.MirroredRepeatWrapping;
  roughnessMap.wrapT = THREE.MirroredRepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = maxAnisotropy;

  return { bumpMap, roughnessMap };
}

/**
 * Generates crisp brushed metallic bump & low-roughness sheen maps for heirloom brass/silver.
 */
export function createBrushedMetalMaps(maxAnisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const rand = seededRandom(108);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#2e2e2e';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const v = 112 + Math.floor(rand() * 32);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(0, y, size, 1);

    const rv = 32 + Math.floor(rand() * 28);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, size, 1);
  }

  for (let i = 0; i < 360; i++) {
    const y = rand() * size;
    const v = rand() > 0.5 ? 176 : 80;
    bCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    bCtx.fillRect(0, y, size, 1);
  }

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { bumpMap, roughnessMap };
}

/**
 * Generates crisp crystalline snow micro-relief bump & high-contrast ice-glitter roughness maps.
 */
export function createSnowSurfaceMaps(maxAnisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rand = seededRandom(777);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b8b8b8';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.6 + rand() * 7.5;
    const lum = Math.floor(78 + rand() * 116);
    const g = bCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${lum},${lum},${lum},0.48)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = g;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Sparkling ice-crystal micro-facets catching warm golden & cool moonlight glints
  for (let i = 0; i < 720; i++) {
    const x = rand() * size;
    const y = rand() * size;
    bCtx.fillStyle = '#ffffff';
    bCtx.fillRect(x, y, 2.0, 2.0);
    rCtx.fillStyle = '#101010';
    rCtx.fillRect(x, y, 2.2, 2.2);
  }

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.2, 3.2);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3.2, 3.2);
  roughnessMap.anisotropy = maxAnisotropy;

  return { bumpMap, roughnessMap };
}

/**
 * Generates deeply sculpted winter snowdrift lighting & contact AO map:
 * cool twilight sapphire shadows under every prop + rich warm amber lamplight & chalet window pools
 * (avoids flat over-exposed chalk white!).
 */
export function createSnowFloorLightingTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = size;
  emCanvas.height = size;
  const eCtx = emCanvas.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Cool winter twilight snow gradient with recessed perimeter gasket crevice AO
  const baseGrad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.04, size * 0.5, size * 0.5, size * 0.5);
  baseGrad.addColorStop(0.0, '#d8e3f0');
  baseGrad.addColorStop(0.66, '#c0d1e4');
  baseGrad.addColorStop(0.84, '#9ab0ca');
  baseGrad.addColorStop(0.94, '#607692'); // Deep bezel-to-snow contact crevice AO
  baseGrad.addColorStop(1.0, '#324258');  // Tucked under dark felt gasket & brass collar
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  const toPx = (wx: number, wz: number): [number, number] => [
    (wx / 2.88 + 0.5) * size,
    (wz / 2.88 + 0.5) * size,
  ];

  // Soft directional cast shadows across the snow floor (motivated by left candle + streetlamp toward +X/+Z)
  const castShadows: Array<{ x: number; z: number; rx: number; rz: number; rot: number; alpha: number }> = [
    { x: -0.22, z: -0.26, rx: 0.72, rz: 0.44, rot: 0.22, alpha: 0.42 }, // Tree canopy soft cast shadow
    { x: 0.68, z: -0.34, rx: 0.62, rz: 0.42, rot: 0.18, alpha: 0.46 },  // Chalet soft cast shadow
    { x: 0.20, z: 0.52, rx: 0.34, rz: 0.17, rot: 0.26, alpha: 0.42 },   // Couple soft directional shadow
    { x: -0.58, z: 0.49, rx: 0.28, rz: 0.15, rot: 0.34, alpha: 0.38 },  // Snowman soft shadow
    { x: 0.70, z: 0.48, rx: 0.34, rz: 0.18, rot: 0.24, alpha: 0.38 },   // Park bench soft shadow
    { x: -0.74, z: 0.22, rx: 0.26, rz: 0.11, rot: 0.28, alpha: 0.32 },  // Streetlamp pole shadow
  ];
  for (const s of castShadows) {
    const [px, py] = toPx(s.x, s.z);
    const prx = (s.rx / 2.88) * size;
    const pry = (s.rz / 2.88) * size;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(s.rot);
    ctx.scale(1, pry / Math.max(1, prx));
    const g = ctx.createRadialGradient(0, 0, prx * 0.08, 0, 0, prx);
    g.addColorStop(0, `rgba(26, 38, 58, ${s.alpha})`);
    g.addColorStop(0.55, `rgba(42, 58, 84, ${(s.alpha * 0.45).toFixed(2)})`);
    g.addColorStop(1, 'rgba(72, 92, 120, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, prx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Deep tight contact AO pockets grounding every figurine, prop & stepping stone firmly into the snow
  const shadows: Array<[number, number, number, number]> = [
    [-0.44, -0.34, 0.64, 0.68], // Christmas tree canopy & trunk contact AO
    [0.48, -0.44, 0.60, 0.72],  // Alpine log chalet foundation AO
    [0.02, 0.46, 0.29, 0.64],   // Couple boots contact AO
    [0.58, 0.42, 0.32, 0.58],   // Park bench legs contact AO
    [-0.74, 0.42, 0.24, 0.62],  // Snowman snow-base contact AO
    [-0.88, 0.18, 0.19, 0.58],  // Streetlamp cast-iron base AO
    [0.22, 0.02, 0.14, 0.44],   // Stepping stones recessed snow AO
    [0.14, 0.26, 0.14, 0.44],
    [0.06, 0.50, 0.14, 0.44],
    [0.12, 0.74, 0.14, 0.44],
    [0.20, 0.96, 0.13, 0.44],
  ];
  for (const [wx, wz, wr, alpha] of shadows) {
    const [px, py] = toPx(wx, wz);
    const pr = (wr / 2.88) * size;
    const g = ctx.createRadialGradient(px, py, pr * 0.05, px, py, pr);
    g.addColorStop(0, `rgba(22, 34, 54, ${alpha})`);
    g.addColorStop(0.45, `rgba(42, 60, 88, ${(alpha * 0.52).toFixed(2)})`);
    g.addColorStop(1, 'rgba(84, 106, 138, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Authentic recessed bottom-mounted 2700K SMD LED uplighting diffusing softly through the frosted snow floor
  // (brightest gently at the recessed center diffuser plate under the couple & chalet, fading naturally toward rim)
  const uplightGlows: Array<[number, number, number, string, string]> = [
    [0.02, 0.14, 0.98, 'rgba(242, 188, 118, 0.34)', 'rgba(235, 162, 72, 0.36)'], // Central recessed base LED diffuser
    [0.42, -0.22, 0.62, 'rgba(235, 174, 96, 0.28)', 'rgba(225, 138, 48, 0.28)'], // Hollow resin chalet base light-leak
    [-0.78, 0.20, 0.42, 'rgba(238, 184, 110, 0.18)', 'rgba(218, 146, 58, 0.14)'], // Subtle miniature streetlamp fiber-optic pool
  ];
  for (const [wx, wz, wr, color, emColor] of uplightGlows) {
    const [px, py] = toPx(wx, wz);
    const pr = (wr / 2.88) * size;
    const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, color);
    g.addColorStop(0.55, color.replace(/[\d.]+\)$/, '0.12)'));
    g.addColorStop(1, 'rgba(235, 176, 102, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    const eg = eCtx.createRadialGradient(px, py, 2, px, py, pr * 0.92);
    eg.addColorStop(0, emColor);
    eg.addColorStop(0.55, emColor.replace(/[\d.]+\)$/, '0.12)'));
    eg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    eCtx.fillStyle = eg;
    eCtx.beginPath();
    eCtx.arc(px, py, pr * 0.92, 0, Math.PI * 2);
    eCtx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAnisotropy;

  return { map, emissiveMap };
}

/**
 * Generates crisp woven wool tweed & knit micro-bump texture for the couple's winter coats & scarves.
 */
export function createWoolFabricBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(614);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const diag = ((x + y) / 4) % 2 === 0;
      const lum = diag ? 148 + Math.floor(rand() * 34) : 82 + Math.floor(rand() * 30);
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      ctx.fillRect(x, y, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates high-DPI rich dark espresso-claret Belgian woven linen table runner texture + weave bump map.
 */
export function createLinenRunnerMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const width = 1024;
  const height = 512;
  const rand = seededRandom(303);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Deep espresso-charcoal linen base (rich, dark, zero gray haze)
  ctx.fillStyle = '#180e0d';
  ctx.fillRect(0, 0, width, height);
  bCtx.fillStyle = '#7e7e7e';
  bCtx.fillRect(0, 0, width, height);

  for (let y = 0; y < height; y += 3) {
    const light = y % 6 === 0;
    ctx.fillStyle = light ? 'rgba(255,232,208,0.048)' : 'rgba(4,2,1,0.18)';
    ctx.fillRect(0, y, width, 1.5);
    bCtx.fillStyle = light ? 'rgba(186,186,186,0.36)' : 'rgba(68,68,68,0.36)';
    bCtx.fillRect(0, y, width, 1.5);
  }
  for (let x = 0; x < width; x += 3) {
    const light = x % 6 === 0;
    ctx.fillStyle = light ? 'rgba(255,232,208,0.038)' : 'rgba(4,2,1,0.15)';
    ctx.fillRect(x, 0, 1.5, height);
    bCtx.fillStyle = light ? 'rgba(170,170,170,0.30)' : 'rgba(80,80,80,0.30)';
    bCtx.fillRect(x, 0, 1.5, height);
  }

  for (let i = 0; i < 1200; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const len = 10 + rand() * 26;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? 'rgba(245,220,192,0.055)' : 'rgba(6,3,2,0.14)';
    ctx.fillRect(x, y, len, 1.3);
    bCtx.fillStyle = bright ? 'rgba(202,202,202,0.24)' : 'rgba(58,58,58,0.24)';
    bCtx.fillRect(x, y, len, 1.3);
  }

  const drawBorder = (topY: number) => {
    ctx.fillStyle = 'rgba(104, 22, 24, 0.92)';
    ctx.fillRect(0, topY, width, 24);
    ctx.fillStyle = 'rgba(208, 160, 74, 0.78)';
    ctx.fillRect(0, topY - 5, width, 2.5);
    ctx.fillRect(0, topY + 26.5, width, 2.5);

    ctx.fillStyle = 'rgba(228, 184, 98, 0.52)';
    for (let x = 0; x < width; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x + 12, topY + 5);
      ctx.lineTo(x + 18, topY + 12);
      ctx.lineTo(x + 12, topY + 19);
      ctx.lineTo(x + 6, topY + 12);
      ctx.closePath();
      ctx.fill();
    }
  };
  drawBorder(30);
  drawBorder(height - 54);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(2.4, 1);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.repeat.set(2.4, 1);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Generates authentic natural hand-dipped beeswax albedo + micro-pitted wax bump maps.
 * Internal warm glow is computed physically in 3D via Beer-Lambert subsurface scattering (SSS)
 * rather than baked as a flat orange gradient texture.
 */
export function createBeeswaxTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const width = 256;
  const height = 256;

  const cCanvas = document.createElement('canvas');
  cCanvas.width = width;
  cCanvas.height = height;
  const ctx = cCanvas.getContext('2d')!;
  const cImg = ctx.createImageData(width, height);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = width;
  bCanvas.height = height;
  const bCtx = bCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(width, height);

  // Seamlessly tileable horizontally (periodic in 2*PI*u) so LatheGeometry has ZERO vertical seam
  // and zero artificial horizontal lathe striping — pure smooth hand-poured natural beeswax!
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1); // 0 = top, 1 = bottom
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const a = u * Math.PI * 2;
      const cx = Math.cos(a);
      const sx = Math.sin(a);

      // Gentle organic multi-frequency wax mottling (100% periodic around circumference)
      const n1 =
        Math.sin(cx * 3.1 + v * 6.4) * Math.cos(sx * 2.7 - v * 5.2) * 0.5 +
        Math.sin(cx * 6.3 - sx * 5.1 + v * 13.0) * 0.25 +
        Math.cos(cx * 11.0 + sx * 9.0 - v * 19.0) * 0.14;

      // Very subtle poured wax settling cloudiness (no harsh horizontal lines)
      const pour = Math.sin(v * 18.0 + cx * 1.4 + sx * 1.1) * 0.12;
      const grain = (n1 + pour) * 0.5;

      // Natural unbleached raw honey-ivory beeswax albedo (deeper warm ivory so SSS carries the glow)
      const rBase = 210 - v * 28 + grain * 12;
      const gBase = 188 - v * 32 + grain * 10;
      const bBase = 152 - v * 34 + grain * 8;

      const idx = (y * width + x) * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(rBase)));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(gBase)));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(bBase)));
      cImg.data[idx + 3] = 255;

      // Subtle smooth waxy micro-relief (softened so candle never looks ribbed)
      const bump = 128 + Math.round(grain * 26 + Math.sin(cx * 17.0 + sx * 13.0 + v * 29.0) * 7);
      const bClamped = Math.max(0, Math.min(255, bump));
      bImg.data[idx] = bClamped;
      bImg.data[idx + 1] = bClamped;
      bImg.data[idx + 2] = bClamped;
      bImg.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export interface WaxSSSUniforms {
  uFlameWorldPos: { value: THREE.Vector3 };
  uRimWorldY: { value: number };
  uFlicker: { value: number };
}

/**
 * Extends MeshStandardMaterial via onBeforeCompile to add physically based 3D Beer-Lambert
 * Subsurface Scattering (SSS) for translucent beeswax:
 * - Soft-shoulder compression of extreme near-field PointLight direct diffuse so the melted crater
 *   NEVER clips to chalky white, revealing concave crater depth & molten liquid pool
 * - Geometric self-occlusion of the lower outer pillar wall (cannot directly see the flame inside crater)
 * - Wavelength-selective exponential attenuation exp(-d * sigma_rgb):
 *   blue absorbs immediately, green mid-depth, red/amber penetrates deepest through the wax wall
 */
export function createBeeswaxSSSMaterial(
  waxMap: THREE.CanvasTexture,
  waxBump: THREE.CanvasTexture,
  flameWorldPos: THREE.Vector3,
  rimWorldY: number
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: waxMap,
    bumpMap: waxBump,
    bumpScale: 0.004,
    color: 0xe6d4b8,
    roughness: 0.48,
    metalness: 0.0,
    envMapIntensity: 0.42,
  });

  const sssUniforms: WaxSSSUniforms = {
    uFlameWorldPos: { value: flameWorldPos.clone() },
    uRimWorldY: { value: rimWorldY },
    uFlicker: { value: 1.0 },
  };
  mat.userData.sssUniforms = sssUniforms;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFlameWorldPos = sssUniforms.uFlameWorldPos;
    shader.uniforms.uRimWorldY = sssUniforms.uRimWorldY;
    shader.uniforms.uFlicker = sssUniforms.uFlicker;

    shader.vertexShader =
      `varying vec3 vWaxWorldPos;\nvarying vec3 vWaxWorldNormal;\n` +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `
        #include <worldpos_vertex>
        vec4 waxWp = modelMatrix * vec4(transformed, 1.0);
        vWaxWorldPos = waxWp.xyz;
        vWaxWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader =
      `
      uniform vec3 uFlameWorldPos;
      uniform float uRimWorldY;
      uniform float uFlicker;
      varying vec3 vWaxWorldPos;
      varying vec3 vWaxWorldNormal;
      ` +
      shader.fragmentShader
        .replace(
          '#include <emissivemap_fragment>',
          `
          #include <emissivemap_fragment>
          // True 3D Beer-Lambert subsurface scattering through translucent beeswax
          vec3 toFlame = uFlameWorldPos - vWaxWorldPos;
          float distFlame = length(toFlame);
          vec3 flameDir = toFlame / max(distFlame, 0.001);
          vec3 viewDirW = normalize(cameraPosition - vWaxWorldPos);
          vec3 nW = normalize(vWaxWorldNormal);

          // Distance below melted crater rim (transmitted honey-amber glow decays richly down the wax body)
          float depthBelowRim = max(0.0, uRimWorldY - vWaxWorldPos.y);
          float radialFromWick = length(vWaxWorldPos.xz - uFlameWorldPos.xz);
          float opticalPath = distFlame * 0.78 + depthBelowRim * 2.15 + max(0.0, radialFromWick - 0.14) * 0.9;

          // Wavelength-dependent absorption coefficients (blue absorbs fastest, green mid, red/amber deepest)
          vec3 beerLambert = exp(-opticalPath * vec3(2.35, 5.45, 13.8));

          // Thin-wall rim backlighting where melted crater lip is narrow & illuminated from inside the bowl
          float rimZone = smoothstep(uRimWorldY - 0.22, uRimWorldY + 0.015, vWaxWorldPos.y);
          float thinLip = smoothstep(uRimWorldY - 0.075, uRimWorldY + 0.01, vWaxWorldPos.y);
          float backLight = pow(clamp(dot(viewDirW, -flameDir) * 0.5 + 0.5, 0.0, 1.0), 1.5);
          float grazeThin = pow(1.0 - abs(dot(nW, viewDirW)), 1.4);

          // Warm inner crater glow (velvety honey-amber, strictly unclipped film highlights)
          float craterInner = smoothstep(0.19, 0.06, radialFromWick) * rimZone;
          vec3 sssTint = mix(vec3(1.05, 0.38, 0.05), vec3(1.12, 0.62, 0.15), thinLip);

          vec3 sssRadiance =
            beerLambert * (0.58 + rimZone * (0.46 + backLight * 0.44 + grazeThin * 0.24) + craterInner * 0.30);
          totalEmissiveRadiance += sssRadiance * sssTint * uFlicker;
          `
        )
        .replace(
          '#include <lights_fragment_end>',
          `
          #include <lights_fragment_end>
          // Prevent inverse-square PointLight blow-out on the wax crater top (preserves concave relief & SSS color)
          reflectedLight.directDiffuse = reflectedLight.directDiffuse / (1.0 + reflectedLight.directDiffuse * 2.45);
          // Geometric self-occlusion: outer vertical wax wall below rim is shadowed from crater-nested flame
          float waxHeightMask = smoothstep(uRimWorldY - 0.52, uRimWorldY + 0.02, vWaxWorldPos.y);
          float upwardSlope = clamp(vWaxWorldNormal.y * 0.5 + 0.5, 0.0, 1.0);
          reflectedLight.directDiffuse *= mix(0.24, 0.52, waxHeightMask * 0.65 + upwardSlope * 0.35);
          reflectedLight.indirectDiffuse *= mix(0.42, 0.68, waxHeightMask);
          reflectedLight.directSpecular *= 0.35;
          `
        );
  };

  mat.customProgramCacheKey = () => 'beeswax-beer-lambert-sss-v3';
  return mat;
}

/**
 * Physically based 4-zone volumetric combustion candle flame GLSL shader:
 * 1. Dark vaporization hollow right around the braided wick (reveals charred wick & glowing red carbon ember inside)
 * 2. Translucent Swan-band sapphire-blue complete-combustion cup wrapping the oxygen-rich lower outer shell
 * 3. Planck blackbody incandescent soot belly (creamy 2600K core -> rich 1900K amber shell -> soft ember-orange tip)
 * 4. Soft gaseous optical-depth feathering (zero hard polygon/sticker silhouette) + calm indoor convection sway
 */
export function createPhysicalCandleFlameMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFlicker: { value: 1.0 },
      uStretch: { value: 1.0 },
      uSway: { value: new THREE.Vector2(0, 0) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlicker;
      uniform float uStretch;
      uniform vec2 uSway;

      varying float vHeight;
      varying float vRadial;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        // Normalized height along the slender flame teardrop (0 = base cup below wick tip, 1 = tapered tip)
        float h = clamp(position.y / 0.39, 0.0, 1.0);
        vHeight = h;
        vRadial = length(position.xz) / 0.064;

        vec3 pos = position;
        // Organic indoor buoyancy breathing (volume-preserving gentle height stretch)
        pos.y *= uStretch;
        pos.xz *= (1.0 + (1.0 - uStretch) * 0.45);

        // Graceful convection lean & subtle tip curl (base pinned strictly around braided wick)
        float bend = pow(h, 1.72);
        float tipCurlX = sin(uTime * 4.1 - h * 5.6) * 0.0046 * bend;
        float tipCurlZ = cos(uTime * 3.4 - h * 4.8) * 0.0036 * bend;
        pos.x += uSway.x * bend * 0.068 + tipCurlX;
        pos.z += uSway.y * bend * 0.052 + tipCurlZ;

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlicker;

      varying float vHeight;
      varying float vRadial;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

        // Soft optical thickness through glowing gas — smoothly vanishes to 0 well before mesh silhouette!
        float edgeFade = smoothstep(0.06, 0.34, ndotv);
        float gasDepth = pow(ndotv, 1.72) * edgeFade;
        float coreDepth = pow(ndotv, 2.35) * edgeFade;
        float shellRing = pow(1.0 - ndotv, 1.35) * smoothstep(0.05, 0.28, ndotv) * (1.0 - smoothstep(0.62, 0.96, ndotv));

        // Calm slow upward convection warmth
        float conv = 0.97 + 0.03 * sin(vHeight * 12.0 - uTime * 3.4);

        // Zone 1: Dark vaporization hollow around the braided wick (reveals dark wick & glowing red ember!)
        float centerMask = smoothstep(0.32, 0.92, ndotv);
        float wickHollow = mix(
          smoothstep(0.08, 0.30, vHeight),
          smoothstep(0.18, 0.44, vHeight),
          centerMask
        );

        // Zone 2: Translucent Swan-band sapphire/cobalt-blue complete-combustion cup cradling the base & lower flanks
        float blueBandY = smoothstep(0.01, 0.09, vHeight) * (1.0 - smoothstep(0.20, 0.36, vHeight));
        float blueCup = blueBandY * (0.40 * gasDepth + 1.30 * shellRing);
        vec3 blueColor = vec3(0.10, 0.38, 1.38) * blueCup * 1.02;

        // Zone 3: Planck blackbody incandescent carbon soot zone (rich unclipped amber sheath + luminous cream belly)
        float sootEnvelope = smoothstep(0.14, 0.38, vHeight) * (1.0 - smoothstep(0.72, 1.0, vHeight));
        float hotBelly =
          smoothstep(0.32, 0.56, vHeight) *
          (1.0 - smoothstep(0.70, 0.94, vHeight)) *
          coreDepth;
        float amberVeil = sootEnvelope * gasDepth;

        // Authentic blackbody color ramp calibrated for AgX filmic tone mapping
        vec3 tipEmber = vec3(1.02, 0.22, 0.015);
        vec3 richAmber = vec3(1.32, 0.60, 0.09);
        vec3 warmGold = vec3(1.48, 0.98, 0.36);
        vec3 creamCore = vec3(1.62, 1.40, 1.02);

        float midBand = smoothstep(0.20, 0.52, vHeight) * (1.0 - smoothstep(0.74, 0.99, vHeight));
        vec3 sootColor = mix(tipEmber, richAmber, midBand);
        sootColor = mix(sootColor, warmGold, smoothstep(0.28, 0.65, gasDepth) * midBand);
        sootColor = mix(sootColor, creamCore, clamp(hotBelly * 1.38, 0.0, 1.0));

        vec3 flameRadiance =
          sootColor * amberVeil * wickHollow * 1.08 * conv * uFlicker +
          blueColor;

        // Soft zero-alpha fade at very bottom base & wispy tip
        float verticalFade = smoothstep(0.0, 0.05, vHeight) * (1.0 - smoothstep(0.84, 1.0, vHeight));
        float alpha = clamp((amberVeil * wickHollow * 0.92 + blueCup * 0.75) * verticalFade, 0.0, 0.95);

        gl_FragColor = vec4(flameRadiance, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Generates plush micro-velvet bump map for the heirloom crimson ring box.
 */
export function createVelvetBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(808);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 7200; i++) {
    const v = 90 + Math.floor(rand() * 78);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates delicate crystalline frost ONLY along the extreme corners of the winter window pane
 * so the central Leica bokeh forest stays 100% crisp, clear, and zero-haze.
 */
export function createWindowFrostTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(2025);

  ctx.clearRect(0, 0, size, size);

  const edgeFrost = ctx.createRadialGradient(
    size * 0.5,
    size * 0.48,
    size * 0.38,
    size * 0.5,
    size * 0.5,
    size * 0.72
  );
  edgeFrost.addColorStop(0, 'rgba(210, 232, 255, 0)');
  edgeFrost.addColorStop(0.82, 'rgba(200, 226, 255, 0.04)');
  edgeFrost.addColorStop(1, 'rgba(220, 238, 255, 0.22)');
  ctx.fillStyle = edgeFrost;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 120; i++) {
    const x = rand() > 0.5 ? rand() * 52 : size - rand() * 52;
    const y = size - rand() * 68;
    const r = 4 + rand() * 14;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(232, 245, 255, 0.12)');
    g.addColorStop(1, 'rgba(210, 232, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates physically shaped spherical-lens refractive caustic arcs cast by the water-filled
 * crystal snow globe onto the interior snow floor (focused warm candle caustic on +X/+Z side,
 * subtle cool winter-window caustic on opposite arc).
 */
export function createGlassCausticTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.save();
  ctx.translate(cx, cy);

  // 1. Focused warm 1900K candle refraction caustic concentrated on the right-front snow curve
  ctx.filter = 'blur(8px)';
  ctx.strokeStyle = 'rgba(255, 186, 94, 0.42)';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.405, -0.45, 0.98);
  ctx.stroke();

  // Tight inner caustic focal cusp (brighter core from spherical aberration focusing)
  ctx.filter = 'blur(3px)';
  ctx.strokeStyle = 'rgba(255, 232, 178, 0.56)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.415, -0.25, 0.78);
  ctx.stroke();

  // Subtle Cauchy red-amber outer fringe
  ctx.filter = 'blur(4px)';
  ctx.strokeStyle = 'rgba(255, 128, 44, 0.28)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.432, -0.30, 0.85);
  ctx.stroke();

  // 2. Delicate cool winter night-window refracted arc along opposite left-rear snow curve
  ctx.filter = 'blur(7px)';
  ctx.strokeStyle = 'rgba(176, 212, 248, 0.28)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.42, 2.15, 3.45);
  ctx.stroke();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a realistic spherical water-lens refractive caustic crescent projected onto the
 * tabletop to the right of the music box (directly opposite the beeswax candle on the left).
 * Models real spherical aberration cusp focusing + subtle warm-red/gold chromatic fringe.
 */
export function createTableLensCausticTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  // Soft wide refractive fan exiting the water-filled glass dome toward +X
  const baseGlow = ctx.createRadialGradient(
    width * 0.48,
    height * 0.5,
    18,
    width * 0.52,
    height * 0.5,
    width * 0.44
  );
  baseGlow.addColorStop(0.0, 'rgba(255, 176, 78, 0.24)');
  baseGlow.addColorStop(0.48, 'rgba(255, 146, 46, 0.12)');
  baseGlow.addColorStop(1.0, 'rgba(255, 118, 22, 0.0)');
  ctx.fillStyle = baseGlow;
  ctx.fillRect(0, 0, width, height);

  // Sharp curved spherical-aberration focal cusp crescent (signature of glass sphere lens)
  ctx.save();
  ctx.translate(width * 0.24, height * 0.5);

  // Outer warm red-amber Cauchy chromatic fringe
  ctx.filter = 'blur(9px)';
  ctx.strokeStyle = 'rgba(255, 118, 32, 0.45)';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.44, -0.68, 0.68);
  ctx.stroke();

  // Luminous golden caustic cusp spine
  ctx.filter = 'blur(4px)';
  ctx.strokeStyle = 'rgba(255, 206, 118, 0.72)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.425, -0.52, 0.52);
  ctx.stroke();

  // Bright central focal pinch (highest photon density along the optical axis)
  ctx.filter = 'blur(3px)';
  ctx.strokeStyle = 'rgba(255, 240, 196, 0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.42, -0.22, 0.22);
  ctx.stroke();

  // Delicate secondary internal-reflection filament arc inside the primary caustic
  ctx.filter = 'blur(5px)';
  ctx.strokeStyle = 'rgba(255, 188, 92, 0.34)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.32, -0.44, 0.44);
  ctx.stroke();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface EngravedPlaqueMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
}

/**
 * Generates physically matched Albedo, Relief Bump, Brushed Roughness, and Etched Metalness maps
 * for the curved front brass music-box nameplate:
 * - Horizontally satin-brushed gleaming metal plate (low roughness ~0.24, high metalness ~0.94)
 * - Recessed acid-etched / oxidized-enamel lettering & filigree (sunken bump, matte roughness ~0.85,
 *   low dielectric metalness ~0.14) with bright chamfered catchlight edges.
 */
export function createEngravedPlaqueMaps(
  keepsake: CoupleKeepsake,
  finish: BaseFinish,
  maxAnisotropy: number
): EngravedPlaqueMaps {
  const palette = FINISH_PALETTES[finish];
  const width = 1024;
  const height = 384;
  const rand = seededRandom(418);

  const cCanvas = document.createElement('canvas');
  cCanvas.width = width;
  cCanvas.height = height;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = width;
  bCanvas.height = height;
  const bCtx = bCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = width;
  rCanvas.height = height;
  const rCtx = rCanvas.getContext('2d')!;

  const mCanvas = document.createElement('canvas');
  mCanvas.width = width;
  mCanvas.height = height;
  const mCtx = mCanvas.getContext('2d')!;

  // 1. Satin-brushed antique metal plate base (burnished bronze-gold, zero bright yellow clip)
  const grad = ctx.createLinearGradient(0, 0, width, height * 0.35);
  grad.addColorStop(0.0, palette.plaqueBgTop);
  grad.addColorStop(0.35, '#d6b064');
  grad.addColorStop(0.72, palette.plaqueBgTop);
  grad.addColorStop(1.0, palette.plaqueBgBottom);
  // Keep silver/rose-gold palettes faithful to their finish
  if (finish !== 'walnut_brass') {
    const g2 = ctx.createLinearGradient(0, 0, width, height * 0.35);
    g2.addColorStop(0.0, palette.plaqueBgBottom);
    g2.addColorStop(0.30, palette.plaqueBgTop);
    g2.addColorStop(0.65, palette.plaqueBgTop);
    g2.addColorStop(1.0, palette.plaqueBgBottom);
    ctx.fillStyle = g2;
  } else {
    ctx.fillStyle = grad;
  }
  ctx.fillRect(0, 0, width, height);

  // Mid-high flat metal height in bump, velvety satin roughness (~0.36 -> 92), metallic in metalness (~0.92 -> 235)
  bCtx.fillStyle = '#a8a8a8';
  bCtx.fillRect(0, 0, width, height);
  rCtx.fillStyle = '#5c5c5c';
  rCtx.fillRect(0, 0, width, height);
  mCtx.fillStyle = '#ebebeb';
  mCtx.fillRect(0, 0, width, height);

  // Fine horizontal satin-brushed micro-scratches (physical optical grain)
  for (let y = 0; y < height; y += 2) {
    const streak = rand();
    ctx.fillStyle = streak > 0.5 ? 'rgba(255,248,228,0.06)' : 'rgba(55,38,12,0.06)';
    ctx.fillRect(0, y, width, 1);

    const bv = 152 + Math.floor(streak * 32);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, width, 1);

    const rv = 76 + Math.floor(streak * 34);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, width, 1);
  }

  // Helper to carve an etched groove simultaneously into albedo, bump, roughness & metalness
  const drawEngravedStroke = (drawPath: (c: CanvasRenderingContext2D) => void, lw: number) => {
    // Chamfer catchlight below stroke on albedo & bump
    ctx.save();
    ctx.translate(0, 2);
    ctx.strokeStyle = 'rgba(255, 248, 224, 0.55)';
    ctx.lineWidth = lw;
    drawPath(ctx);
    ctx.restore();

    ctx.strokeStyle = palette.plaqueBorder;
    ctx.lineWidth = lw;
    drawPath(ctx);

    bCtx.save();
    bCtx.translate(0, 2);
    bCtx.strokeStyle = '#ececec';
    bCtx.lineWidth = lw;
    drawPath(bCtx);
    bCtx.restore();

    bCtx.strokeStyle = '#202020';
    bCtx.lineWidth = lw;
    drawPath(bCtx);

    rCtx.strokeStyle = '#dcdcdc';
    rCtx.lineWidth = lw + 1;
    drawPath(rCtx);

    mCtx.strokeStyle = '#242424';
    mCtx.lineWidth = lw + 1;
    drawPath(mCtx);
  };

  // 2. Recessed double-line frame molding
  drawEngravedStroke((c) => c.strokeRect(18, 18, width - 36, height - 36), 6);
  drawEngravedStroke((c) => c.strokeRect(36, 36, width - 72, height - 72), 2.5);

  // Subtle dark patina recess rings around corner positions (3D brass dome rivets sit on top in models.ts)
  const rivets = [
    [58, 58],
    [width - 58, 58],
    [58, height - 58],
    [width - 58, height - 58],
  ];
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28, 16, 4, 0.45)';
    ctx.fill();
    bCtx.beginPath();
    bCtx.arc(rx, ry, 14, 0, Math.PI * 2);
    bCtx.fillStyle = '#383838';
    bCtx.fill();
  }

  // 3. Deeply acid-etched couple calligraphy & anniversary inscription
  const coupleLabel = `${keepsake.partnerA.trim() || 'Lin'}  ♥  ${keepsake.partnerB.trim() || 'Su'}`;
  const drawEngravedText = (
    text: string,
    font: string,
    y: number,
    maxW: number
  ) => {
    [ctx, bCtx, rCtx, mCtx].forEach((c) => {
      c.font = font;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
    });

    // Bright chamfer catchlight along lower rim of carved characters
    ctx.fillStyle = 'rgba(255, 248, 224, 0.62)';
    ctx.fillText(text, width / 2, y + 3, maxW);
    ctx.fillStyle = palette.plaqueInk;
    ctx.fillText(text, width / 2, y, maxW);

    // Sunken relief in bump map (bright rim + dark carved floor)
    bCtx.fillStyle = '#f2f2f2';
    bCtx.fillText(text, width / 2, y + 3, maxW);
    bCtx.fillStyle = '#141414';
    bCtx.fillText(text, width / 2, y, maxW);

    // Matte oxidized ink in roughness & low-metalness maps
    rCtx.fillStyle = '#e0e0e0';
    rCtx.fillText(text, width / 2, y, maxW);

    mCtx.fillStyle = '#202020';
    mCtx.fillText(text, width / 2, y, maxW);
  };

  drawEngravedText(
    coupleLabel,
    '600 80px "Noto Serif SC", "Cormorant Garamond", Georgia, serif',
    132,
    width - 160
  );

  // Center filigree divider
  drawEngravedStroke((c) => {
    c.beginPath();
    c.moveTo(width * 0.24, 204);
    c.lineTo(width * 0.47, 204);
    c.moveTo(width * 0.53, 204);
    c.lineTo(width * 0.76, 204);
    c.stroke();
  }, 2.4);

  [ctx, bCtx, rCtx, mCtx].forEach((c, idx) => {
    c.fillStyle =
      idx === 0 ? palette.plaqueInk : idx === 1 ? '#181818' : idx === 2 ? '#dedede' : '#242424';
    c.beginPath();
    c.moveTo(width * 0.5, 195);
    c.lineTo(width * 0.509, 204);
    c.lineTo(width * 0.5, 213);
    c.lineTo(width * 0.491, 204);
    c.closePath();
    c.fill();
  });

  const days = calculateDaysTogether(keepsake.anniversaryDate);
  const dateDisplay = keepsake.anniversaryDate.replace(/-/g, '.');
  const subtitle = days
    ? `${keepsake.plaqueMotto.trim() || 'Winter With You'}  ·  ${dateDisplay}  ·  Day ${days}`
    : `${keepsake.plaqueMotto.trim() || 'Winter With You'}  ·  ${dateDisplay}`;

  drawEngravedText(
    subtitle,
    '600 35px "Cormorant Garamond", "Noto Serif SC", Georgia, serif',
    266,
    width - 140
  );

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  const metalnessMap = new THREE.CanvasTexture(mCanvas);
  metalnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap, metalnessMap };
}

/**
 * Convenience wrapper returning just the color texture when only the albedo is needed.
 */
export function createEngravedPlaqueTexture(
  keepsake: CoupleKeepsake,
  finish: BaseFinish,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const maps = createEngravedPlaqueMaps(keepsake, finish, maxAnisotropy);
  maps.bumpMap.dispose();
  maps.roughnessMap.dispose();
  maps.metalnessMap.dispose();
  return maps.map;
}

/**
 * Generates warm antique-ivory handmade cotton rag parchment envelope texture (never chalky bright white).
 */
export function createEnvelopeTexture(
  keepsake: CoupleKeepsake,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const width = 512;
  const height = 340;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(909);

  // Rich warm candlelit antique ivory cotton paper
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#dfd0b4');
  grad.addColorStop(0.55, '#d1be9e');
  grad.addColorStop(1, '#bda784');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Cotton paper pulp flecks & subtle edge aging vignette
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(98,70,42,0.08)' : 'rgba(255,248,236,0.11)';
    ctx.fillRect(rand() * width, rand() * height, 2 + rand() * 4, 1.2);
  }

  const edgeGrad = ctx.createRadialGradient(width / 2, height / 2, width * 0.25, width / 2, height / 2, width * 0.62);
  edgeGrad.addColorStop(0, 'rgba(80, 56, 32, 0)');
  edgeGrad.addColorStop(1, 'rgba(72, 48, 26, 0.16)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft shadow lip beneath folded envelope flap
  ctx.fillStyle = 'rgba(78, 54, 32, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.lineTo(width / 2, height * 0.59);
  ctx.lineTo(width, 5);
  ctx.lineTo(width, 0);
  ctx.lineTo(width / 2, height * 0.54);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(104, 76, 48, 0.36)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width / 2, height * 0.55);
  ctx.lineTo(width, 0);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(104, 76, 48, 0.24)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(width * 0.38, height * 0.44);
  ctx.moveTo(width, height);
  ctx.lineTo(width * 0.62, height * 0.44);
  ctx.stroke();

  ctx.fillStyle = '#362214';
  ctx.textAlign = 'center';
  ctx.font = 'italic 500 28px "Noto Serif SC", "Cormorant Garamond", serif';
  ctx.fillText(`致 ${keepsake.partnerB.trim() || '你'} · 圣诞亲启`, width / 2, height - 44, width - 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a physically layered radial contact ambient-occlusion disc texture:
 * crisp near-field contact crevice at the core transitioning smoothly into a soft penumbra.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.5);
  g.addColorStop(0.0, 'rgba(2, 1, 1, 0.98)');
  g.addColorStop(0.28, 'rgba(3, 2, 1, 0.84)');
  g.addColorStop(0.56, 'rgba(4, 2, 1, 0.44)');
  g.addColorStop(0.80, 'rgba(4, 2, 1, 0.14)');
  g.addColorStop(1.0, 'rgba(4, 2, 1, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}

/**
 * Generates a physically feathered directional soft cast-shadow texture (narrower dark umbra
 * near the occluder broadening smoothly into a soft area-light penumbra tail along +X).
 */
export function createDirectionalSoftShadowTexture(): THREE.CanvasTexture {
  const width = 384;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  // Layer 1: Broad feathery outer candle/key penumbra plume stretching along +X
  ctx.save();
  ctx.translate(width * 0.48, height * 0.5);
  ctx.scale(1.0, 0.62);
  const outer = ctx.createRadialGradient(0, 0, width * 0.04, 0, 0, width * 0.48);
  outer.addColorStop(0.0, 'rgba(3, 2, 1, 0.68)');
  outer.addColorStop(0.38, 'rgba(4, 2, 1, 0.42)');
  outer.addColorStop(0.72, 'rgba(4, 2, 1, 0.14)');
  outer.addColorStop(1.0, 'rgba(4, 2, 1, 0.0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Layer 2: Tighter, deeper umbra core anchored close to the occluding base (left-of-center)
  ctx.save();
  ctx.translate(width * 0.30, height * 0.5);
  ctx.scale(0.85, 0.68);
  const core = ctx.createRadialGradient(0, 0, width * 0.02, 0, 0, width * 0.30);
  core.addColorStop(0.0, 'rgba(2, 1, 1, 0.78)');
  core.addColorStop(0.50, 'rgba(3, 2, 1, 0.38)');
  core.addColorStop(1.0, 'rgba(3, 2, 1, 0.0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return new THREE.CanvasTexture(canvas);
}

/**
 * Generates a physically-aligned vertical cavity/crevice Ambient Occlusion map (`aoMap`)
 * for the turned walnut music-box LatheGeometry plinth (uv1.y: 0 = base skirt, 1 = top seat):
 * darkens the recessed moldings under the upper brass bezel & pearl beading, tucked upper
 * waist cove, lower brass molding groove, and bottom tabletop contact skirt.
 */
export function createPedestalCavityAOMap(): THREE.CanvasTexture {
  const width = 64;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Note: Canvas y = 0 maps to UV v = 1.0 (top seat under glass dome); y = height maps to v = 0.0 (bottom skirt)
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0.0, '#626262');  // v=1.00 inner top seat beneath snow floor
  g.addColorStop(0.11, '#585858'); // v=0.89 bezel seat crease
  g.addColorStop(0.20, '#686868'); // v=0.80 recessed crevice directly beneath beaded brass pearls & bezel collar
  g.addColorStop(0.29, '#c8c8c8'); // v=0.71 upper walnut shoulder catchlight
  g.addColorStop(0.37, '#707070'); // v=0.63 tucked overhang cove below upper lip
  g.addColorStop(0.46, '#f6f6f6'); // v=0.54 main walnut drum face (fully lit for wood grain & brass nameplate)
  g.addColorStop(0.58, '#efefef'); // v=0.42 lower drum face
  g.addColorStop(0.68, '#7a7a7a'); // v=0.32 concave groove directly above lower brass molding ring
  g.addColorStop(0.77, '#646464'); // v=0.23 contact crevice directly beneath lower brass molding ring
  g.addColorStop(0.86, '#a6a6a6'); // v=0.14 bottom rounded molding bead
  g.addColorStop(0.94, '#565656'); // v=0.06 deep tabletop skirt contact AO
  g.addColorStop(1.0, '#3a3a3a');  // v=0.00 underside of pedestal

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.channel = 1;
  return tex;
}

/**
 * Generates a crisp luminous bokeh orb texture for winter snow & diamond glints.
 */
export function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.38, 'rgba(248, 252, 255, 0.9)');
  g.addColorStop(0.72, 'rgba(230, 242, 255, 0.22)');
  g.addColorStop(1, 'rgba(220, 235, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates warm fireplace-lit mullioned chalet window panes with interior lace curtains & depth.
 */
export function createCabinWindowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Soft frosted warm-amber translucent resin glow-through (authentic low-lumen internal SMD LED)
  const g = ctx.createRadialGradient(size * 0.5, size * 0.66, 14, size * 0.5, size * 0.55, size * 0.68);
  g.addColorStop(0, '#e8a650');
  g.addColorStop(0.45, '#be6b22');
  g.addColorStop(0.82, '#76310b');
  g.addColorStop(1, '#381304');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(92, 36, 12, 0.42)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size * 0.36, 0);
  ctx.quadraticCurveTo(size * 0.2, size * 0.42, 0, size * 0.6);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(size * 0.64, 0);
  ctx.quadraticCurveTo(size * 0.8, size * 0.42, size, size * 0.6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#211107';
  ctx.fillRect(0, 0, size, 16);
  ctx.fillRect(0, size - 16, size, 16);
  ctx.fillRect(0, 0, 16, size);
  ctx.fillRect(size - 16, 0, 16, size);
  ctx.fillRect(size / 2 - 6, 0, 12, size);
  ctx.fillRect(0, size / 2 - 6, size, 12);

  ctx.fillStyle = 'rgba(235, 242, 255, 0.72)';
  ctx.fillRect(16, size - 24, size - 32, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Soft amber-gold radial glow texture for realistic beeswax candle, streetlamp & fairy light optical halos.
 */
export function createCandleGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(size / 2, size / 2, 1.5, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 252, 224, 1.0)');
  g.addColorStop(0.20, 'rgba(255, 198, 92, 0.68)');
  g.addColorStop(0.50, 'rgba(255, 128, 30, 0.20)');
  g.addColorStop(1, 'rgba(255, 96, 12, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Clean, artifact-free photographic blown-crystal glass dome optical reflection shell:
 * - Pure dielectric Schlick Fresnel (F0 = 0.043): 100% crystal-clear center, crisp thin grazing edge
 * - Live 3D-tracked candle flame reflection + delicate secondary glass-wall catchlight
 * - Whisper-subtle cool winter night skylight sheen on upper-right hemisphere (zero flat stickers)
 * - Warm 2700K recessed base-LED optical meniscus glow seated cleanly along the brass collar
 */
export function createOpticalGlassShellMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCandleWorldPos: { value: new THREE.Vector3(-2.77, 1.62, -0.314) },
      uFlicker: { value: 1.0 },
      uBaseGlow: { value: 1.0 },
      uIridescence: { value: 1.0 },
      uTime: { value: 0.0 },
      uWarmColor: { value: new THREE.Color(0xffaa4c) },
      uBaseGlowColor: { value: new THREE.Color(0xffaa4c) },
      uCoolColor: { value: new THREE.Color(0xc2d4e8) },
      uPrismWarm: { value: new THREE.Color(0xe6b57c) },
      uPrismCool: { value: new THREE.Color(0x88a8cc) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCandleWorldPos;
      uniform float uFlicker;
      uniform float uBaseGlow;
      uniform float uIridescence;
      uniform float uTime;
      uniform vec3 uWarmColor;
      uniform vec3 uBaseGlowColor;
      uniform vec3 uCoolColor;
      uniform vec3 uPrismWarm;
      uniform vec3 uPrismCool;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);

        // 1. Clean Dielectric Schlick Fresnel for blown crystal glass (n = 1.52 => F0 = 0.043)
        float oneMinus = 1.0 - ndotv;
        float fresnel = 0.043 + 0.957 * pow(oneMinus, 5.0);
        float outerCrystalRim = pow(oneMinus, 11.5);

        // Delicate subtle inner glass-wall reflection band (zero neon or thick opaque border)
        float innerWallBand =
          smoothstep(0.14, 0.23, ndotv) *
          smoothstep(0.34, 0.24, ndotv) *
          0.26;

        // Reflected ray for accurate spherical mirror optics
        vec3 R = reflect(-V, N);

        // 2. Live 3D-tracked Primary & Secondary Candle Flame Reflection on left glass curve
        vec3 toCandle = normalize(uCandleWorldPos - vWorldPos);
        vec3 H1 = normalize(toCandle + V);
        float ndoth1 = max(dot(N, H1), 0.0);
        float candleFrontCore = pow(ndoth1, 240.0);
        float candleFrontHalo = pow(ndoth1, 32.0) * 0.18;

        vec3 Ninner = normalize(N + vec3(0.05, -0.02, 0.01));
        float ndothInner = max(dot(Ninner, H1), 0.0);
        float candleDoubleImg = pow(ndothInner, 140.0) * 0.36;

        float candleMirrorWeight = (0.42 + 1.25 * fresnel) * uFlicker;

        // 3. Subtle warm internal candle bounce on opposite (+X) curved glass rim
        float rightInnerArc =
          smoothstep(0.20, 0.72, N.x) *
          smoothstep(-0.35, 0.45, -N.y) *
          (innerWallBand * 1.15 + pow(oneMinus, 4.5) * 0.22) *
          uFlicker;

        // 4. Whisper-subtle cool winter night skylight catchlight on upper-right curve
        vec3 winDir = normalize(vec3(0.68, 0.68, 0.36));
        float winDot = dot(R, winDir);
        float winPane = smoothstep(0.88, 0.945, winDot);
        float winMullionV = smoothstep(0.011, 0.028, abs(R.x - 0.62));
        float winMullionH = smoothstep(0.011, 0.028, abs(R.y - 0.63));
        float windowSpec = winPane * (0.14 + 0.86 * winMullionV * winMullionH) * (0.22 + 0.78 * fresnel);

        // 5. Crisp slender overhead catchlight arc
        vec3 topGlintDir = normalize(vec3(-0.52, 0.74, 0.44));
        float topGlint = pow(max(dot(R, topGlintDir), 0.0), 190.0) * (0.30 + 0.70 * fresnel);
        float topSheen = pow(max(dot(R, topGlintDir), 0.0), 36.0) * 0.08 * fresnel;

        // 6. Thick Crystal Base Meniscus catching subtle warm 2700K recessed base-LED glow
        float meniscusBand =
          smoothstep(-0.84, -1.12, vLocalPos.y) *
          smoothstep(-1.40, -1.10, vLocalPos.y);
        float meniscusGlint = meniscusBand * (0.30 + 0.82 * pow(oneMinus, 2.0));

        // Physically motivated left-warm (candle) vs right-cool (winter night) crystal tint
        float warmSide = smoothstep(0.32, -0.52, N.x);
        vec3 rimTint = mix(uPrismCool, uPrismWarm, warmSide * 0.86);

        // Thin-film Aurora Borealis (AB) dichroic crystal glass sheen along grazing curve & meniscus
        float filmPhase = ndotv * 2.4 + N.x * 0.72 + N.y * 0.58 + uTime * 0.12;
        vec3 abRaw = 0.54 + 0.46 * cos(6.28318 * (filmPhase + vec3(0.0, 0.30, 0.64)));
        vec3 abCrystal = mix(vec3(0.84, 0.88, 0.96), abRaw, 0.78);
        vec3 finalRimTint = mix(rimTint, abCrystal, uIridescence * 0.78);
        vec3 finalInnerTint = mix(mix(uPrismCool, uWarmColor, warmSide * 0.80), abCrystal, uIridescence * 0.72);
        vec3 finalMeniscusTint = mix(uBaseGlowColor, abCrystal * 1.08, uIridescence * 0.45);

        vec3 color =
          finalRimTint * (fresnel * (0.22 + 0.14 * uIridescence) + outerCrystalRim * (0.36 + 0.28 * uIridescence)) +
          finalInnerTint * innerWallBand * (0.36 + 0.26 * uIridescence) +
          uWarmColor * (candleFrontCore * 0.84 + candleDoubleImg * 0.42 + candleFrontHalo * 0.42) * candleMirrorWeight +
          vec3(1.0, 0.62, 0.20) * rightInnerArc * 0.24 +
          uCoolColor * (windowSpec * 0.16 + topGlint * 0.32 + topSheen * 0.7) +
          finalMeniscusTint * meniscusGlint * (0.30 + 0.24 * warmSide) * uFlicker * uBaseGlow;

        float alpha = clamp(
          fresnel * (0.20 + 0.10 * uIridescence) +
          outerCrystalRim * (0.32 + 0.18 * uIridescence) +
          innerWallBand * (0.18 + 0.12 * uIridescence) +
          (candleFrontCore * 0.58 + candleDoubleImg * 0.32 + candleFrontHalo * 0.18) * candleMirrorWeight +
          rightInnerArc * 0.20 +
          windowSpec * 0.15 +
          topGlint * 0.28 +
          meniscusGlint * 0.34 * uBaseGlow,
          0.0,
          0.78
        );

        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Physical cut-crystal dichroic glass shader for the faceted 3D Christmas tree star:
 * renders translucent glass depth, crisp diamond-cut per-facet Fresnel edges, sharp specular
 * facet glints, and physical thin-film iridescent rainbow dispersion across the 20 facets.
 */
export function createDichroicCrystalStarMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uPrismStrength: { value: 1.0 },
      uGlow: { value: 0.92 },
      uBaseColor: { value: new THREE.Color(0x9bc4f2) },
      uCandleWorldPos: { value: new THREE.Vector3(-2.77, 1.62, -0.314) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPrismStrength;
      uniform float uGlow;
      uniform vec3 uBaseColor;
      uniform vec3 uCandleWorldPos;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float oneMinus = 1.0 - ndotv;

        // Lead-crystal glass Fresnel (IOR = 1.72 -> F0 = 0.07)
        float fresnel = 0.07 + 0.93 * pow(oneMinus, 3.2);
        float edgeBevel = pow(oneMinus, 1.6);

        // Per-facet angle signature so each of the 20 cut-crystal facets refracts a distinct rainbow hue
        float facetSignature = N.x * 0.55 + N.y * 0.72 + N.z * 0.35;
        float filmPhase = ndotv * 1.15 + facetSignature * 0.65 + uTime * 0.14;
        vec3 rainbow = 0.54 + 0.46 * cos(6.28318 * (filmPhase + vec3(0.0, 0.32, 0.65)));
        vec3 crystalHue = mix(uBaseColor, rainbow, 0.78 * uPrismStrength);

        // Two crisp physical specular reflections (candle side + cool studio skylight)
        vec3 toCandle = normalize(uCandleWorldPos - vWorldPos);
        vec3 H1 = normalize(toCandle + V);
        float specCandle = pow(max(dot(N, H1), 0.0), 64.0);

        vec3 keyDir = normalize(vec3(0.45, 0.75, 0.52));
        vec3 H2 = normalize(keyDir + V);
        float specKey = pow(max(dot(N, H2), 0.0), 88.0);

        // Translucent crystal body: deeper colored refraction near center, bright crystalline Fresnel rim
        float radialDepth = clamp(length(vLocalPos.xy) / 0.125, 0.0, 1.0);
        vec3 internalTransmission = crystalHue * (0.28 + 0.42 * (1.0 - radialDepth)) * (0.22 + 0.78 * uGlow);
        vec3 facetRim = mix(vec3(0.95, 0.97, 1.0), crystalHue * 1.25, 0.55) * (fresnel * 0.88 + edgeBevel * 0.36) * (0.25 + 0.75 * uGlow);
        vec3 diamondGlints =
          vec3(1.0, 0.88, 0.72) * specCandle * 0.95 +
          mix(vec3(0.92, 0.96, 1.0), rainbow * 1.25, uPrismStrength * 0.65) * specKey * 1.35;

        vec3 finalColor = internalTransmission + facetRim + diamondGlints;

        // Genuine glass translucency: clearer in center facets, crisper opacity on grazing bevels & speculars
        float glassAlpha = clamp(
          0.34 + fresnel * 0.52 + (specCandle + specKey) * 0.45 + uGlow * 0.18,
          0.28,
          0.95
        );

        gl_FragColor = vec4(finalColor, glassAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Generates a high-resolution (640x780) CanvasTexture for the tabletop Polaroid instant print
 * or museum-matted antique brass photo frame, supporting both user-uploaded couple photos and
 * a handcrafted illustrated aurora-night keepsake portrait fallback.
 */
export function createPhotoFrameTexture(
  config: PhotoFrameConfig,
  keepsake: CoupleKeepsake,
  photoImg: HTMLImageElement | null,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const width = 640;
  const height = 780;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(config.style === 'polaroid' ? 2025 : 2026);
  const isPolaroid = config.style === 'polaroid';

  // 1. Warm tactile cotton-paper border (Polaroid) or cream museum mat board (Brass Frame)
  const paperGrad = ctx.createLinearGradient(0, 0, width, height);
  if (isPolaroid) {
    paperGrad.addColorStop(0, '#ebe2d0');
    paperGrad.addColorStop(0.55, '#e2d7c1');
    paperGrad.addColorStop(1, '#d5c7ae');
  } else {
    paperGrad.addColorStop(0, '#e4d8c2');
    paperGrad.addColorStop(1, '#d3c2a4');
  }
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, width, height);

  // Fine archival paper grain flecks
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(90, 68, 44, 0.055)' : 'rgba(255, 250, 240, 0.08)';
    ctx.fillRect(rand() * width, rand() * height, 2 + rand() * 3, 1.5);
  }

  // Photo aperture window bounds
  const padX = isPolaroid ? 42 : 56;
  const padTop = isPolaroid ? 46 : 56;
  const photoW = width - padX * 2;
  const photoH = isPolaroid ? 548 : 548;

  // Recessed inner bevel shadow around photo window
  ctx.fillStyle = 'rgba(28, 18, 10, 0.28)';
  ctx.fillRect(padX - 3, padTop - 3, photoW + 6, photoH + 6);

  ctx.save();
  ctx.beginPath();
  ctx.rect(padX, padTop, photoW, photoH);
  ctx.clip();

  if (photoImg) {
    const crop = computeCoverCrop(
      photoImg.naturalWidth || photoImg.width,
      photoImg.naturalHeight || photoImg.height,
      photoW,
      photoH
    );
    ctx.drawImage(photoImg, crop.sx, crop.sy, crop.sw, crop.sh, padX, padTop, photoW, photoH);

    // Subtle analog film warm shadow harmony
    const filmVignette = ctx.createRadialGradient(
      padX + photoW * 0.5,
      padTop + photoH * 0.45,
      photoW * 0.24,
      padX + photoW * 0.5,
      padTop + photoH * 0.5,
      photoW * 0.76
    );
    filmVignette.addColorStop(0, 'rgba(255, 244, 224, 0.02)');
    filmVignette.addColorStop(1, 'rgba(18, 12, 8, 0.22)');
    ctx.fillStyle = filmVignette;
    ctx.fillRect(padX, padTop, photoW, photoH);
  } else {
    // Handcrafted Nordic Aurora winter portrait illustration before user uploads a photo
    const sky = ctx.createLinearGradient(padX, padTop, padX, padTop + photoH);
    sky.addColorStop(0, '#091822');
    sky.addColorStop(0.36, '#13353e');
    sky.addColorStop(0.68, '#1e3942');
    sky.addColorStop(1, '#262029');
    ctx.fillStyle = sky;
    ctx.fillRect(padX, padTop, photoW, photoH);

    // Soft aurora ribbons across the night sky
    const aur1 = ctx.createRadialGradient(
      padX + photoW * 0.35,
      padTop + photoH * 0.26,
      12,
      padX + photoW * 0.42,
      padTop + photoH * 0.3,
      photoW * 0.6
    );
    aur1.addColorStop(0, 'rgba(92, 208, 178, 0.42)');
    aur1.addColorStop(0.45, 'rgba(116, 148, 214, 0.18)');
    aur1.addColorStop(1, 'rgba(10, 24, 34, 0)');
    ctx.fillStyle = aur1;
    ctx.fillRect(padX, padTop, photoW, photoH);

    const aur2 = ctx.createRadialGradient(
      padX + photoW * 0.72,
      padTop + photoH * 0.22,
      8,
      padX + photoW * 0.7,
      padTop + photoH * 0.24,
      photoW * 0.44
    );
    aur2.addColorStop(0, 'rgba(218, 132, 168, 0.26)');
    aur2.addColorStop(1, 'rgba(10, 24, 34, 0)');
    ctx.fillStyle = aur2;
    ctx.fillRect(padX, padTop, photoW, photoH);

    // Twinkling stars & falling snowflakes
    for (let i = 0; i < 68; i++) {
      const sx = padX + rand() * photoW;
      const sy = padTop + rand() * photoH * 0.78;
      const sr = 1 + rand() * 2.3;
      ctx.fillStyle = `rgba(246, 242, 232, ${0.28 + rand() * 0.62})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm glowing crescent moon & golden bokeh lamps
    ctx.fillStyle = '#f5dfb2';
    ctx.beginPath();
    ctx.arc(padX + photoW * 0.78, padTop + photoH * 0.2, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0e242e';
    ctx.beginPath();
    ctx.arc(padX + photoW * 0.805, padTop + photoH * 0.188, 23, 0, Math.PI * 2);
    ctx.fill();

    // Snow hills silhouette
    ctx.fillStyle = '#182732';
    ctx.beginPath();
    ctx.moveTo(padX, padTop + photoH);
    ctx.lineTo(padX, padTop + photoH * 0.74);
    ctx.quadraticCurveTo(padX + photoW * 0.32, padTop + photoH * 0.66, padX + photoW * 0.65, padTop + photoH * 0.74);
    ctx.quadraticCurveTo(padX + photoW * 0.85, padTop + photoH * 0.78, padX + photoW, padTop + photoH * 0.72);
    ctx.lineTo(padX + photoW, padTop + photoH);
    ctx.closePath();
    ctx.fill();

    // Warm glowing streetlamp bokeh behind the couple
    const lampGlow = ctx.createRadialGradient(
      padX + photoW * 0.5,
      padTop + photoH * 0.58,
      6,
      padX + photoW * 0.5,
      padTop + photoH * 0.58,
      155
    );
    lampGlow.addColorStop(0, 'rgba(255, 206, 132, 0.52)');
    lampGlow.addColorStop(0.5, 'rgba(235, 162, 86, 0.16)');
    lampGlow.addColorStop(1, 'rgba(235, 162, 86, 0)');
    ctx.fillStyle = lampGlow;
    ctx.fillRect(padX, padTop, photoW, photoH);

    // Romantic couple silhouette standing close beneath the winter light
    const cx = padX + photoW * 0.5;
    const groundY = padTop + photoH * 0.84;
    ctx.fillStyle = '#14151c';
    // Partner A (left, slightly taller)
    ctx.beginPath();
    ctx.arc(cx - 28, groundY - 124, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 56, groundY);
    ctx.lineTo(cx - 46, groundY - 98);
    ctx.quadraticCurveTo(cx - 28, groundY - 110, cx - 10, groundY - 96);
    ctx.lineTo(cx - 6, groundY);
    ctx.closePath();
    ctx.fill();

    // Partner B (right, leaning gently close)
    ctx.beginPath();
    ctx.arc(cx + 24, groundY - 112, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 4, groundY);
    ctx.lineTo(cx + 10, groundY - 88);
    ctx.quadraticCurveTo(cx + 26, groundY - 100, cx + 44, groundY - 86);
    ctx.lineTo(cx + 58, groundY);
    ctx.closePath();
    ctx.fill();

    // Subtle crimson & gold scarves catching the lamp light
    ctx.fillStyle = '#a82834';
    ctx.fillRect(cx + 10, groundY - 96, 28, 10);
    ctx.fillStyle = '#25523b';
    ctx.fillRect(cx - 42, groundY - 106, 28, 10);

    // Grounded snow foreground with subtle monogram
    const snowFg = ctx.createLinearGradient(padX, groundY - 10, padX, padTop + photoH);
    snowFg.addColorStop(0, '#c8d6e2');
    snowFg.addColorStop(1, '#9ab0c4');
    ctx.fillStyle = snowFg;
    ctx.beginPath();
    ctx.moveTo(padX, padTop + photoH);
    ctx.lineTo(padX, groundY - 4);
    ctx.quadraticCurveTo(cx, groundY - 16, padX + photoW, groundY - 2);
    ctx.lineTo(padX + photoW, padTop + photoH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(246, 232, 206, 0.85)';
    ctx.textAlign = 'center';
    ctx.font = '500 22px "Noto Serif SC", Georgia, serif';
    ctx.fillText(`${keepsake.partnerA} ♥ ${keepsake.partnerB}`, cx, padTop + 56);
  }
  ctx.restore();

  // Inner brass mat fillet line on brass-frame mode
  if (!isPolaroid) {
    ctx.strokeStyle = 'rgba(154, 114, 48, 0.72)';
    ctx.lineWidth = 3;
    ctx.strokeRect(padX - 6, padTop - 6, photoW + 12, photoH + 12);
  }

  // 2. Bottom Handwritten Date & Romantic Caption Strip
  const footerCenterY = padTop + photoH + (height - (padTop + photoH)) * 0.5;
  ctx.textAlign = 'center';
  ctx.fillStyle = isPolaroid ? '#332419' : '#3a2716';
  ctx.font = 'italic 600 32px "Noto Serif SC", "Cormorant Garamond", Georgia, serif';
  ctx.fillText(config.caption.trim() || '和你的第一个平安夜', width / 2, footerCenterY - 10, width - 96);

  ctx.fillStyle = isPolaroid ? '#7b6248' : '#7b5b34';
  ctx.font = '500 22px "Cormorant Garamond", "Noto Serif SC", Georgia, serif';
  ctx.fillText(config.dateText.trim() || '2024.12.24', width / 2, footerCenterY + 34, width - 110);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}


