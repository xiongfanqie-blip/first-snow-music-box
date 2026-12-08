import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  stepSnowParticle,
  type BaseFinish,
  type CameraPreset,
  type CoupleKeepsake,
  type SnowParticleState,
  type TreeLightMode,
} from '../utils/keepsake';
import {
  buildCompleteDiorama,
  DOME_CENTER_Y,
  DOME_RADIUS,
  SNOW_FLOOR_Y,
  type SceneRefs,
} from './models';
import {
  createCandlelitEnvironment,
  createEngravedPlaqueMaps,
  createEnvelopeTexture,
  createPhotoFrameTexture,
  createSnowflakeTexture,
  FINISH_PALETTES,
} from './textures';
import { computeCandleDynamics } from '../utils/candlePhysics';
import type { PhotoFrameConfig } from '../utils/photoFrameStorage';
import {
  SnowGlobeParticleTree,
  type ParticleTreeMode,
  type TreeCustomConfig,
} from './particleTreeAddon';
import { DEFAULT_ALBUM_PHOTOS, type AlbumPhotoItem } from './floatingAlbumAddon';
import { SnowGlobeMagicEffects } from './magicEffectsAddon';
import { SnowGlobeFunnyFigurines, type FigurineMode } from './funnyFigurinesAddon';
import type { SimGestureState } from '../components/SimulatedGestureHud';

export type HotspotAction =
  | 'music'
  | 'letter'
  | 'ringbox'
  | 'tree'
  | 'candle'
  | 'wishes'
  | 'photoframe'
  | 'memory';

export interface SceneCallbacks {
  onHotspotClick: (action: HotspotAction, meta?: { memoryId?: string }) => void;
  onHoverChange: (label: string | null) => void;
  onContextLost: (lost: boolean) => void;
  onCinemaState?: (state: SimGestureState) => void;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [0.18, 2.96, 7.22], target: [0.02, 1.56, 0.0] },
  couple: { pos: [0.14, 1.98, 2.98], target: [0.0, 1.48, 0.34] },
  mechanism: { pos: [2.75, 1.48, 2.55], target: [0.32, 0.70, 0.14] },
  keepsake: { pos: [3.12, 2.08, 2.48], target: [2.36, 0.30, 0.06] },
  photoframe: { pos: [3.26, 1.24, 2.05], target: [3.08, 0.56, -0.06] },
};

// Exclusively uses the Nordic Aurora Christmas Eve (极光平安夜) lighting rig
const AURORA_ATMOSPHERE = {
  bg: 0x03080b,
  fogDensity: 0.0065,
  keyColor: 0x8ac8b2,
  keyIntensity: 7.2,
  hemiSky: 0x265850,
  hemiGround: 0x181119,
  hemiIntensity: 0.20,
  rimColor: 0xe2ae72,
  rimIntensity: 0.52,
  exposure: 1.02,
};

/**
 * Kodak Vision3 500T cinema film-stock post shader (linear space, before OutputPass):
 * - Restraint cinema desaturation (eliminates digital/dreamy oversaturation)
 * - Filmic shadow cool-slate anchor & smooth warm highlight shoulder rolloff
 * - Organic fine 35mm celluloid luminance grain
 */
const Cinema35mmGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = max(tex.rgb - vec3(0.0016), vec3(0.0));

      // 1. Filmic soft highlight shoulder rolloff (medium-format highlight preservation)
      col = col / (vec3(1.0) + col * 0.20);

      // 2. Natural photographic color restraint
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, 0.94);

      // 3. Subtle Portra/500T split-tone: clean slate shadows, creamy tungsten highlights
      vec3 shadowTint = vec3(0.96, 0.98, 1.03);
      vec3 highlightTint = vec3(1.02, 1.00, 0.96);
      col *= mix(shadowTint, highlightTint, smoothstep(0.04, 0.55, luma));

      // 4. Ultra-fine organic 35mm film grain (whisper-subtle, zero digital noise)
      float grain = (hash12(gl_FragCoord.xy + fract(uTime * 8.3) * 100.0) - 0.5) * 0.011;
      float grainWeight = smoothstep(0.0, 0.08, luma) * (1.0 - smoothstep(0.55, 1.2, luma));
      col += grain * grainWeight;

      gl_FragColor = vec4(max(col, vec3(0.0)), tex.a);
    }
  `,
};

function detectSoftwareGl(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) || '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

// Pre-allocated scratch math helpers (zero GC in render loop)
const _dummy = new THREE.Object3D();
const _vec2 = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _colorA = new THREE.Color();

/**
 * Physically-based Ground-Truth Ambient Occlusion (GTAO / SSAO) pass that excludes
 * transparent glass domes, flames, sprites, snowflakes, caustics, and invisible hitboxes
 * from its internal normal/depth GBuffer so AO cleanly darkens ONLY solid opaque contact
 * crevices inside the snow globe and across the music box & tabletop.
 */
class OpaqueOnlyGTAOPass extends GTAOPass {
  private hiddenForAO: THREE.Object3D[] = [];

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime?: number,
    maskActive?: boolean
  ) {
    const hidden = this.hiddenForAO;
    hidden.length = 0;

    this.scene.traverse((obj) => {
      if (!obj.visible) return;
      if (obj.userData.excludeFromAO || obj instanceof THREE.Sprite || obj instanceof THREE.Points || obj instanceof THREE.Line) {
        obj.visible = false;
        hidden.push(obj);
        return;
      }
      if (obj instanceof THREE.Mesh) {
        const mat = obj.material;
        const isTransparentOrHidden = Array.isArray(mat)
          ? mat.every((m) => !m.visible || m.transparent || !m.depthWrite)
          : !mat.visible || mat.transparent || !mat.depthWrite;
        if (isTransparentOrHidden) {
          obj.visible = false;
          hidden.push(obj);
        }
      }
    });

    try {
      super.render(renderer, writeBuffer, readBuffer, deltaTime as number, maskActive as boolean);
    } finally {
      for (let i = 0; i < hidden.length; i++) {
        hidden[i].visible = true;
      }
      hidden.length = 0;
    }
  }
}

const _prismColorB = new THREE.Color();
const _prismBase = new THREE.Color();
const _prismStar = new THREE.Color();
const _prismCircuit = new THREE.Color();
const _ornamentWorldPos = new THREE.Vector3();

export class SnowGlobeScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private gtaoPass: OpaqueOnlyGTAOPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private filmGradePass: ShaderPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private refs: SceneRefs;
  private maxAnisotropy: number;

  // Lighting refs
  private keyLight: THREE.SpotLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private candleLight: THREE.PointLight;
  private baseUplight: THREE.PointLight;
  private streetlampLight: THREE.PointLight;
  private cabinHearthLight: THREE.PointLight;

  // Snow instanced meshes
  private domeSnowMesh: THREE.InstancedMesh;
  private domeSnowParticles: SnowParticleState[] = [];
  private domeSnowScales: Float32Array;
  private windowSnowMesh: THREE.InstancedMesh;
  private windowSnowPositions: Float32Array;
  private windowSnowSpeeds: Float32Array;

  // Dynamic state
  private currentFinish: BaseFinish;
  private currentKeepsake: CoupleKeepsake;
  private currentPhotoFrame: PhotoFrameConfig;
  private photoFrameRequestSeq = 0;
  private activeMemoryId: string | null = null;
  private musicPlaying = false;
  private ringBoxOpen = false;
  private ringBoxAngle = 0;
  private treeLightMode: TreeLightMode = 'twinkle';
  private particleTree: SnowGlobeParticleTree | null = null;
  private magicEffects: SnowGlobeMagicEffects | null = null;
  private funnyFigurines: SnowGlobeFunnyFigurines | null = null;
  private snowShakeEnergy = 0;
  private ringShowcaseActive = false;
  private ringShowcaseBlend = 0;
  private ringHomeLocalPos = new THREE.Vector3();
  private ringHomeCaptured = false;
  private albumPhotos: AlbumPhotoItem[] = DEFAULT_ALBUM_PHOTOS.map((x) => ({ ...x }));
  private activeAlbumIndex = 0;
  private cinemaPhotoStep = -1;
  private particleTreeMode: ParticleTreeMode = 'ice';
  private cinemaMode = false;
  private cinemaTime = 0;
  private cinemaStage = -1;
  private cinemaLastEmitMs = 0;
  private baseFov = 37;
  private twinkleStartSec = 0;
  private candleBreezeEnergy = 0;
  private customBackdropTex: THREE.Texture | null = null;
  private cameraGoal: CameraGoal | null = null;
  private lastHoverCheck = 0;
  private pointerDownPos = { x: 0, y: 0 };

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private extraDisposables: Array<{ dispose: () => void }> = [];

  constructor(
    container: HTMLElement,
    initial: {
      keepsake: CoupleKeepsake;
      finish: BaseFinish;
      cameraPreset: CameraPreset;
      photoFrame: PhotoFrameConfig;
      customBackdropDataUrl?: string | null;
    },
    callbacks: SceneCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentKeepsake = initial.keepsake;
    this.currentFinish = initial.finish;
    this.currentPhotoFrame = initial.photoFrame;
    this.isSoftwareGl = detectSoftwareGl();

    // 1. Renderer setup (AgX photographic tone mapping prevents harsh yellow/white highlight clip)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: this.isSoftwareGl,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = AURORA_ATMOSPHERE.exposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    // PCFShadowMap honors per-light shadow.radius for velvety physically soft penumbras in Three.js r187+
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);

    // 2. Scene, Ultra-Clean Minimal Depth & Calibrated Candlelit Studio PMREM Environment
    this.scene = new THREE.Scene();
    const atm = AURORA_ATMOSPHERE;
    this.scene.background = new THREE.Color(atm.bg);
    this.scene.fog = new THREE.FogExp2(atm.bg, atm.fogDensity);

    const envTarget = createCandlelitEnvironment(this.renderer);
    this.scene.environment = envTarget.texture;
    this.scene.environmentIntensity = 0.50;
    this.extraDisposables.push(envTarget);

    // 3. Macro Product-Photography Camera & OrbitControls (37° telephoto lens on desktop, 56° mobile portrait)
    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(aspect < 0.75 ? 56 : 37, aspect, 0.1, 45);
    const preset = CAMERA_PRESETS[initial.cameraPreset];
    this.camera.position.set(...preset.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...preset.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.3;
    this.controls.maxDistance = 9.0;
    this.controls.minPolarAngle = 0.28;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.update();

    this.controls.addEventListener('start', this.onUserOrbitStart);

    // 4. Motivated Cinema Lighting Rig (Single Candle-Side Key SpotLight + Window Back-Rim + Negative Fill)
    this.hemiLight = new THREE.HemisphereLight(atm.hemiSky, atm.hemiGround, atm.hemiIntensity);
    this.scene.add(this.hemiLight);

    // Primary motivated key coming from the left candle side with true distance falloff onto right shadow
    this.keyLight = new THREE.SpotLight(
      atm.keyColor,
      atm.keyIntensity,
      18,
      Math.PI / 3.8,
      0.82,
      1.45
    );
    this.keyLight.position.set(-3.8, 3.6, 3.3);
    this.keyLight.target.position.set(0.0, 1.32, 0.0);
    this.scene.add(this.keyLight.target);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1.8;
    this.keyLight.shadow.camera.far = 13.5;
    this.keyLight.shadow.focus = 0.85;
    this.keyLight.shadow.radius = 4.5;
    this.keyLight.shadow.bias = -0.00025;
    this.keyLight.shadow.normalBias = 0.018;
    this.scene.add(this.keyLight);

    // Cool overcast winter night window back-rim sculpting ONLY the rear-right edges & silhouettes
    this.rimLight = new THREE.DirectionalLight(atm.rimColor, atm.rimIntensity);
    this.rimLight.position.set(2.6, 3.8, -6.4);
    this.scene.add(this.rimLight);

    // Localized physically-decaying 1900K beeswax candlelight positioned at luminous soot belly
    this.candleLight = new THREE.PointLight(0xff8c2a, 2.85, 7.2, 2.0);
    this.candleLight.position.set(-2.77, 1.62, -0.314);
    this.candleLight.castShadow = false;
    this.scene.add(this.candleLight);

    // Authentic recessed bottom-mounted 2700K warm-white SMD LED uplighting inside the frosted snow base
    // Gently illuminates the underside of the couple, spruce boughs & chalet eaves from below
    this.baseUplight = new THREE.PointLight(0xffb866, 1.05, 2.8, 2.0);
    this.baseUplight.position.set(0.0, 1.09, 0.14);
    this.scene.add(this.baseUplight);

    // Whisper-subtle miniature streetlamp fiber-optic pinpoint (not an interior floodlight!)
    this.streetlampLight = new THREE.PointLight(0xffaa48, 0.22, 1.6, 2.0);
    this.streetlampLight.position.set(-0.84, 2.36, 0.20);
    this.scene.add(this.streetlampLight);

    // Soft translucent resin chalet window light-leak onto bench & stepping stones
    this.cabinHearthLight = new THREE.PointLight(0xff8a2a, 0.24, 1.8, 2.0);
    this.cabinHearthLight.position.set(0.42, 1.46, -0.06);
    this.scene.add(this.cabinHearthLight);

    // Soft cool/warm directional fill (avoids heavy LTC RectAreaLight HLSL compilation stall on D3D11)
    if (!this.isSoftwareGl) {
      const coolWindowFill = new THREE.DirectionalLight(0x88aad0, 0.22);
      coolWindowFill.position.set(2.8, 3.6, -3.5);
      this.scene.add(coolWindowFill);
    }

    // 5. Build Hero Snow Globe + Photorealistic Tabletop Diorama
    const plaqueMaps = createEngravedPlaqueMaps(
      initial.keepsake,
      initial.finish,
      this.maxAnisotropy
    );
    const envTex = createEnvelopeTexture(initial.keepsake, this.maxAnisotropy);
    const photoFrameTex = createPhotoFrameTexture(
      initial.photoFrame,
      initial.keepsake,
      null,
      this.maxAnisotropy
    );
    this.extraDisposables.push(
      plaqueMaps.map,
      plaqueMaps.bumpMap,
      plaqueMaps.roughnessMap,
      plaqueMaps.metalnessMap,
      envTex,
      photoFrameTex
    );

    this.refs = buildCompleteDiorama(this.scene, {
      finish: initial.finish,
      isSoftwareGl: this.isSoftwareGl,
      maxAnisotropy: this.maxAnisotropy,
      plaqueMaps,
      envelopeTexture: envTex,
      photoFrameTexture: photoFrameTex,
      photoFrameStyle: initial.photoFrame.style,
      onTextureReady: () => {
        if (!this.disposed && this.isSoftwareGl) {
          this.renderer.render(this.scene, this.camera);
        }
      },
    });

    this.setPhotoFrameConfig(initial.photoFrame);

    if (initial.customBackdropDataUrl) {
      this.setCustomBackdrop(initial.customBackdropDataUrl);
    }

    // Fused Crushed-Diamond 3D Particle Christmas Tree inside the Glass Snow Globe!
    this.particleTree = new SnowGlobeParticleTree(this.renderer.getPixelRatio());
    this.particleTree.group.position.set(-0.54, 0.08, -0.34);
    this.refs.turntableGroup.add(this.particleTree.group);
    this.setParticleTreeMode('ice');

    // Magic Effects Addon (Window Aurora + Fireworks, Starlight Projection, Candle Wish Smoke & Fireflies)
    this.magicEffects = new SnowGlobeMagicEffects();
    this.scene.add(this.magicEffects.group);

    // Playful Comedy Figurines Addon (Chubby Cartoon Yellow Dino duo & Penguin-Ducky duo)
    this.funnyFigurines = new SnowGlobeFunnyFigurines();
    this.refs.turntableGroup.add(this.funnyFigurines.group);

    // Apply initial iridescent crystal-prism lighting before first frame
    this.applyInteriorLighting(0);

    // 6. Instanced Swirling Snowflakes inside the Glass Dome (understated physical snow)
    const flakeTex = createSnowflakeTexture();
    const flakeGeo = new THREE.SphereGeometry(0.01, 6, 5);
    const flakeMat = new THREE.MeshBasicMaterial({
      color: 0xd6dfe8,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const domeFlakeCount = 280;
    this.domeSnowMesh = new THREE.InstancedMesh(flakeGeo, flakeMat, domeFlakeCount);
    this.domeSnowMesh.frustumCulled = false;
    this.domeSnowMesh.renderOrder = 5;
    this.domeSnowMesh.userData.excludeFromAO = true;
    this.domeSnowScales = new Float32Array(domeFlakeCount);

    for (let i = 0; i < domeFlakeCount; i++) {
      const u = (i + 0.5) / domeFlakeCount;
      const theta = i * 2.399963;
      const phi = Math.acos(1 - 2 * u);
      const r = Math.cbrt(((i * 37) % 100) / 100) * (DOME_RADIUS * 0.88);
      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = Math.max(SNOW_FLOOR_Y + 0.08, DOME_CENTER_Y + r * Math.cos(phi));
      const z = r * Math.sin(phi) * Math.sin(theta);

      this.domeSnowParticles.push({
        x,
        y,
        z,
        vx: 0,
        vy: -0.2,
        vz: 0,
        phase: i * 0.71,
        speed: 0.65 + ((i * 19) % 10) * 0.08,
      });
      this.domeSnowScales[i] = 0.52 + ((i * 13) % 10) * 0.088;
    }
    this.refs.globeRoot.add(this.domeSnowMesh);

    // 7. Quiet Ambient Falling Snowflakes just outside the Window
    const winFlakeCount = 72;
    const winFlakeGeo = new THREE.PlaneGeometry(0.085, 0.085);
    const winFlakeMat = new THREE.MeshBasicMaterial({
      map: flakeTex,
      color: 0x9aa9bc,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.windowSnowMesh = new THREE.InstancedMesh(winFlakeGeo, winFlakeMat, winFlakeCount);
    this.windowSnowMesh.frustumCulled = false;
    this.windowSnowMesh.userData.excludeFromAO = true;
    this.windowSnowPositions = new Float32Array(winFlakeCount * 3);
    this.windowSnowSpeeds = new Float32Array(winFlakeCount);
    for (let i = 0; i < winFlakeCount; i++) {
      this.windowSnowPositions[i * 3] = (((i * 73) % 100) / 100 - 0.5) * 9.0;
      this.windowSnowPositions[i * 3 + 1] = (((i * 41) % 100) / 100) * 6.5 + 0.3;
      this.windowSnowPositions[i * 3 + 2] = -4.28 - (((i * 17) % 10) / 10) * 0.16;
      this.windowSnowSpeeds[i] = 0.25 + ((i * 23) % 10) * 0.04;
    }
    this.scene.add(this.windowSnowMesh);
    this.extraDisposables.push(flakeTex, flakeGeo, flakeMat, winFlakeGeo, winFlakeMat);

    // 8. Medium-Format Film + Bloom Post-Processing on GPU (fast interactive startup, zero 30s GTAO shader stall)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.032,
        0.24,
        1.65
      );
      this.composer.addPass(this.bloomPass);
      this.filmGradePass = new ShaderPass(Cinema35mmGradeShader);
      this.composer.addPass(this.filmGradePass);
      this.composer.addPass(new OutputPass());
    }

    // Bind events
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onWebglContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onWebglContextRestored);

    this.lastTimeMs = performance.now();
    this.tick();
  }

  private onUserOrbitStart = () => {
    this.cameraGoal = null;
  };

  private onWebglContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onWebglContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private onResize = () => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 240);
    const aspect = width / height;
    this.baseFov = aspect < 0.75 ? 56 : 37;
    if (!this.cinemaMode) {
      this.camera.fov = this.baseFov;
    }
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.gtaoPass) {
      this.gtaoPass.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private updatePointerNdc(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _vec2.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _vec2.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  };

  private onPointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 6) return;

    this.updatePointerNdc(e);
    _raycaster.setFromCamera(_vec2, this.camera);
    const hits = _raycaster.intersectObjects(this.refs.interactiveMeshes, false);
    if (hits.length > 0) {
      const action = hits[0].object.userData.action as HotspotAction | undefined;
      if (action) {
        const memoryId = hits[0].object.userData.memoryId as string | undefined;
        this.callbacks.onHotspotClick(action, memoryId ? { memoryId } : undefined);
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 75) return;
    this.lastHoverCheck = now;

    this.updatePointerNdc(e);
    _raycaster.setFromCamera(_vec2, this.camera);
    const hits = _raycaster.intersectObjects(this.refs.interactiveMeshes, false);
    if (hits.length > 0) {
      const label = (hits[0].object.userData.label as string) || null;
      this.renderer.domElement.style.cursor = 'pointer';
      this.callbacks.onHoverChange(label);
    } else {
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onHoverChange(null);
    }
  };

  // --- Public Control API ---

  public triggerCandleBreeze(strength = 0.88) {
    this.candleBreezeEnergy = Math.min(1.0, Math.max(this.candleBreezeEnergy, strength));
  }

  public setCustomBackdrop(dataUrl: string | null) {
    const mat = this.refs.windowBackdropMat;
    if (!dataUrl) {
      mat.map = this.refs.defaultWindowBackdropTex;
      mat.color.setHex(0x5c6a7a);
      mat.needsUpdate = true;
      if (this.customBackdropTex) {
        this.customBackdropTex.dispose();
        this.customBackdropTex = null;
      }
      if (this.isSoftwareGl && !this.disposed) {
        this.renderer.render(this.scene, this.camera);
      }
      return;
    }

    const img = new Image();
    img.onload = () => {
      if (this.disposed) return;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = this.maxAnisotropy;
      tex.needsUpdate = true;

      const prev = this.customBackdropTex;
      this.customBackdropTex = tex;
      mat.map = tex;
      // Balanced moody night-window exposure so uploaded memories read clearly behind frost & snow without glaring
      mat.color.setHex(0x949ba6);
      mat.needsUpdate = true;
      prev?.dispose();

      if (this.isSoftwareGl) {
        this.renderer.render(this.scene, this.camera);
      }
    };
    img.src = dataUrl;
  }

  public setMusicPlaying(playing: boolean) {
    this.musicPlaying = playing;
  }

  public setRingBoxOpen(open: boolean) {
    this.ringBoxOpen = open;
  }

  public setTreeLightMode(mode: TreeLightMode) {
    this.treeLightMode = mode;
    if (mode === 'twinkle') {
      this.twinkleStartSec = this.elapsedSec;
    }
    this.applyInteriorLighting(this.elapsedSec);
    if (this.isSoftwareGl && !this.disposed) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public setParticleTreeMode(mode: ParticleTreeMode) {
    this.particleTreeMode = mode;
    const isParticle = mode !== 'classic';
    if (this.refs?.classicTreeGroup) {
      this.refs.classicTreeGroup.visible = !isParticle;
    }
    if (this.particleTree) {
      this.particleTree.group.visible = isParticle;
      if (isParticle) {
        this.particleTree.setPalette(mode, true);
      }
    }
  }

  public setParticleRibbonLoop(enabled: boolean) {
    this.particleTree?.setLoopFlow(enabled);
  }

  public setTopperPhotoUrl(url: string) {
    this.particleTree?.setTopperPhotoUrl(url);
  }

  public setFigurineMode(mode: FigurineMode) {
    if (this.refs?.coupleGroup) {
      this.refs.coupleGroup.visible = mode === 'couple';
    }
    this.funnyFigurines?.setMode(mode);
  }

  public async setCustomFigurineFile(file: File) {
    if (!this.funnyFigurines) return;
    await this.funnyFigurines.setCustomFigurineFile(file);
    this.setFigurineMode('custom');
  }

  public setCustomTreeStyle(cfg: Partial<TreeCustomConfig>) {
    if (cfg.primaryHex && cfg.accentHex) {
      // Ensure particle tree is visible when user picks custom colors
      if (this.particleTreeMode === 'classic') {
        this.particleTreeMode = 'ice';
        if (this.refs?.classicTreeGroup) this.refs.classicTreeGroup.visible = false;
        if (this.particleTree) this.particleTree.group.visible = true;
      }
      this.particleTree?.setCustomColors(cfg.primaryHex, cfg.accentHex, false);
      if (cfg.syncAurora !== false) {
        this.magicEffects?.setAuroraColors(cfg.primaryHex, cfg.accentHex);
      }
    }
    if (cfg.syncAurora === false) {
      this.magicEffects?.resetAuroraColors();
    }
    this.particleTree?.setCustomParams({
      brightness: cfg.brightness,
      flowSpeed: cfg.flowSpeed,
      treeScale: cfg.treeScale,
      topper: cfg.topper,
    });
    if (typeof cfg.snowIntensity === 'number') {
      const ratio = Math.max(0, Math.min(2.0, cfg.snowIntensity)) / 2.0;
      const domeMax = this.domeSnowParticles.length;
      const winMax = this.windowSnowSpeeds.length;
      this.domeSnowMesh.count = Math.round(domeMax * Math.min(1, ratio * 1.15));
      this.windowSnowMesh.count = Math.round(winMax * Math.min(1, ratio * 1.15));
    }
  }

  public setAuroraFireworks(enabled: boolean) {
    this.magicEffects?.setAuroraFireworks(enabled);
  }

  public launchFirework() {
    this.magicEffects?.launchFirework();
  }

  public launchHeartFirework() {
    this.magicEffects?.launchHeartFirework();
  }

  public setRingShowcase(active: boolean) {
    this.ringShowcaseActive = active;
    if (active) {
      this.ringBoxOpen = true;
    }
  }

  /** Smoothly orbits the 3D Snow Globe Music Box in sync with Two-Hand Cupping gesture (-1..1). */
  public applyGestureOrbit(normX: number, normY: number) {
    if (this.cinemaMode) return;
    const azimuth = THREE.MathUtils.clamp(normX, -1, 1) * 1.15;
    const elev = THREE.MathUtils.clamp(normY, -1, 1);
    const radius = 6.95;
    const targetY = 2.65 + elev * 1.35;
    const targetPos = new THREE.Vector3(
      Math.sin(azimuth) * radius,
      Math.max(1.15, Math.min(4.6, targetY)),
      Math.cos(azimuth) * radius
    );
    this.cameraGoal = {
      position: targetPos,
      target: new THREE.Vector3(0.02, 1.56, 0),
    };
  }

  public setStarProjection(enabled: boolean) {
    this.magicEffects?.setStarProjection(enabled);
  }

  public triggerCandleWish() {
    this.triggerCandleBreeze(1.0);
    this.magicEffects?.triggerCandleWish();
  }

  public triggerSnowShake(strength = 1.0) {
    this.snowShakeEnergy = Math.min(2.2, this.snowShakeEnergy + strength);
  }

  public nextAlbumPhotoOnDesk() {
    this.showAlbumPhotoOnDesk(this.activeAlbumIndex + 1);
  }

  public setAlbumCustomPhotos(urls: string[]) {
    if (!urls.length) {
      this.albumPhotos = DEFAULT_ALBUM_PHOTOS.map((x) => ({ ...x }));
    } else {
      this.albumPhotos = urls.map((url, idx) => ({
        url,
        date: this.currentPhotoFrame.dateText || '2026.12.24',
        caption: idx === 0 ? this.currentPhotoFrame.caption : `我们的瞬间 #${idx + 1}`,
      }));
    }
    this.activeAlbumIndex = 0;
    this.showAlbumPhotoOnDesk(0);
  }

  private showAlbumPhotoOnDesk(index: number) {
    if (!this.albumPhotos.length) return;
    const item = this.albumPhotos[((index % this.albumPhotos.length) + this.albumPhotos.length) % this.albumPhotos.length];
    this.activeAlbumIndex = index % this.albumPhotos.length;
    this.setPhotoFrameConfig({
      ...this.currentPhotoFrame,
      photoDataUrl: item.url,
      dateText: item.date,
      caption: item.caption,
    });
  }

  public setCinemaMode(active: boolean) {
    this.cinemaMode = active;
    if (active) {
      this.cinemaTime = 0;
      this.cinemaStage = -1;
      this.cinemaPhotoStep = -1;
      this.cameraGoal = null;
      this.musicPlaying = true;
      this.setParticleTreeMode('ice');
      this.ringBoxOpen = false;
      this.ringShowcaseActive = false;
      this.magicEffects?.setAuroraFireworks(false);
      this.magicEffects?.setStarProjection(false);
      this.setCustomBackdrop(null);
      this.showAlbumPhotoOnDesk(0);
    } else {
      this.ringShowcaseActive = false;
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
      this.setCameraPreset('overview');
    }
  }

  /** Exact deterministic seek for 1:1 locked 4K 60fps video capture (eliminates chunk drift completely!). */
  public seekCinemaTimeExact(targetSec: number) {
    if (!this.cinemaMode) this.setCinemaMode(true);
    this.cinemaTime = targetSec % 45.0;
    this.elapsedSec = targetSec;
    this.cinemaLastEmitMs = -9999;
    this.updateCinemaCamera(1 / 60, true);
  }

  private updateCinemaCamera(dt: number, exactMode = false) {
    const DURATION = 45.0;
    if (!exactMode) {
      this.cinemaTime = (this.cinemaTime + dt) % DURATION;
    }
    const ct = this.cinemaTime;

    // 45-Second 8-Feature Full Showcase Choreography (compact, high-density, ZERO wasted seconds!):
    // 0.0-4.0s  (0): Opening hero + Ice tree ignition + Snowstorm Vortex Shake
    // 4.0-7.5s  (1): Left candlelight sweep + Snowstorm swirl
    // 7.5-10.0s (2): Tree #1 — Ice-Crystal Blue Particle Tree + looping luminous comet spiral
    // 10.0-12.5 (3): Tree #2 — Sakura Pink Particle Tree
    // 12.5-15.0 (4): Tree #3 — Champagne Gold Particle Tree
    // 15.0-17.5 (5): Tree #4 — Classic Physical Pine Tree with glowing fairy lights
    // 17.5-21.0 (6): SHORT & PUNCHY (3.5s!) 57-Facet Diamond Ring Flying 360° Close-Up!
    // 21.0-22.0 (7): Diamond Ring glides smoothly back into velvet box
    // 22.0-27.5 (8): Window Flowing Aurora + Pink Heart Firework + Multi-Color New Year Fireworks!
    // 27.5-33.5 (9): Desktop Polaroid 3-Photo Cycle -> Switch to Walnut-Gold Heirloom Frame + Brass Plaque
    // 33.5-39.5(10): Left Beeswax Candle Blow-Out (curling smoke + 420 golden wish fireflies + tabletop starlight projection!)
    // 39.5-45.0(11): Window Custom Backdrop Switch (Aurora/Fireworks Sky) + Grand Symmetrical Pull-Back!
    const stage =
      ct < 4.0 ? 0 :
      ct < 7.5 ? 1 :
      ct < 10.0 ? 2 :
      ct < 12.5 ? 3 :
      ct < 15.0 ? 4 :
      ct < 17.5 ? 5 :
      ct < 21.0 ? 6 :
      ct < 22.0 ? 7 :
      ct < 27.5 ? 8 :
      ct < 33.5 ? 9 :
      ct < 39.5 ? 10 : 11;

    if (stage !== this.cinemaStage) {
      this.cinemaStage = stage;
      if (stage === 0) {
        this.setParticleTreeMode('ice');
        this.ringBoxOpen = false;
        this.ringShowcaseActive = false;
        this.magicEffects?.setAuroraFireworks(false);
        this.magicEffects?.setStarProjection(false);
        this.setCustomBackdrop(null);
      } else if (stage === 1) {
        this.triggerSnowShake(1.55);
        this.triggerCandleBreeze(0.65);
      } else if (stage === 2) {
        this.setParticleTreeMode('ice');
      } else if (stage === 3) {
        this.setParticleTreeMode('pink');
      } else if (stage === 4) {
        this.setParticleTreeMode('gold');
      } else if (stage === 5) {
        this.setParticleTreeMode('classic');
      } else if (stage === 6) {
        this.setParticleTreeMode('gold');
        this.ringBoxOpen = true;
        this.ringShowcaseActive = true;
      } else if (stage === 7) {
        this.ringShowcaseActive = false;
      } else if (stage === 8) {
        this.setParticleTreeMode('pink');
        this.magicEffects?.setAuroraFireworks(true);
        this.magicEffects?.launchHeartFirework();
        this.magicEffects?.launchFirework();
      } else if (stage === 9) {
        this.setParticleTreeMode('gold');
        this.ringBoxOpen = true;
      } else if (stage === 10) {
        this.setParticleTreeMode('ice');
        this.triggerCandleWish();
        this.magicEffects?.setStarProjection(true);
      } else if (stage === 11) {
        this.setCustomBackdrop('/demo-photos/photo_02.jpg');
        this.magicEffects?.launchHeartFirework();
        this.magicEffects?.launchFirework();
      }
    }

    // Extra celebratory firework bursts during 22-27.5s so fireworks stay super rich on screen!
    if (ct >= 24.2 && ct < 24.28) {
      this.magicEffects?.launchHeartFirework();
      this.magicEffects?.launchFirework();
    }

    // Cycle 3 AI photos + switch from Polaroid -> Walnut-Gold Heirloom Frame during 27.5-33.5s
    if (ct >= 27.5 && ct < 33.6) {
      const photoStep = ct < 29.4 ? 0 : ct < 31.4 ? 1 : 2;
      if (photoStep !== this.cinemaPhotoStep && this.albumPhotos.length > 1) {
        this.cinemaPhotoStep = photoStep;
        const item = this.albumPhotos[photoStep % this.albumPhotos.length];
        this.setPhotoFrameConfig({
          ...this.currentPhotoFrame,
          style: photoStep >= 2 ? 'brass' : 'polaroid',
          photoDataUrl: item.url,
          dateText: item.date,
          caption: item.caption,
        });
      }
    } else if (ct < 1.0 && this.currentPhotoFrame.style !== 'polaroid') {
      this.setPhotoFrameConfig({ ...this.currentPhotoFrame, style: 'polaroid' });
    }

    // Emit synced state to bottom-left Simulated Gesture HUD
    const nowMs = performance.now();
    if (this.callbacks.onCinemaState && (exactMode || nowMs - this.cinemaLastEmitMs > 85)) {
      this.cinemaLastEmitMs = nowMs;
      let hudStage: SimGestureState['stage'] = 'cup';
      let label = '🤲 窗景背景切换 · 全景';
      let subtitle = '极光窗景 · 烟花定格';
      if (ct < 4.0) {
        hudStage = 'unbox'; label = '👆 轻点上发条亮灯'; subtitle = '初雪八音盒 · 冰晶点亮';
      } else if (ct < 7.5) {
        hudStage = 'shake'; label = '❄️ 隔空摇晃雪球'; subtitle = '3D 暴风雪漩涡';
      } else if (ct < 17.5) {
        hudStage = 'wave'; label = '👋 挥手切换 4 款圣诞树';
        subtitle = ct < 10.0 ? '1/4 冰晶蓝粒子树' : ct < 12.5 ? '2/4 樱花粉粒子树' : ct < 15.0 ? '3/4 香槟金粒子树' : '4/4 经典实体彩灯松树';
      } else if (ct < 22.0) {
        hudStage = 'pinch'; label = '👌 OK 捏合取钻戒'; subtitle = '57 切面真钻悬空特写';
      } else if (ct < 27.5) {
        hudStage = 'heart'; label = '🫶 双手比心放烟花'; subtitle = '窗外极光 + 心形/跨年烟花';
      } else if (ct < 33.5) {
        hudStage = 'wave'; label = '🖼️ 桌面相框换图换框'; subtitle = ct < 31.4 ? '拍立得换照 · 刻字铭牌' : '切换胡桃木镶金相框';
      } else if (ct < 39.5) {
        hudStage = 'blow'; label = '🕯️ 轻吹烛火许愿'; subtitle = '熄火白烟 · 许愿萤火 · 星空投影';
      }
      this.callbacks.onCinemaState({
        stage: hudStage,
        timeSec: ct,
        durationSec: DURATION,
        label,
        subtitle,
      });
    }

    const keys: Array<{ t: number; pos: [number, number, number]; tgt: [number, number, number]; fovMul: number }> = [
      { t: 0.0,  pos: [ 0.18, 2.96, 7.22], tgt: [ 0.02, 1.56,  0.00], fovMul: 1.00 }, // 0s: Hero opening
      { t: 4.0,  pos: [-2.65, 2.05, 4.95], tgt: [-0.85, 1.45, -0.05], fovMul: 0.96 }, // 4s: Comfortable left candlelight + snowstorm
      { t: 7.5,  pos: [-1.45, 2.38, 4.95], tgt: [-0.15, 1.78, -0.10], fovMul: 0.96 }, // 7.5s: Tree 1 (Ice) — full globe & apex star cleanly visible!
      { t: 10.5, pos: [-0.35, 2.42, 5.05], tgt: [-0.10, 1.80, -0.08], fovMul: 0.96 }, // 10.5s: Tree 2 (Pink) — comfortable framing, tree front & center!
      { t: 13.5, pos: [ 0.95, 2.38, 5.05], tgt: [-0.08, 1.78, -0.08], fovMul: 0.96 }, // 13.5s: Tree 3 (Gold)
      { t: 16.5, pos: [ 1.35, 2.32, 5.05], tgt: [-0.05, 1.74, -0.06], fovMul: 0.96 }, // 16.5s: Tree 4 (Classic Pine)
      { t: 18.2, pos: [ 0.42, 2.38, 5.65], tgt: [ 0.05, 1.62,  0.00], fovMul: 0.98 }, // 17.5-21s: Punchy 3.5s 57-Facet Diamond Ring Close-Up!
      { t: 21.2, pos: [ 0.30, 2.46, 5.95], tgt: [ 0.04, 1.78, -0.15], fovMul: 1.00 }, // 21.2s: Ring returns cleanly
      { t: 23.0, pos: [ 0.12, 2.65, 7.15], tgt: [ 0.00, 2.02, -0.45], fovMul: 1.02 }, // 22-27.5s: Wide window framing for Aurora + Heart & New Year Fireworks!
      { t: 26.8, pos: [ 0.55, 2.55, 6.85], tgt: [ 0.20, 1.88, -0.30], fovMul: 1.00 }, // Hold on fireworks + aurora
      { t: 28.4, pos: [ 3.28, 1.58, 3.45], tgt: [ 2.48, 0.72, -0.04], fovMul: 0.92 }, // 27.5-33.5s: Comfortable medium shot of Polaroid -> Walnut-Gold Frame + Open Ring Box
      { t: 32.2, pos: [ 1.85, 1.68, 4.45], tgt: [ 0.55, 0.95,  0.15], fovMul: 0.94 }, // Sweep cleanly past ai熊番茄 ♥ ai熊香蕉 brass plaque & winding key
      { t: 34.4, pos: [-3.35, 1.78, 4.15], tgt: [-1.75, 1.08,  0.12], fovMul: 0.94 }, // 33.5-39.5s: Comfortable shot of Left Candle Blow-Out Smoke + Golden Wish Fireflies
      { t: 38.6, pos: [-2.35, 2.25, 5.25], tgt: [-0.45, 1.52,  0.00], fovMul: 0.98 }, // Lift through wish fireflies & tabletop snowflake projection
      { t: 41.2, pos: [ 0.18, 2.98, 7.45], tgt: [ 0.02, 1.62,  0.00], fovMul: 1.03 }, // 39.5-45s: Custom Aurora Window Backdrop Switch + Grand Finale!
      { t: 45.0, pos: [ 0.18, 2.96, 7.22], tgt: [ 0.02, 1.56,  0.00], fovMul: 1.00 },
    ];

    let k0 = keys[0], k1 = keys[1];
    for (let i = 0; i < keys.length - 1; i++) {
      if (ct >= keys[i].t && ct <= keys[i + 1].t) {
        k0 = keys[i];
        k1 = keys[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, k1.t - k0.t);
    const u = Math.min(1, Math.max(0, (ct - k0.t) / span));
    const e = u * u * u * (u * (u * 6 - 15) + 10);

    const zPortraitBoost = this.camera.aspect < 0.82 ? 1.24 : 1.0;
    const desiredPos = new THREE.Vector3(
      THREE.MathUtils.lerp(k0.pos[0], k1.pos[0], e),
      THREE.MathUtils.lerp(k0.pos[1], k1.pos[1], e),
      THREE.MathUtils.lerp(k0.pos[2], k1.pos[2], e) * zPortraitBoost
    );
    const desiredTgt = new THREE.Vector3(
      THREE.MathUtils.lerp(k0.tgt[0], k1.tgt[0], e),
      THREE.MathUtils.lerp(k0.tgt[1], k1.tgt[1], e),
      THREE.MathUtils.lerp(k0.tgt[2], k1.tgt[2], e)
    );
    const desiredFov = this.baseFov * THREE.MathUtils.lerp(k0.fovMul, k1.fovMul, e);

    const dampA = exactMode ? 1.0 : 1 - Math.exp(-dt * 4.5);
    this.camera.position.lerp(desiredPos, dampA);
    this.controls.target.lerp(desiredTgt, dampA);
    if (Math.abs(this.camera.fov - desiredFov) > 0.02) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, desiredFov, dampA);
      this.camera.updateProjectionMatrix();
    }
  }

  /**
   * Samples a curated luxury crystal-prism jewel palette calibrated for AgX tone mapping
   * (Velvet Rose → Glacial Sapphire → Twilight Amethyst → Aurora Teal → Champagne Amber)
   * with smooth cosine interpolation so light stays rich and refined without clipping to flat white or cheap neon.
   */
  private samplePrismColor(phase01: number, target: THREE.Color): THREE.Color {
    const stops = [
      0xd85c88, // Velvet Rose Champagne
      0x4286e8, // Glacial Royal Sapphire
      0x8e5ce2, // Twilight Amethyst
      0x3ab89c, // Nordic Aurora Teal
      0xe69844, // Warm Champagne Amber
    ];
    const wrapped = ((phase01 % 1) + 1) % 1;
    const scaled = wrapped * stops.length;
    const idxA = Math.floor(scaled) % stops.length;
    const idxB = (idxA + 1) % stops.length;
    const frac = scaled - Math.floor(scaled);
    const smooth = 0.5 - 0.5 * Math.cos(frac * Math.PI);
    _colorA.setHex(stops[idxA]);
    _prismColorB.setHex(stops[idxB]);
    return target.copy(_colorA).lerp(_prismColorB, smooth);
  }

  private applyInteriorLighting(t: number) {
    const litFairyColors = [0xdcc092, 0xd2ae78, 0xe2c89d];
    const litFairyEmissives = [0xc97e28, 0xb5661c, 0xd2923d];
    const litFairyHaloColors = [0xffbe68, 0xffa842, 0xffd288];

    if (this.treeLightMode === 'off') {
      // Pure beeswax candlelit dark-room ambiance: all battery-powered snow-globe LEDs switched OFF
      this.baseUplight.intensity = 0;
      this.cabinHearthLight.intensity = 0;
      this.streetlampLight.intensity = 0;
      this.refs.snowFloorMat.emissiveIntensity = 0;

      // Darken diffuse albedo of glass windows, lantern panes, and micro-bulbs so candle/key light
      // reflects off cold unlit dark glass rather than illuminating painted orange textures
      this.refs.cabinWindowMat.color.setHex(0x161c26);
      this.refs.cabinWindowMat.emissiveIntensity = 0;
      this.refs.cabinPorchHaloMat.opacity = 0;

      this.refs.streetlampBulbMaterial.color.setHex(0x24262b);
      this.refs.streetlampBulbMaterial.emissiveIntensity = 0;
      this.refs.streetlampPaneMat.color.setHex(0x2a323e);
      this.refs.streetlampPaneMat.emissiveIntensity = 0;
      this.refs.streetlampHaloMat.opacity = 0;

      this.refs.fairyLightMaterials.forEach((mat) => {
        mat.color.setHex(0x36312a);
        mat.emissiveIntensity = 0;
      });
      this.refs.fairyHaloMats.forEach((halo) => {
        halo.opacity = 0;
      });
      this.refs.starMaterial.uniforms.uTime.value = t;
      this.refs.starMaterial.uniforms.uPrismStrength.value = 0.0;
      this.refs.starMaterial.uniforms.uGlow.value = 0.08;
      this.refs.starMaterial.uniforms.uBaseColor.value.setHex(0x8899b0);
      this.refs.starHaloMat.opacity = 0;
      this.refs.opticalShellMat.uniforms.uTime.value = t;
      this.refs.opticalShellMat.uniforms.uIridescence.value = 0.0;
      this.refs.opticalShellMat.uniforms.uBaseGlow.value = 0.04;
      return;
    }

    // Restore lit diffuse albedos for chalet windows & streetlamp
    this.refs.cabinWindowMat.color.setHex(0xffffff);
    this.refs.streetlampBulbMaterial.color.setHex(0xd8b67c);
    this.refs.streetlampPaneMat.color.setHex(0xbfa374);

    if (this.treeLightMode === 'twinkle') {
      // Luxury iridescent dichroic crystal glass mode (multi-color cut-crystal star + Aurora Borealis glass dome)
      const localElapsed = Math.max(0, t - this.twinkleStartSec);
      const basePhase = 0.24 + localElapsed * 0.085;
      const baseJewel = this.samplePrismColor(basePhase, _prismBase);
      const starJewel = this.samplePrismColor(basePhase + 0.72, _prismStar);
      const breath = 0.5 + 0.5 * Math.sin(t * 1.5);

      // Recessed crystal base LED bathes snow, couple, pine underside & glass meniscus in rich jewel light
      this.baseUplight.color.copy(baseJewel);
      this.baseUplight.intensity = 1.55 + breath * 0.55;

      // Keep chalet hearth & streetlamp softly warm so warm hearth contrasts cinematically with prism crystal
      this.cabinHearthLight.intensity = 0.24 + Math.sin(t * 1.6 + 0.5) * 0.04;
      this.streetlampLight.intensity = 0.22;

      this.refs.snowFloorMat.emissive.copy(baseJewel);
      this.refs.snowFloorMat.emissiveIntensity = 0.36 + breath * 0.16;
      this.refs.cabinWindowMat.emissiveIntensity = 0.34;
      this.refs.cabinPorchHaloMat.opacity = 0.05;
      this.refs.streetlampBulbMaterial.emissiveIntensity = 0.42;
      this.refs.streetlampPaneMat.emissiveIntensity = 0.15;
      this.refs.streetlampHaloMat.opacity = 0.032;

      // Multi-color staggered jewel micro-LEDs on the Christmas tree (3 harmonious jewel hues simultaneously)
      this.refs.fairyLightMaterials.forEach((mat, idx) => {
        const circuitJewel = this.samplePrismColor(basePhase + idx * 0.33, _prismCircuit);
        const phase = t * (2.1 + idx * 0.6) + idx * 2.1;
        const wave = Math.pow(0.5 + 0.5 * Math.sin(phase), 1.45);

        mat.color.copy(circuitJewel);
        mat.emissive.copy(circuitJewel);
        mat.emissiveIntensity = 0.55 + wave * 2.1;

        const halo = this.refs.fairyHaloMats[idx];
        if (halo) {
          halo.color.copy(circuitJewel);
          halo.opacity = 0.10 + wave * 0.24;
        }
      });

      // Translucent 20-facet dichroic cut-crystal glass star catching shifting rainbow light across facets
      const starWave = 0.5 + 0.5 * Math.sin(t * 1.9 + 0.6);
      this.refs.starMaterial.uniforms.uTime.value = t;
      this.refs.starMaterial.uniforms.uPrismStrength.value = 1.0;
      this.refs.starMaterial.uniforms.uGlow.value = 0.78 + starWave * 0.32;
      this.refs.starMaterial.uniforms.uBaseColor.value.copy(starJewel);
      this.refs.starMaterial.uniforms.uCandleWorldPos.value.copy(this.candleLight.position);
      this.refs.starMesh.rotation.y = Math.sin(t * 0.55) * 0.24;

      this.refs.starHaloMat.color.copy(starJewel);
      this.refs.starHaloMat.opacity = 0.18 + starWave * 0.18;
      const starScale = 0.28 + starWave * 0.08;
      this.refs.starHalo.scale.set(starScale, starScale, 1);

      // Blown-crystal dome rim, inner glass wall & thick meniscus gleam with Aurora Borealis dichroic glass sheen
      this.refs.opticalShellMat.uniforms.uTime.value = t;
      this.refs.opticalShellMat.uniforms.uIridescence.value = 1.0;
      this.refs.opticalShellMat.uniforms.uBaseGlowColor.value.copy(baseJewel);
      this.refs.opticalShellMat.uniforms.uBaseGlow.value = 1.35 + breath * 0.35;
      return;
    }

    // 'warm_steady': serene, calibrated 2700K dark-room music-box glow with clear warm-tinted glass star
    this.baseUplight.color.setHex(0xffb866);
    this.baseUplight.intensity = 1.05;
    this.cabinHearthLight.intensity = 0.24 + Math.sin(t * 1.1) * 0.015;
    this.streetlampLight.intensity = 0.22;
    this.refs.snowFloorMat.emissive.setHex(0xe69c46);
    this.refs.snowFloorMat.emissiveIntensity = 0.22;
    this.refs.cabinWindowMat.emissiveIntensity = 0.34;
    this.refs.cabinPorchHaloMat.opacity = 0.05;
    this.refs.streetlampBulbMaterial.emissiveIntensity = 0.42;
    this.refs.streetlampPaneMat.emissiveIntensity = 0.15;
    this.refs.streetlampHaloMat.opacity = 0.032;
    this.refs.fairyLightMaterials.forEach((mat, idx) => {
      mat.color.setHex(litFairyColors[idx] ?? 0xdcc092);
      mat.emissive.setHex(litFairyEmissives[idx] ?? 0xc97e28);
      mat.emissiveIntensity = idx === 2 ? 0.52 : idx === 0 ? 0.45 : 0.39;
    });
    this.refs.fairyHaloMats.forEach((halo, idx) => {
      halo.color.setHex(litFairyHaloColors[idx] ?? 0xffbe68);
      halo.opacity = 0.032;
    });
    this.refs.starMaterial.uniforms.uTime.value = t;
    this.refs.starMaterial.uniforms.uPrismStrength.value = 0.0;
    this.refs.starMaterial.uniforms.uGlow.value = 0.48;
    this.refs.starMaterial.uniforms.uBaseColor.value.setHex(0xeec482);
    this.refs.starMaterial.uniforms.uCandleWorldPos.value.copy(this.candleLight.position);
    this.refs.starMesh.rotation.y = 0;
    this.refs.starHaloMat.color.setHex(0xffd288);
    this.refs.starHaloMat.opacity = 0.05;
    this.refs.starHalo.scale.set(0.16, 0.16, 1);
    this.refs.opticalShellMat.uniforms.uTime.value = t;
    this.refs.opticalShellMat.uniforms.uIridescence.value = 0.0;
    this.refs.opticalShellMat.uniforms.uBaseGlowColor.value.setHex(0xffaa4c);
    this.refs.opticalShellMat.uniforms.uBaseGlow.value = 1.0;
  }

  public setCameraPreset(preset: CameraPreset) {
    const cfg = CAMERA_PRESETS[preset];
    this.cameraGoal = {
      position: new THREE.Vector3(...cfg.pos),
      target: new THREE.Vector3(...cfg.target),
    };
  }

  public setFinish(finish: BaseFinish) {
    if (this.currentFinish === finish) return;
    this.currentFinish = finish;
    const palette = FINISH_PALETTES[finish];

    // Preserve the real photographic walnut pore & grain scan while tinting wood species naturally
    this.refs.pedestalWoodMaterial.color.setHex(palette.woodTintHex);
    this.refs.pedestalWoodMaterial.needsUpdate = true;

    // Update brushed metallic tint
    this.refs.metalMaterial.color.setHex(palette.metalHex);

    // Re-engrave plaque in matching brushed metal finish
    this.updateKeepsakeTextures(this.currentKeepsake);
  }

  public updateKeepsakeTextures(keepsake: CoupleKeepsake) {
    this.currentKeepsake = keepsake;

    const plaqueMat = this.refs.plaqueMesh.material as THREE.MeshPhysicalMaterial;
    const oldMap = plaqueMat.map;
    const oldBump = plaqueMat.bumpMap;
    const oldRough = plaqueMat.roughnessMap;
    const oldMetal = plaqueMat.metalnessMap;
    const newPlaque = createEngravedPlaqueMaps(keepsake, this.currentFinish, this.maxAnisotropy);
    plaqueMat.map = newPlaque.map;
    plaqueMat.bumpMap = newPlaque.bumpMap;
    plaqueMat.roughnessMap = newPlaque.roughnessMap;
    plaqueMat.metalnessMap = newPlaque.metalnessMap;
    plaqueMat.needsUpdate = true;
    oldMap?.dispose();
    oldBump?.dispose();
    oldRough?.dispose();
    oldMetal?.dispose();
    this.extraDisposables.push(
      newPlaque.map,
      newPlaque.bumpMap,
      newPlaque.roughnessMap,
      newPlaque.metalnessMap
    );

    const envMat = this.refs.envelopeMesh.material as THREE.MeshStandardMaterial;
    const oldEnv = envMat.map;
    const newEnv = createEnvelopeTexture(keepsake, this.maxAnisotropy);
    envMat.map = newEnv;
    envMat.needsUpdate = true;
    oldEnv?.dispose();
    this.extraDisposables.push(newEnv);

    this.setPhotoFrameConfig(this.currentPhotoFrame);

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public setPhotoFrameConfig(config: PhotoFrameConfig) {
    this.currentPhotoFrame = config;
    this.refs.photoFramePolaroidGroup.visible = config.style === 'polaroid';
    this.refs.photoFrameBrassGroup.visible = config.style === 'brass';

    const reqId = ++this.photoFrameRequestSeq;
    const applyTex = (img: HTMLImageElement | null) => {
      if (this.disposed || reqId !== this.photoFrameRequestSeq) return;
      const oldMap = this.refs.photoFramePrintMat.map;
      const nextMap = createPhotoFrameTexture(config, this.currentKeepsake, img, this.maxAnisotropy);
      this.refs.photoFramePrintMat.map = nextMap;
      this.refs.photoFramePrintMat.needsUpdate = true;
      oldMap?.dispose();
      this.extraDisposables.push(nextMap);
      if (this.isSoftwareGl) {
        this.renderer.render(this.scene, this.camera);
      }
    };

    const photoSrc = config.photoDataUrl || '/demo-photos/photo_01.jpg';
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => applyTex(img);
    img.onerror = () => applyTex(null);
    img.src = photoSrc;
  }

  public focusMemoryOrnament(memoryId: string | null) {
    this.activeMemoryId = memoryId;
    if (!memoryId) return;
    const match = this.refs.memoryOrnaments.find((m) => m.id === memoryId);
    if (!match) return;

    this.scene.updateMatrixWorld(true);
    match.group.getWorldPosition(_ornamentWorldPos);

    // Frame the ornament cleanly in the left-center third so the right-side Memory Card never overlaps it
    const camPos = new THREE.Vector3(
      _ornamentWorldPos.x + 0.34,
      Math.max(1.58, _ornamentWorldPos.y + 0.14),
      _ornamentWorldPos.z + 2.55
    );
    const camTarget = new THREE.Vector3(
      _ornamentWorldPos.x + 0.34,
      _ornamentWorldPos.y - 0.02,
      _ornamentWorldPos.z
    );
    this.cameraGoal = { position: camPos, target: camTarget };

    if (this.isSoftwareGl && !this.disposed) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  /**
   * Synchronously renders one crisp frame and captures the live WebGL canvas as a PNG data URL
   * for Christmas keepsake postcard & lock-screen wallpaper export.
   */
  public captureSnapshotDataUrl(): string {
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    return this.renderer.domElement.toDataURL('image/png');
  }

  // --- Render Loop & Software WebGL Pacing ---

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 85);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick = () => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = Math.min((nowMs - this.lastTimeMs) / 1000, 0.25);
    const dt = Math.min(rawDt, 0.08);
    this.lastTimeMs = nowMs;
    this.elapsedSec += dt;

    // 1. Exponentially damped camera preset glide or Music-Box Cinema Mode
    if (this.cinemaMode) {
      this.updateCinemaCamera(dt);
    } else if (this.cameraGoal) {
      const alpha = 1 - Math.exp(-7.5 * rawDt);
      this.camera.position.lerp(this.cameraGoal.position, alpha);
      this.controls.target.lerp(this.cameraGoal.target, alpha);
      if (
        this.camera.position.distanceToSquared(this.cameraGoal.position) < 0.0008 &&
        this.controls.target.distanceToSquared(this.cameraGoal.target) < 0.0008
      ) {
        this.camera.position.copy(this.cameraGoal.position);
        this.controls.target.copy(this.cameraGoal.target);
        this.cameraGoal = null;
      }
    }
    this.controls.update();

    // 2. Music box turntable & brass winding key motion
    if (this.particleTree) {
      this.particleTree.update(dt, this.elapsedSec);
    }
    if (this.magicEffects) {
      this.magicEffects.update(dt, this.elapsedSec);
    }
    if (this.funnyFigurines) {
      this.funnyFigurines.update(dt, this.elapsedSec);
    }
    if (this.snowShakeEnergy > 0.005) {
      this.snowShakeEnergy *= Math.exp(-1.35 * dt);
      this.domeSnowMesh.rotation.y += dt * this.snowShakeEnergy * 3.8;
    } else {
      this.snowShakeEnergy = 0;
    }
    if (this.musicPlaying) {
      if (this.cinemaMode) {
        // Gentle scenic sway (-0.38..+0.42 rad) during Cinema Mode so the log cabin NEVER rotates in front of the Christmas tree!
        const desiredTurntableY = Math.sin(this.cinemaTime * 0.24) * 0.42;
        this.refs.turntableGroup.rotation.y = THREE.MathUtils.damp(
          this.refs.turntableGroup.rotation.y,
          desiredTurntableY,
          4.0,
          dt
        );
      } else {
        this.refs.turntableGroup.rotation.y += dt * 0.28;
      }
      this.refs.windingKeyGroup.rotation.x -= dt * 1.45;
      this.refs.coupleGroup.rotation.z = Math.sin(this.elapsedSec * 2.1) * 0.024;
    } else {
      this.refs.coupleGroup.rotation.z = THREE.MathUtils.damp(
        this.refs.coupleGroup.rotation.z,
        0,
        4,
        dt
      );
    }

    // 4. Hinged Velvet Ring Box Lid Animation + smooth ring seated / floating camera showcase
    const targetLidAngle = this.ringBoxOpen || this.ringShowcaseActive ? -1.72 : 0;
    this.ringBoxAngle = THREE.MathUtils.damp(this.ringBoxAngle, targetLidAngle, 6.5, dt);
    this.refs.ringBoxLidPivot.rotation.x = this.ringBoxAngle;

    if (!this.ringHomeCaptured) {
      this.ringHomeLocalPos.copy(this.refs.ringGroup.position);
      this.ringHomeCaptured = true;
    }

    const targetBlend = this.ringShowcaseActive ? 1.0 : 0.0;
    this.ringShowcaseBlend = THREE.MathUtils.damp(this.ringShowcaseBlend, targetBlend, 5.2, dt);

    if (this.ringShowcaseBlend > 0.004 && this.refs.ringGroup.parent) {
      // Compute a luminous showcase position floating right in front of the camera!
      const camDir = new THREE.Vector3();
      this.camera.getWorldDirection(camDir);
      const showcaseWorld = this.camera.position.clone().addScaledVector(camDir, 2.75);
      showcaseWorld.y += 0.04;
      const showcaseLocal = this.refs.ringGroup.parent.worldToLocal(showcaseWorld);
      const homeLocal = this.ringHomeLocalPos.clone();
      homeLocal.y = this.ringBoxOpen ? 0.28 : 0.22;

      this.refs.ringGroup.position.lerpVectors(homeLocal, showcaseLocal, this.ringShowcaseBlend);
      const s = THREE.MathUtils.lerp(1.0, 1.52, this.ringShowcaseBlend);
      this.refs.ringGroup.scale.setScalar(s);
      // Spin gracefully ONLY while floating freely in mid-air (returns cleanly to 0 when seated in velvet slot!)
      if (this.ringShowcaseActive) {
        this.refs.ringGroup.rotation.y += dt * 1.15;
        this.refs.ringGroup.rotation.x = THREE.MathUtils.damp(this.refs.ringGroup.rotation.x, 0.24, 5.0, dt);
      } else {
        this.refs.ringGroup.rotation.y = THREE.MathUtils.damp(this.refs.ringGroup.rotation.y, 0, 8.0, dt);
        this.refs.ringGroup.rotation.x = THREE.MathUtils.damp(this.refs.ringGroup.rotation.x, 0, 8.0, dt);
      }
    } else {
      const targetRingY = this.ringBoxOpen ? 0.28 : 0.22;
      this.refs.ringGroup.position.set(
        this.ringHomeLocalPos.x,
        THREE.MathUtils.damp(this.refs.ringGroup.position.y, targetRingY, 6.0, dt),
        this.ringHomeLocalPos.z
      );
      this.refs.ringGroup.scale.setScalar(1.0);
      this.refs.ringGroup.rotation.set(0, 0, 0);
    }

    // 5. Organic Indoor Candle Convection & Interactive Breeze Physics (visibly alive, zero strobe)
    if (this.candleBreezeEnergy > 0.002) {
      this.candleBreezeEnergy *= Math.exp(-1.15 * dt);
    } else {
      this.candleBreezeEnergy = 0;
    }

    const t = this.elapsedSec;
    const candle = computeCandleDynamics(t, this.candleBreezeEnergy);
    const { swayX, swayZ, flickerFactor, flickerDelta, stretchY } = candle;

    const candleBlownOut = this.magicEffects?.isCandleBlownOut() ?? false;
    this.refs.candleFlame.visible = !candleBlownOut;
    this.refs.candleHalo.visible = !candleBlownOut;
    this.candleLight.intensity = candleBlownOut ? 0.06 : 2.85 * flickerFactor;
    this.candleLight.position.set(
      -2.77 + swayX * 0.022,
      1.62 + (stretchY - 1.0) * 0.038,
      -0.314 + swayZ * 0.018
    );

    // Drive volumetric 4-zone combustion flame shader uniforms
    this.refs.candleFlameMat.uniforms.uTime.value = t;
    this.refs.candleFlameMat.uniforms.uFlicker.value = flickerFactor;
    this.refs.candleFlameMat.uniforms.uStretch.value = stretchY;
    this.refs.candleFlameMat.uniforms.uSway.value.set(swayX, swayZ);

    // Sync real-time Beer-Lambert subsurface scattering in the translucent beeswax pillar
    const sssUniforms = this.refs.candleWaxMat.userData.sssUniforms as
      | { uFlicker: { value: number }; uFlameWorldPos: { value: THREE.Vector3 } }
      | undefined;
    if (sssUniforms) {
      sssUniforms.uFlicker.value = flickerFactor;
      sssUniforms.uFlameWorldPos.value.copy(this.candleLight.position);
    }

    const haloW = 0.30 * flickerFactor;
    const haloH = 0.40 * stretchY;
    this.refs.candleHalo.scale.set(haloW, haloH, 1);
    this.refs.candleHalo.position.set(0.01 + swayX * 0.020, 1.61 + (stretchY - 1.0) * 0.03, 0.004 + swayZ * 0.015);

    // Sync blown-crystal dome specular optics & spherical-lens caustics gently with candle
    this.refs.opticalShellMat.uniforms.uCandleWorldPos.value.copy(this.candleLight.position);
    this.refs.opticalShellMat.uniforms.uFlicker.value = flickerFactor;
    this.refs.snowCausticMat.opacity = 0.14 * flickerFactor;
    this.refs.tableCausticMat.opacity = 0.18 * flickerFactor;
    this.refs.tableCausticMesh.position.set(
      2.46 - swayX * 0.026,
      0.028,
      0.22 - swayZ * 0.020
    );

    // Gently shift & breathe the candle-cast soft shadow plumes in physical unison with the flame sway
    this.refs.pedestalCandleShadow.position.set(
      1.18 - swayX * 0.044,
      0.0218,
      0.16 - swayZ * 0.032
    );
    (this.refs.pedestalCandleShadow.material as THREE.MeshBasicMaterial).opacity =
      0.68 * (0.95 + flickerDelta * 0.75);
    this.refs.candleBaseUmbra.scale.setScalar(1.0 + flickerDelta * 0.18);

    // Subtle desaturated Nordic night shift for Aurora Christmas Eve (极光平安夜)
    const hue = 0.46 + Math.sin(this.elapsedSec * 0.25) * 0.04;
    _colorA.setHSL(hue, 0.30, 0.64);
    this.keyLight.color.copy(_colorA);

    // 6. Coherent Snow-Globe Interior Lighting (steady 2700K / golden twinkle / pure candlelit off)
    this.applyInteriorLighting(this.elapsedSec);

    // 6b. Gentle shimmer & selection pulse on the 5 clickable Christmas tree memory ornaments
    for (let i = 0; i < this.refs.memoryOrnaments.length; i++) {
      const m = this.refs.memoryOrnaments[i];
      const isSelected = this.activeMemoryId === m.id;
      const sway = Math.sin(this.elapsedSec * 1.45 + m.basePhase) * 0.055;
      m.group.rotation.z = sway;
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSec * 2.6 + m.basePhase);
      const targetScale = isSelected ? 1.24 + pulse * 0.08 : 1.0;
      const nextScale = THREE.MathUtils.damp(m.group.scale.x, targetScale, 8, dt);
      m.group.scale.setScalar(nextScale);
      m.haloMat.opacity =
        this.treeLightMode === 'off'
          ? isSelected
            ? 0.28 + pulse * 0.14
            : 0.04
          : isSelected
            ? 0.42 + pulse * 0.22
            : 0.11 + pulse * 0.08;
      const hSize = isSelected ? 0.28 + pulse * 0.05 : 0.16 + pulse * 0.025;
      m.halo.scale.set(hSize, hSize, 1);
    }

    if (this.filmGradePass) {
      this.filmGradePass.uniforms.uTime.value = this.elapsedSec;
    }

    // 7. Update Instanced Dome Snowflakes
    const count = this.domeSnowParticles.length;
    for (let i = 0; i < count; i++) {
      const p = this.domeSnowParticles[i];
      stepSnowParticle(
        p,
        dt,
        this.elapsedSec,
        0,
        DOME_CENTER_Y,
        DOME_RADIUS,
        SNOW_FLOOR_Y + 0.06
      );
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(this.domeSnowScales[i]);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      this.domeSnowMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.domeSnowMesh.instanceMatrix.needsUpdate = true;

    // 8. Update Ambient Falling Snow outside Frosted Window
    const winCount = this.windowSnowSpeeds.length;
    for (let i = 0; i < winCount; i++) {
      let wx = this.windowSnowPositions[i * 3];
      let wy = this.windowSnowPositions[i * 3 + 1];
      const wz = this.windowSnowPositions[i * 3 + 2];

      wy -= this.windowSnowSpeeds[i] * dt;
      wx += Math.sin(this.elapsedSec * 0.7 + i) * 0.09 * dt;
      if (wy < 0.25) {
        wy = 6.75;
        wx = (((i * 73 + Math.floor(this.elapsedSec * 7)) % 100) / 100 - 0.5) * 9.0;
      }
      this.windowSnowPositions[i * 3] = wx;
      this.windowSnowPositions[i * 3 + 1] = wy;

      _dummy.position.set(wx, wy, wz);
      _dummy.scale.setScalar(0.85 + (i % 4) * 0.22);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      this.windowSnowMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.windowSnowMesh.instanceMatrix.needsUpdate = true;

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    this.particleTree?.dispose();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebglContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onWebglContextRestored);

    this.controls.removeEventListener('start', this.onUserOrbitStart);
    this.controls.dispose();
    this.particleTree?.dispose();
    this.magicEffects?.dispose();
    this.funnyFigurines?.dispose();
    this.gtaoPass?.dispose();
    this.composer?.dispose();

    this.customBackdropTex?.dispose();
    this.customBackdropTex = null;

    for (const d of this.refs.disposables) {
      d.dispose();
    }
    for (const d of this.extraDisposables) {
      d.dispose();
    }

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
