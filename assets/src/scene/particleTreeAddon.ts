import * as THREE from 'three';

export type ParticleTreeMode = 'ice' | 'pink' | 'gold' | 'classic';
export type TreeTopperStyle = 'star' | 'heart' | 'photo';

export interface TreeCustomConfig {
  primaryHex: string;
  accentHex: string;
  brightness: number;
  flowSpeed: number;
  treeScale: number;
  topper: TreeTopperStyle;
  snowIntensity: number;
  syncAurora: boolean;
}

export interface TreeColorPreset {
  id: string;
  label: string;
  primaryHex: string;
  accentHex: string;
}

export const TREE_COLOR_PRESETS: TreeColorPreset[] = [
  { id: 'ice', label: '冰晶极光', primaryHex: '#52d4ff', accentHex: '#e6f9ff' },
  { id: 'pink', label: '樱花蜜桃', primaryHex: '#ff4da2', accentHex: '#ffd1ea' },
  { id: 'gold', label: '香槟金翠', primaryHex: '#ffcc52', accentHex: '#70f5c8' },
  { id: 'cyber', label: '赛博紫霓', primaryHex: '#9d4edd', accentHex: '#4cc9f0' },
  { id: 'crimson', label: '圣诞红金', primaryHex: '#e63946', accentHex: '#ffd166' },
  { id: 'aurora', label: '极光青粉', primaryHex: '#2ec4b6', accentHex: '#ff70a6' },
];

interface PaletteDef {
  deep: THREE.Color;
  mid: THREE.Color;
  tip: THREE.Color;
  bead: THREE.Color;
  star: number;
  emissive: number;
}

const PALETTES: Record<Exclude<ParticleTreeMode, 'classic'>, PaletteDef> = {
  ice: {
    deep: new THREE.Color(0x1f5696),
    mid: new THREE.Color(0x52d4ff),
    tip: new THREE.Color(0xf2fbff),
    bead: new THREE.Color(0xffffff),
    star: 0xa6e4ff,
    emissive: 0x46b8ff,
  },
  pink: {
    deep: new THREE.Color(0x881c58),
    mid: new THREE.Color(0xff4da2),
    tip: new THREE.Color(0xfff0f8),
    bead: new THREE.Color(0xffe6f4),
    star: 0xffb8dc,
    emissive: 0xff4da2,
  },
  gold: {
    deep: new THREE.Color(0x5c3c0e),
    mid: new THREE.Color(0xffcc52),
    tip: new THREE.Color(0xfff8e2),
    bead: new THREE.Color(0x70f5c8),
    star: 0xffe49a,
    emissive: 0xffb838,
  },
};

export class SnowGlobeParticleTree {
  public readonly group = new THREE.Group();
  private needleMat: THREE.ShaderMaterial;
  private ribbonMat: THREE.ShaderMaterial;
  private ribbon2Mat: THREE.ShaderMaterial;
  private trailMat: THREE.ShaderMaterial;
  private flareMat: THREE.ShaderMaterial;
  private cometOrbMat: THREE.ShaderMaterial;
  private cometOrbMesh: THREE.Mesh;
  private spiralCurve: THREE.CatmullRomCurve3;
  private starMat: THREE.MeshStandardMaterial;
  private starMesh: THREE.Mesh;
  private heartMesh: THREE.Mesh;
  private photoTopperGroup: THREE.Group;
  private photoTopperMat: THREE.MeshBasicMaterial;
  private photoTopperRingMat: THREE.MeshStandardMaterial;
  private photoTopperTex: THREE.Texture | null = null;
  private treeLight: THREE.PointLight;
  private disposables: Array<{ dispose: () => void }> = [];
  private ignitionT = 0;
  private activePalette: Exclude<ParticleTreeMode, 'classic'> = 'ice';
  private loopFlow = true;
  private brightness = 1.0;
  private flowSpeed = 1.0;
  private flowClock = 0;
  private topperStyle: TreeTopperStyle = 'star';

  constructor(pixelRatio: number) {
    const TREE_H = 1.42;
    const TREE_R = 0.44; // Slimmed cleanly to never clip into the adjacent log cabin!
    const TIERS = 11;
    const NEEDLE_COUNT = 38000;

    // 1. Soft colored interior PointLight so the particle tree casts real ice-blue / sakura-pink / gold glow onto snow & chalet!
    this.treeLight = new THREE.PointLight(PALETTES.ice.mid.getHex(), 1.65, 2.8, 1.8);
    this.treeLight.position.set(0, 0.78, 0.12);
    this.group.add(this.treeLight);

    // 2. 36,000 Crushed-Diamond Drooping Pine Needles + Base Swirl Skirt
    const pos = new Float32Array(NEEDLE_COUNT * 3);
    const ratioAttr = new Float32Array(NEEDLE_COUNT); // 0=deep, 0.5=mid, 1=frost tip
    const sizeAttr = new Float32Array(NEEDLE_COUNT);
    const phaseAttr = new Float32Array(NEEDLE_COUNT);
    const hAttr = new Float32Array(NEEDLE_COUNT);

    let idx = 0;
    const branches: Array<{ y0: number; ang: number; coneR: number; reach: number; w: number }> = [];
    let totalW = 0;
    for (let tier = 0; tier < TIERS; tier++) {
      const count = Math.round(18 - tier * 0.9);
      for (let b = 0; b < count; b++) {
        const uY = (tier + 0.06 + Math.random() * 0.85) / TIERS;
        const y0 = 0.12 + uY * TREE_H;
        const ang = (b / count) * Math.PI * 2 + tier * 0.62 + (Math.random() - 0.5) * 0.22;
        const coneR = TREE_R * Math.pow(Math.max(0.03, 1.0 - uY), 0.88);
        const reach = coneR * (0.86 + Math.random() * 0.22);
        const w = Math.pow(0.08 + reach, 1.38);
        branches.push({ y0, ang, coneR, reach, w });
        totalW += w;
      }
    }
    const branchBudget = Math.floor(NEEDLE_COUNT * 0.84);
    for (const br of branches) {
      const n = Math.min(NEEDLE_COUNT - idx, Math.max(30, Math.round((br.w / totalW) * branchBudget)));
      for (let k = 0; k < n && idx < NEEDLE_COUNT; k++) {
        const s = Math.pow(Math.random(), 0.7);
        const droop = -0.18 * s * s * br.reach;
        const spread = (0.025 + 0.065 * (1.0 - s * 0.5)) * (0.55 + br.coneR * 1.1);
        const side = (Math.random() - 0.5) * 2.0 * spread;
        const px = Math.cos(br.ang) * br.reach * s - Math.sin(br.ang) * side;
        const py = Math.max(0.04, br.y0 + droop + (Math.random() - 0.5) * 0.055);
        const pz = Math.sin(br.ang) * br.reach * s + Math.cos(br.ang) * side;
        pos[idx * 3] = px; pos[idx * 3 + 1] = py; pos[idx * 3 + 2] = pz;
        ratioAttr[idx] = Math.min(1, s * 0.92 + (Math.random() < 0.25 ? 0.35 : 0));
        const rSz = Math.random();
        sizeAttr[idx] = rSz > 0.972 ? (2.5 + Math.random() * 1.4) : (rSz > 0.72 ? (1.2 + Math.random() * 0.7) : (0.6 + Math.random() * 0.5));
        phaseAttr[idx] = Math.random() * Math.PI * 2;
        hAttr[idx] = Math.min(1, Math.max(0, (py - 0.04) / TREE_H));
        idx++;
      }
    }
    // Base luminous frost swirl skirt (kept strictly inside cabin clearance radius)
    while (idx < NEEDLE_COUNT) {
      const arm = idx % 3;
      const r = 0.05 + Math.pow(Math.random(), 0.78) * (TREE_R * 1.02);
      const a = arm * (Math.PI * 2 / 3) + 2.6 * Math.log(r * 6.0 + 0.8) + (Math.random() - 0.5) * 0.55;
      const py = Math.max(0.03, 0.06 + (1.0 - r / (TREE_R * 1.2)) * 0.18 + (Math.random() - 0.5) * 0.06);
      pos[idx * 3] = Math.cos(a) * r; pos[idx * 3 + 1] = py; pos[idx * 3 + 2] = Math.sin(a) * r;
      ratioAttr[idx] = 0.65 + Math.random() * 0.35;
      sizeAttr[idx] = 0.7 + Math.random() * 1.1;
      phaseAttr[idx] = Math.random() * Math.PI * 2;
      hAttr[idx] = Math.min(1, py / TREE_H);
      idx++;
    }

    const needleGeo = new THREE.BufferGeometry();
    needleGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    needleGeo.setAttribute('aRatio', new THREE.BufferAttribute(ratioAttr, 1));
    needleGeo.setAttribute('aSize', new THREE.BufferAttribute(sizeAttr, 1));
    needleGeo.setAttribute('aPhase', new THREE.BufferAttribute(phaseAttr, 1));
    needleGeo.setAttribute('aHNorm', new THREE.BufferAttribute(hAttr, 1));

    const p0 = PALETTES.ice;
    this.needleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(pixelRatio, 2) },
        uLitY: { value: 1.2 },
        uLoopFlow: { value: 1.0 },
        uBrightness: { value: 1.0 },
        uColDeep: { value: p0.deep.clone() },
        uColMid: { value: p0.mid.clone() },
        uColTip: { value: p0.tip.clone() },
      },
      vertexShader: /* glsl */ `
        attribute float aRatio; attribute float aSize; attribute float aPhase; attribute float aHNorm;
        uniform float uTime; uniform float uPixelRatio; uniform float uLitY; uniform float uLoopFlow; uniform float uBrightness;
        uniform vec3 uColDeep; uniform vec3 uColMid; uniform vec3 uColTip;
        varying vec3 vColor; varying float vAlpha; varying float vSpark;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(0.8, -mv.z);
          float lit = smoothstep(aHNorm - 0.05, aHNorm + 0.09, uLitY);
          float wave = exp(-pow((aHNorm - uLitY) * 14.0, 2.0)) * step(0.01, uLitY) * step(uLitY, 1.08);
          float loopPhase = fract(uTime * 0.30);
          float dLoop = abs(aHNorm - loopPhase);
          dLoop = min(dLoop, 1.0 - dLoop);
          float loopWave = exp(-dLoop * dLoop * 95.0) * lit * uLoopFlow;
          float tw = 0.66 + 0.34 * sin(uTime * 3.1 + aPhase);
          gl_PointSize = clamp(aSize * uPixelRatio * (14.8 / dist) * (0.65 + 0.48 * lit + wave * 0.55 + loopWave * 0.32), 1.8, 25.0);
          vec3 c = aRatio < 0.55 ? mix(uColDeep, uColMid, aRatio / 0.55) : mix(uColMid, uColTip, (aRatio - 0.55) / 0.45);
          vColor = (mix(uColDeep * 0.45, c * 1.72, lit) + vec3(0.85) * wave + mix(uColMid, vec3(1.0), 0.65) * loopWave * 0.55) * uBrightness;
          vAlpha = clamp(((0.20 + 0.62 * lit) * tw + wave * 0.45 + loopWave * 0.25) * (0.55 + 0.45 * uBrightness), 0.0, 1.0);
          vSpark = step(1.9, aSize) * max(lit, max(wave, loopWave));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vAlpha; varying float vSpark;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float r = length(uv) * 2.0;
          if (r > 1.0) discard;
          float core = exp(-r * r * 16.0);
          float halo = pow(max(0.0, 1.0 - r), 2.8) * 0.26;
          float star = 0.0;
          if (vSpark > 0.5) {
            float ax = abs(uv.x), ay = abs(uv.y);
            star = ((1.0 / (1.0 + ay * 34.0)) * smoothstep(0.5, 0.0, ax) +
                    (1.0 / (1.0 + ax * 34.0)) * smoothstep(0.5, 0.0, ay)) * 0.65;
          }
          float a = clamp((core * 1.1 + halo + star) * vAlpha, 0.0, 0.86);
          gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.5), a);
        }
      `,
    });
    const needlePts = new THREE.Points(needleGeo, this.needleMat);
    needlePts.renderOrder = 3;
    this.group.add(needlePts);
    this.disposables.push(needleGeo, this.needleMat);

    // 3. Twin Looping Luminous Spiral Guide Tracks + Comet Head Orb + 3,600 Reactive Stardust Pearls
    const rPts: THREE.Vector3[] = [];
    const rPts2: THREE.Vector3[] = [];
    for (let i = 0; i <= 180; i++) {
      const f = i / 180;
      const y = 0.09 + f * (TREE_H + 0.06);
      const r = TREE_R * Math.pow(Math.max(0.02, 1.0 - f), 0.88) * 1.05 + 0.028;
      const a = f * Math.PI * 2 * 4.6;
      rPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
      const a2 = a + Math.PI;
      const r2 = r * 1.04;
      rPts2.push(new THREE.Vector3(Math.cos(a2) * r2, y, Math.sin(a2) * r2));
    }
    const curve = new THREE.CatmullRomCurve3(rPts);
    this.spiralCurve = curve;
    const curve2 = new THREE.CatmullRomCurve3(rPts2);
    const ribGeo = new THREE.TubeGeometry(curve, 220, 0.0065, 6, false);
    const rib2Geo = new THREE.TubeGeometry(curve2, 200, 0.0042, 6, false);

    const makeRibbonMat = (phaseOffset: number, baseOpacity: number) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uProgress: { value: 1.0 },
          uLoopFlow: { value: 1.0 },
          uCol: { value: p0.mid.clone() },
          uPhaseOffset: { value: phaseOffset },
          uBaseOpacity: { value: baseOpacity },
        },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform float uProgress; uniform float uLoopFlow; uniform vec3 uCol;
          uniform float uPhaseOffset; uniform float uBaseOpacity;
          varying vec2 vUv;
          void main() {
            float rev = smoothstep(vUv.x - 0.02, vUv.x, uProgress);
            // Continuous looping comet pulses racing upward along the spiral track (when uLoopFlow > 0.5)
            float c1 = fract(uTime * 0.34 + uPhaseOffset);
            float c2 = fract(uTime * 0.34 + uPhaseOffset + 0.5);
            float d1 = fract(c1 - vUv.x);
            float comet1 = smoothstep(0.28, 0.0, d1) * exp(-d1 * 11.0);
            float d2 = fract(c2 - vUv.x);
            float comet2 = smoothstep(0.24, 0.0, d2) * exp(-d2 * 13.0) * 0.72;
            float headOnce = exp(-abs(vUv.x - uProgress) * 32.0) * step(uProgress, 0.99);
            float pulse = mix(headOnce, clamp(comet1 + comet2, 0.0, 1.4), uLoopFlow);
            float sh = 0.58 + 0.42 * sin(vUv.x * 58.0 - uTime * mix(3.2, 5.2, uLoopFlow));
            vec3 col = mix(uCol * 1.35, vec3(1.0), clamp(0.48 + pulse * 0.60, 0.0, 1.0));
            float baseOp = mix(uBaseOpacity * 1.35, uBaseOpacity, uLoopFlow);
            float alpha = rev * clamp(baseOp * sh + pulse * 1.12, 0.0, 1.0);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

    this.ribbonMat = makeRibbonMat(0.0, 0.42);
    this.ribbon2Mat = makeRibbonMat(0.5, 0.24);
    const ribMesh1 = new THREE.Mesh(ribGeo, this.ribbonMat);
    const ribMesh2 = new THREE.Mesh(rib2Geo, this.ribbon2Mat);
    ribMesh1.renderOrder = 4;
    ribMesh2.renderOrder = 4;
    this.group.add(ribMesh1, ribMesh2);
    this.disposables.push(ribGeo, rib2Geo, this.ribbonMat, this.ribbon2Mat);

    // Living 3D Comet Head Orb riding continuously along the luminous spiral track
    this.cometOrbMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uCol: { value: p0.mid.clone() }, uInt: { value: 1.0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mv.xy += position.xy;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uCol; uniform float uInt; varying vec2 vUv;
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p) * 2.0;
          if (r > 1.0) discard;
          float core = exp(-r * r * 26.0);
          float halo = pow(max(0.0, 1.0 - r), 2.4) * 0.55;
          float crossStar = (exp(-abs(p.y) * 44.0) * smoothstep(0.5, 0.0, abs(p.x)) +
                             exp(-abs(p.x) * 44.0) * smoothstep(0.5, 0.0, abs(p.y))) * 0.55;
          float a = clamp((core * 1.3 + halo + crossStar) * uInt, 0.0, 1.0);
          gl_FragColor = vec4(mix(uCol * 1.4, vec3(1.0), clamp(core + 0.35, 0.0, 1.0)), a);
        }
      `,
    });
    const cometOrbGeo = new THREE.PlaneGeometry(0.24, 0.24);
    this.cometOrbMesh = new THREE.Mesh(cometOrbGeo, this.cometOrbMat);
    this.cometOrbMesh.renderOrder = 6;
    this.group.add(this.cometOrbMesh);
    this.disposables.push(cometOrbGeo, this.cometOrbMat);

    const TRAIL_N = 3600;
    const tPos = new Float32Array(TRAIL_N * 3);
    const tSize = new Float32Array(TRAIL_N);
    const tU = new Float32Array(TRAIL_N);
    const tPhase = new Float32Array(TRAIL_N);
    for (let i = 0; i < TRAIL_N; i++) {
      const u = Math.random();
      const bp = (i % 3 === 0 ? curve2 : curve).getPointAt(u);
      const isBead = i % 10 === 0;
      const sr = isBead ? (0.008 + Math.random() * 0.024) : (0.004 + Math.pow(Math.random(), 1.5) * 0.052);
      const th = Math.random() * Math.PI * 2;
      const ph = (Math.random() - 0.5) * Math.PI;
      tPos[i * 3] = bp.x + Math.cos(th) * Math.cos(ph) * sr;
      tPos[i * 3 + 1] = bp.y + Math.sin(ph) * sr * 0.7;
      tPos[i * 3 + 2] = bp.z + Math.sin(th) * Math.cos(ph) * sr;
      tSize[i] = isBead ? (2.5 + Math.random() * 1.7) : (0.65 + Math.random() * 0.95);
      tU[i] = u;
      tPhase[i] = Math.random() * Math.PI * 2;
    }
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
    trailGeo.setAttribute('aSize', new THREE.BufferAttribute(tSize, 1));
    trailGeo.setAttribute('aU', new THREE.BufferAttribute(tU, 1));
    trailGeo.setAttribute('aPhase', new THREE.BufferAttribute(tPhase, 1));
    this.trailMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(pixelRatio, 2) },
        uProgress: { value: 1.0 },
        uLoopFlow: { value: 1.0 },
        uCol: { value: p0.bead.clone() },
      },
      vertexShader: /* glsl */ `
        attribute float aSize; attribute float aU; attribute float aPhase;
        uniform float uTime; uniform float uPixelRatio; uniform float uProgress; uniform float uLoopFlow;
        varying float vAlpha; varying float vBead;
        void main() {
          float rev = smoothstep(aU - 0.02, aU + 0.005, uProgress);
          float c1 = fract(uTime * 0.34);
          float c2 = fract(uTime * 0.34 + 0.5);
          float d1 = fract(c1 - aU);
          float d2 = fract(c2 - aU);
          float wakeLoop = smoothstep(0.24, 0.0, d1) * exp(-d1 * 10.0) + smoothstep(0.20, 0.0, d2) * exp(-d2 * 12.0) * 0.75;
          float wakeOnce = exp(-abs(aU - uProgress) * 18.0) * step(uProgress, 0.99);
          float wake = mix(wakeOnce, wakeLoop, uLoopFlow);
          vec3 p = position;
          p.y += sin(uTime * 2.5 + aPhase) * 0.009 + wake * 0.012;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float tw = 0.58 + 0.42 * sin(uTime * 4.2 + aPhase);
          gl_PointSize = clamp(aSize * uPixelRatio * (13.8 / max(0.8, -mv.z)) * (0.92 + wake * 1.15), 1.8, 26.0);
          vAlpha = rev * clamp(0.62 * tw + wake * 0.95, 0.0, 1.0);
          vBead = step(2.0, aSize);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; varying float vAlpha; varying float vBead;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float r = length(uv) * 2.0;
          if (r > 1.0) discard;
          float c = exp(-r * r * 16.0);
          float s = 0.0;
          if (vBead > 0.5) {
            float ax = abs(uv.x), ay = abs(uv.y);
            s = ((1.0 / (1.0 + ay * 34.0)) * smoothstep(0.5, 0.0, ax) +
                 (1.0 / (1.0 + ax * 34.0)) * smoothstep(0.5, 0.0, ay)) * 0.7;
          }
          gl_FragColor = vec4(mix(uCol, vec3(1.0), c * 0.65), clamp((c + s) * vAlpha, 0.0, 0.95));
        }
      `,
    });
    const trailPts = new THREE.Points(trailGeo, this.trailMat);
    trailPts.renderOrder = 4;
    this.group.add(trailPts);
    this.disposables.push(trailGeo, this.trailMat);

    // 4. Sculpted 3D Faceted Diamond 5-Point Apex Star + Optical Cross Flare
    const verts: number[] = [];
    const outerR = 0.145, innerR = 0.056, peakZ = 0.048;
    const ring: Array<[number, number]> = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      ring.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    for (let i = 0; i < 10; i++) {
      const a = ring[i], b = ring[(i + 1) % 10];
      verts.push(0, 0, peakZ, a[0], a[1], 0, b[0], b[1], 0);
      verts.push(0, 0, -peakZ, b[0], b[1], 0, a[0], a[1], 0);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    starGeo.computeVertexNormals();
    this.starMat = new THREE.MeshStandardMaterial({
      color: p0.star,
      emissive: p0.emissive,
      emissiveIntensity: 1.15,
      metalness: 0.75,
      roughness: 0.14,
      flatShading: true,
    });
    this.starMesh = new THREE.Mesh(starGeo, this.starMat);
    this.starMesh.position.y = TREE_H + 0.17;
    this.group.add(this.starMesh);

    // Optional 3D Heart Topper (shares starMat so it seamlessly follows custom colors)
    const heartShape = new THREE.Shape();
    heartShape.moveTo(0, -0.065);
    heartShape.bezierCurveTo(0.075, -0.015, 0.105, 0.055, 0.052, 0.088);
    heartShape.bezierCurveTo(0.022, 0.106, 0.0, 0.082, 0, 0.058);
    heartShape.bezierCurveTo(0.0, 0.082, -0.022, 0.106, -0.052, 0.088);
    heartShape.bezierCurveTo(-0.105, 0.055, -0.075, -0.015, 0, -0.065);
    const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    heartGeo.center();
    this.heartMesh = new THREE.Mesh(heartGeo, this.starMat);
    this.heartMesh.position.y = TREE_H + 0.17;
    this.heartMesh.visible = false;
    this.group.add(this.heartMesh);

    // Optional 3D Luminous Photo Medallion Topper (circular portrait + glowing gold/accent bevel ring)
    this.photoTopperGroup = new THREE.Group();
    this.photoTopperGroup.position.y = TREE_H + 0.21;
    this.photoTopperGroup.visible = false;

    const photoDiscGeo = new THREE.CircleGeometry(0.115, 48);
    this.photoTopperMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    const photoDiscMesh = new THREE.Mesh(photoDiscGeo, this.photoTopperMat);
    photoDiscMesh.renderOrder = 6;
    this.photoTopperGroup.add(photoDiscMesh);

    const photoRingGeo = new THREE.TorusGeometry(0.118, 0.011, 14, 48);
    this.photoTopperRingMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: p0.emissive,
      emissiveIntensity: 0.95,
      metalness: 0.85,
      roughness: 0.18,
    });
    const photoRingMesh = new THREE.Mesh(photoRingGeo, this.photoTopperRingMat);
    this.photoTopperGroup.add(photoRingMesh);
    this.group.add(this.photoTopperGroup);

    // Preload default demo couple photo so switching to 'photo' topper shows an instant result
    this.setTopperPhotoUrl('./demo-photos/photo_01.jpg');

    this.disposables.push(
      starGeo,
      heartGeo,
      photoDiscGeo,
      photoRingGeo,
      this.starMat,
      this.photoTopperMat,
      this.photoTopperRingMat
    );

    this.flareMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uCol: { value: p0.mid.clone() }, uInt: { value: 1.0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mv.xy += position.xy;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uCol; uniform float uInt; varying vec2 vUv;
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p) * 2.0;
          float core = exp(-r * r * 38.0);
          float h = exp(-abs(p.y) * 68.0) * smoothstep(0.5, 0.0, abs(p.x)) * 0.78;
          float v = exp(-abs(p.x) * 58.0) * smoothstep(0.42, 0.0, abs(p.y)) * 0.52;
          float a = clamp((core * 1.1 + h + v) * (0.88 + 0.12 * sin(uTime * 3.0)) * uInt, 0.0, 0.9);
          gl_FragColor = vec4(mix(uCol, vec3(1.0), clamp(core + h * 0.6, 0.0, 1.0)), a);
        }
      `,
    });
    const flareGeo = new THREE.PlaneGeometry(0.95, 0.65);
    const flareMesh = new THREE.Mesh(flareGeo, this.flareMat);
    flareMesh.position.y = TREE_H + 0.17;
    flareMesh.renderOrder = 5;
    this.group.add(flareMesh);
    this.disposables.push(flareGeo, this.flareMat);
  }

  public setLoopFlow(enabled: boolean) {
    this.loopFlow = enabled;
    const v = enabled ? 1.0 : 0.0;
    this.needleMat.uniforms.uLoopFlow.value = v;
    this.ribbonMat.uniforms.uLoopFlow.value = v;
    this.ribbon2Mat.uniforms.uLoopFlow.value = v;
    this.trailMat.uniforms.uLoopFlow.value = v;
    this.cometOrbMesh.visible = enabled;
  }

  public setPalette(palette: Exclude<ParticleTreeMode, 'classic'>, replayIgnition = true) {
    this.activePalette = palette;
    const p = PALETTES[palette];
    this.needleMat.uniforms.uColDeep.value.copy(p.deep);
    this.needleMat.uniforms.uColMid.value.copy(p.mid);
    this.needleMat.uniforms.uColTip.value.copy(p.tip);
    this.ribbonMat.uniforms.uCol.value.copy(p.mid);
    this.ribbon2Mat.uniforms.uCol.value.copy(p.bead);
    this.cometOrbMat.uniforms.uCol.value.copy(p.mid);
    this.trailMat.uniforms.uCol.value.copy(p.bead);
    this.flareMat.uniforms.uCol.value.copy(p.mid);
    this.starMat.color.setHex(p.star);
    this.starMat.emissive.setHex(p.emissive);
    this.treeLight.color.copy(p.mid);
    if (replayIgnition) this.ignitionT = 0;
  }

  public setCustomColors(primaryHex: string, accentHex: string, replayIgnition = false) {
    const primary = new THREE.Color(primaryHex);
    const accent = new THREE.Color(accentHex);
    const deep = primary.clone().multiplyScalar(0.36);
    const tip = accent.clone().lerp(new THREE.Color(0xffffff), 0.52);
    const starCol = accent.clone().lerp(new THREE.Color(0xffffff), 0.28);

    this.needleMat.uniforms.uColDeep.value.copy(deep);
    this.needleMat.uniforms.uColMid.value.copy(primary);
    this.needleMat.uniforms.uColTip.value.copy(tip);
    this.ribbonMat.uniforms.uCol.value.copy(primary);
    this.ribbon2Mat.uniforms.uCol.value.copy(accent);
    this.cometOrbMat.uniforms.uCol.value.copy(accent);
    this.trailMat.uniforms.uCol.value.copy(accent);
    this.flareMat.uniforms.uCol.value.copy(accent);
    this.starMat.color.copy(starCol);
    this.starMat.emissive.copy(accent);
    this.photoTopperRingMat.emissive.copy(accent);
    this.treeLight.color.copy(primary);
    if (replayIgnition) this.ignitionT = 0;
  }

  public setTopperPhotoUrl(url: string) {
    const loader = new THREE.TextureLoader();
    loader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      // Center-crop square cover mapping so portraits never stretch inside the circular medallion
      const img = tex.image as { width?: number; height?: number } | undefined;
      if (img?.width && img?.height) {
        const aspect = img.width / img.height;
        if (aspect > 1) {
          tex.repeat.set(1 / aspect, 1);
          tex.offset.set((1 - 1 / aspect) / 2, 0);
        } else if (aspect < 1) {
          tex.repeat.set(1, aspect);
          tex.offset.set(0, (1 - aspect) / 2);
        }
      }
      tex.needsUpdate = true;
      if (this.photoTopperTex) {
        this.photoTopperTex.dispose();
      }
      this.photoTopperTex = tex;
      this.photoTopperMat.map = tex;
      this.photoTopperMat.needsUpdate = true;
    });
  }

  public setCustomParams(params: {
    brightness?: number;
    flowSpeed?: number;
    treeScale?: number;
    topper?: TreeTopperStyle;
  }) {
    if (typeof params.brightness === 'number') {
      this.brightness = Math.max(0.4, Math.min(2.2, params.brightness));
      this.needleMat.uniforms.uBrightness.value = this.brightness;
    }
    if (typeof params.flowSpeed === 'number') {
      this.flowSpeed = Math.max(0.2, Math.min(2.8, params.flowSpeed));
    }
    if (typeof params.treeScale === 'number') {
      const s = Math.max(0.7, Math.min(1.25, params.treeScale));
      this.group.scale.setScalar(s);
    }
    if (params.topper) {
      this.topperStyle = params.topper;
      this.starMesh.visible = params.topper === 'star';
      this.heartMesh.visible = params.topper === 'heart';
      this.photoTopperGroup.visible = params.topper === 'photo';
    }
  }

  public update(dt: number, elapsed: number) {
    if (!this.group.visible) return;
    this.ignitionT = Math.min(2.4, this.ignitionT + dt);
    this.flowClock += dt * this.flowSpeed;
    const t = this.flowClock;
    const prog = Math.min(1.0, this.ignitionT / 1.2);
    this.needleMat.uniforms.uTime.value = t;
    this.needleMat.uniforms.uLitY.value = prog * 1.15;
    this.treeLight.intensity = (1.45 * prog + Math.sin(elapsed * 2.4) * 0.14) * this.brightness;
    this.ribbonMat.uniforms.uTime.value = t;
    this.ribbonMat.uniforms.uProgress.value = prog;
    this.ribbon2Mat.uniforms.uTime.value = t;
    this.ribbon2Mat.uniforms.uProgress.value = prog;
    this.trailMat.uniforms.uTime.value = t;
    this.trailMat.uniforms.uProgress.value = prog;

    // Move the living 3D Comet Head Orb continuously along the spiral guide track (only when loopFlow is on)
    const cometU = (t * 0.34) % 1.0;
    if (this.loopFlow) {
      const cometPos = this.spiralCurve.getPointAt(cometU);
      this.cometOrbMesh.position.copy(cometPos);
      const orbVis = cometU <= prog ? 1.0 : 0.0;
      this.cometOrbMat.uniforms.uInt.value = orbVis * (0.85 + 0.35 * Math.sin(t * 9.0)) * this.brightness;
    }

    // Apex star/heart bursts softly each time a looping comet reaches the top (when loopFlow is on)
    const apexPulse =
      this.loopFlow && cometU > 0.88 ? Math.sin(((cometU - 0.88) / 0.12) * Math.PI) * 0.65 : 0.0;
    this.flareMat.uniforms.uTime.value = t;
    this.flareMat.uniforms.uInt.value =
      Math.min(1.0, Math.max(0.0, (prog - 0.78) / 0.22)) * (1.0 + apexPulse) * this.brightness;
    this.starMat.emissiveIntensity = (1.15 + apexPulse * 1.1) * this.brightness;
    this.photoTopperRingMat.emissiveIntensity = (0.95 + apexPulse * 0.8) * this.brightness;
    this.starMesh.rotation.y = t * 0.65;
    this.heartMesh.rotation.y = t * 0.65;
    this.photoTopperGroup.rotation.y = Math.sin(t * 0.85) * 0.42;
  }

  public dispose() {
    if (this.photoTopperTex) this.photoTopperTex.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}
