export interface GestureCallbacks {
  onShakeSnow: () => void;
  onFistReleaseMagic: () => void;
  onWaveNextStyle: () => void;
  onPinchRing: (active: boolean) => void;
  onTwoHandHeart: () => void;
  onTwoHandCupOrbit: (normX: number, normY: number) => void;
  onStatus: (text: string) => void;
}

declare global {
  interface Window {
    Hands?: new (opts: { locateFile: (file: string) => string }) => {
      setOptions: (opts: Record<string, unknown>) => void;
      onResults: (cb: (res: { multiHandLandmarks?: Array<Array<{ x: number; y: number; z: number }>> }) => void) => void;
      send: (input: { image: HTMLVideoElement }) => Promise<void>;
    };
  }
}

let mpScriptPromise: Promise<void> | null = null;
function loadMediaPipeHandsScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.Hands) return Promise.resolve();
  if (!mpScriptPromise) {
    mpScriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js';
      s.crossOrigin = 'anonymous';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('无法加载 MediaPipe 手势库'));
      document.head.appendChild(s);
    });
  }
  return mpScriptPromise;
}

function countCurledFingers(lm: Array<{ x: number; y: number }>, indices: number[]): number {
  const wrist = lm[0];
  let curled = 0;
  for (const tipIdx of indices) {
    const pipIdx = tipIdx - 2;
    const dTip = Math.hypot(lm[tipIdx].x - wrist.x, lm[tipIdx].y - wrist.y);
    const dPip = Math.hypot(lm[pipIdx].x - wrist.x, lm[pipIdx].y - wrist.y);
    if (dTip < dPip * 1.05) curled++;
  }
  return curled;
}

/** Strict OK-Pinch: thumb(4)+index(8) pinched close AND middle/ring/pinky extended -> ZERO conflict with Fist! */
function isOkPinch(lm: Array<{ x: number; y: number }>): boolean {
  const pinchDist = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y);
  const otherCurled = countCurledFingers(lm, [12, 16, 20]);
  return pinchDist < 0.058 && otherCurled === 0;
}

/** Strict Fist: at least 3 of 4 fingers curled -> mutually exclusive with OK-Pinch */
function isStrictFist(lm: Array<{ x: number; y: number }>): boolean {
  return countCurledFingers(lm, [8, 12, 16, 20]) >= 3;
}

/** Two-Hand Heart: 2 hands visible with index tips(8) close AND thumb tips(4) close */
function isTwoHandHeart(
  lmA: Array<{ x: number; y: number }>,
  lmB: Array<{ x: number; y: number }>
): boolean {
  const indexDist = Math.hypot(lmA[8].x - lmB[8].x, lmA[8].y - lmB[8].y);
  const thumbDist = Math.hypot(lmA[4].x - lmB[4].x, lmA[4].y - lmB[4].y);
  return indexDist < 0.12 && thumbDist < 0.13;
}

function mapLandmarkToCanvas(
  pt: { x: number; y: number },
  videoEl: HTMLVideoElement,
  cw: number,
  ch: number
): { x: number; y: number } {
  const vw = videoEl.videoWidth || cw;
  const vh = videoEl.videoHeight || ch;
  const videoAspect = vw / Math.max(1, vh);
  const canvasAspect = cw / Math.max(1, ch);
  let drawW = cw;
  let drawH = ch;
  let offsetX = 0;
  let offsetY = 0;
  if (videoAspect > canvasAspect) {
    drawH = ch;
    drawW = ch * videoAspect;
    offsetX = (cw - drawW) * 0.5;
  } else {
    drawW = cw;
    drawH = cw / videoAspect;
    offsetY = (ch - drawH) * 0.5;
  }
  return {
    x: offsetX + pt.x * drawW,
    y: offsetY + pt.y * drawH,
  };
}

interface SmoothedRingPose {
  cx: number;
  cy: number;
  angle: number;
  halfW: number;
  initialized: boolean;
}

const smoothedRingPoses: SmoothedRingPose[] = [
  { cx: 0, cy: 0, angle: 0, halfW: 16, initialized: false },
  { cx: 0, cy: 0, angle: 0, halfW: 16, initialized: false },
];

/**
 * Photorealistic AR Diamond Solitaire Ring seated on Ring Finger (#13-#14):
 * - Exponential landmark smoothing (eliminates raw webcam jitter)
 * - Soft ambient skin-contact shadow under the 18K gold band
 * - Cylindrical 3D-shaded half-wrap band with pave side melee highlights
 * - 4-prong Tiffany crown setting + high-contrast multi-faceted brilliant-cut diamond
 */
function drawArDiamondRingOnFinger(
  ctx: CanvasRenderingContext2D,
  lm: Array<{ x: number; y: number }>,
  videoEl: HTMLVideoElement,
  w: number,
  h: number,
  nowMs: number,
  handIndex = 0
) {
  const pMcp = mapLandmarkToCanvas(lm[13], videoEl, w, h); // Ring finger base knuckle
  const pPip = mapLandmarkToCanvas(lm[14], videoEl, w, h); // Ring finger middle joint
  const pMidMcp = mapLandmarkToCanvas(lm[9], videoEl, w, h); // Middle finger knuckle for proportional band width

  const rawCx = pMcp.x + (pPip.x - pMcp.x) * 0.36;
  const rawCy = pMcp.y + (pPip.y - pMcp.y) * 0.36;
  const rawAngle = Math.atan2(pPip.y - pMcp.y, pPip.x - pMcp.x) + Math.PI / 2;
  const knuckleGap = Math.hypot(pMcp.x - pMidMcp.x, pMcp.y - pMidMcp.y);
  const rawHalfW = Math.max(9, Math.min(34, knuckleGap * 0.48));

  // Smooth pose to eliminate MediaPipe frame jitter
  const pose = smoothedRingPoses[handIndex % smoothedRingPoses.length];
  if (!pose.initialized) {
    pose.cx = rawCx;
    pose.cy = rawCy;
    pose.angle = rawAngle;
    pose.halfW = rawHalfW;
    pose.initialized = true;
  } else {
    const a = 0.42;
    pose.cx += (rawCx - pose.cx) * a;
    pose.cy += (rawCy - pose.cy) * a;
    // Shortest-arc angle lerp
    let dAng = rawAngle - pose.angle;
    while (dAng > Math.PI) dAng -= Math.PI * 2;
    while (dAng < -Math.PI) dAng += Math.PI * 2;
    pose.angle += dAng * a;
    pose.halfW += (rawHalfW - pose.halfW) * a;
  }

  const ringHalfW = pose.halfW;
  const bandH = Math.max(3.2, ringHalfW * 0.24);
  const arch = bandH * 0.55; // Subtle cylindrical wrap curve over the finger

  ctx.save();
  ctx.translate(pose.cx, pose.cy);
  ctx.rotate(pose.angle);

  // 1. Soft dark skin-contact shadow directly under the gold band (grounds ring onto skin!)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-ringHalfW * 0.98, bandH * 0.55);
  ctx.quadraticCurveTo(0, bandH * 0.55 + arch * 1.15, ringHalfW * 0.98, bandH * 0.55);
  ctx.lineTo(ringHalfW * 0.95, bandH * 1.25);
  ctx.quadraticCurveTo(0, bandH * 1.25 + arch * 1.2, -ringHalfW * 0.95, bandH * 1.25);
  ctx.closePath();
  ctx.fillStyle = 'rgba(18, 8, 4, 0.42)';
  ctx.filter = 'blur(2px)';
  ctx.fill();
  ctx.restore();

  // 2. Sculpted 18K Champagne-Gold Cylindrical Band (dark edges wrapping behind finger, bright metallic center)
  ctx.beginPath();
  ctx.moveTo(-ringHalfW, -bandH * 0.5);
  ctx.quadraticCurveTo(0, -bandH * 0.5 + arch, ringHalfW, -bandH * 0.5);
  ctx.lineTo(ringHalfW * 0.96, bandH * 0.55);
  ctx.quadraticCurveTo(0, bandH * 0.55 + arch, -ringHalfW * 0.96, bandH * 0.55);
  ctx.closePath();

  const bandGrad = ctx.createLinearGradient(-ringHalfW, 0, ringHalfW, 0);
  bandGrad.addColorStop(0.0, '#4a2e0e');
  bandGrad.addColorStop(0.14, '#a67534');
  bandGrad.addColorStop(0.32, '#e6c27a');
  bandGrad.addColorStop(0.48, '#fff5d6');
  bandGrad.addColorStop(0.66, '#d9ab5a');
  bandGrad.addColorStop(0.86, '#966528');
  bandGrad.addColorStop(1.0, '#3d2409');
  ctx.fillStyle = bandGrad;
  ctx.fill();

  // Specular top-edge bevel highlight on the gold band
  ctx.beginPath();
  ctx.moveTo(-ringHalfW * 0.85, -bandH * 0.36);
  ctx.quadraticCurveTo(0, -bandH * 0.36 + arch, ringHalfW * 0.85, -bandH * 0.36);
  ctx.strokeStyle = 'rgba(255, 250, 232, 0.72)';
  ctx.lineWidth = Math.max(0.8, bandH * 0.18);
  ctx.stroke();

  // Delicate pave micro-diamond shoulder highlights on left & right of center stone
  for (const side of [-1, 1]) {
    for (let k = 1; k <= 2; k++) {
      const mx = side * (ringHalfW * (0.28 + k * 0.16));
      const my = arch * (1 - Math.pow(mx / ringHalfW, 2)) * 0.5;
      ctx.fillStyle = 'rgba(245, 252, 255, 0.82)';
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(1.0, bandH * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Elevated Solitaire Crown Basket Shadow + 4-Prong Tiffany Setting
  const dR = Math.max(4.8, ringHalfW * 0.36);
  const dCy = -bandH * 0.18;

  // Subtle shadow directly under diamond bezel
  ctx.fillStyle = 'rgba(24, 14, 6, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, dCy + dR * 0.42, dR * 1.05, dR * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4. High-Contrast Multi-Faceted Brilliant-Cut Diamond (real diamonds have dark + bright contrasting facets!)
  const sides = 8;
  const outerPts: Array<[number, number]> = [];
  const tablePts: Array<[number, number]> = [];
  const spinPhase = Math.sin(nowMs * 0.0025 + pose.angle * 3.0);

  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / 8;
    outerPts.push([Math.cos(a) * dR, dCy + Math.sin(a) * dR * 0.92]);
    tablePts.push([Math.cos(a) * dR * 0.56, dCy + Math.sin(a) * dR * 0.50]);
  }

  // Draw individual crown facets with realistic high-contrast dark-slate / icy-white / prismatic reflections
  const facetTones = [
    '#e8f6ff',
    '#6d7f96',
    '#ffffff',
    '#4c5b70',
    '#d5ecff',
    '#8fa4be',
    '#f8fcff',
    '#5c6c82',
  ];
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    ctx.beginPath();
    ctx.moveTo(outerPts[i][0], outerPts[i][1]);
    ctx.lineTo(outerPts[next][0], outerPts[next][1]);
    ctx.lineTo(tablePts[next][0], tablePts[next][1]);
    ctx.lineTo(tablePts[i][0], tablePts[i][1]);
    ctx.closePath();
    const toneIdx = (i + (spinPhase > 0.25 ? 1 : 0)) % sides;
    ctx.fillStyle = facetTones[toneIdx];
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }

  // Center table facet with crisp angled light reflection
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    if (i === 0) ctx.moveTo(tablePts[i][0], tablePts[i][1]);
    else ctx.lineTo(tablePts[i][0], tablePts[i][1]);
  }
  ctx.closePath();
  const tableGrad = ctx.createLinearGradient(-dR * 0.5, dCy - dR * 0.5, dR * 0.5, dCy + dR * 0.5);
  tableGrad.addColorStop(0, '#ffffff');
  tableGrad.addColorStop(0.42, '#cfe6f8');
  tableGrad.addColorStop(0.65, '#8ca0b8');
  tableGrad.addColorStop(1, '#f4fbff');
  ctx.fillStyle = tableGrad;
  ctx.fill();

  // 4 Tiny Polished 18K Gold Claw Prongs gripping the diamond corners
  const prongAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  for (const pa of prongAngles) {
    const px = Math.cos(pa) * dR * 0.94;
    const py = dCy + Math.sin(pa) * dR * 0.86;
    ctx.fillStyle = '#f5d996';
    ctx.strokeStyle = '#6e4a18';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.25, dR * 0.17), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 5. Subtle Realistic Optical Diamond Fire Glint (delicate, NOT a giant cartoon star!)
  const glintInt = Math.pow(0.5 + 0.5 * Math.sin(nowMs * 0.0055 + pose.cx * 0.04), 3.0);
  if (glintInt > 0.28) {
    const gx = -dR * 0.28;
    const gy = dCy - dR * 0.28;
    const rLen = dR * (1.25 + glintInt * 0.95);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.78 * glintInt})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-rLen, 0);
    ctx.lineTo(rLen, 0);
    ctx.moveTo(0, -rLen * 0.85);
    ctx.lineTo(0, rLen * 0.85);
    ctx.stroke();
    // Tiny prismatic dispersion dot
    ctx.fillStyle = `rgba(180, 238, 255, ${0.65 * glintInt})`;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.5, dR * 0.22), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Conflict-Free 5-Priority Hand Gesture State Machine for 初雪八音盒:
 * P1 (2 Hands): 🫶 Two-Hand Heart -> Pink Heart Firework + Sakura Tree (blocks 1-hand gestures)
 * P2 (1 Hand Static): 👌 OK-Pinch -> Float Diamond Ring to Camera Close-Up (release returns ring)
 * P3 (1 Hand Static): ✊ Fist (>=250ms) -> ✋ Open -> Open Ring Box + Firework (800ms motion lockout)
 * P4 (1 Hand Dynamic): 👋 Horizontal Wave -> Cycle Tree Palette + Flip Polaroid (open palm only)
 * P5 (1 Hand Dynamic): ❄️ Rapid Shake -> Snowstorm Vortex (open palm only)
 */
export class MusicBoxGestureController {
  private active = false;
  private stream: MediaStream | null = null;
  private rafId = 0;
  private lastPalmX: number | null = null;
  private lastPalmY: number | null = null;
  private shakeEnergy = 0;
  private fistStartMs = 0;
  private pinchActive = false;
  private motionLockUntilMs = 0;
  private lastWaveMs = 0;
  private lastShakeMs = 0;
  private lastHeartMs = 0;
  private arRingTryOn = false;

  public setArRingTryOn(enabled: boolean) {
    this.arRingTryOn = enabled;
  }

  public async start(
    videoEl: HTMLVideoElement,
    canvasEl: HTMLCanvasElement,
    cbs: GestureCallbacks
  ): Promise<boolean> {
    if (this.active) return true;
    try {
      cbs.onStatus('正在加载手势模型与摄像头…');
      await loadMediaPipeHandsScript();
      if (!window.Hands) throw new Error('手势模型初始化失败');

      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: 'user' },
        audio: false,
      });
      videoEl.srcObject = this.stream;
      await videoEl.play();

      const ctx = canvasEl.getContext('2d');
      const hands = new window.Hands({
        locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });
      hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 0, // Lite model: 3x faster load & smoother tracking in dim room lighting
        minDetectionConfidence: 0.45,
        minTrackingConfidence: 0.45,
      });

      let modelReady = false;
      let lastStatusText = '';
      let lastStatusTime = 0;
      const emitStatus = (text: string, force = false) => {
        const t = performance.now();
        if (force || text !== lastStatusText || t - lastStatusTime > 2600) {
          lastStatusText = text;
          lastStatusTime = t;
          cbs.onStatus(text);
        }
      };

      hands.onResults((res) => {
        if (!this.active) return;
        const now = performance.now();
        if (!modelReady) {
          modelReady = true;
          emitStatus(
            this.arRingTryOn
              ? '✅ AR 试戴已就绪 · 请将手掌或手背伸到镜头前'
              : '✅ 手势模型已就绪 · 🫶比心 · 👌捏合取戒 · 🤲双手捧转',
            true
          );
        }
        const list = res.multiHandLandmarks || [];
        if (ctx) {
          ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
          if (this.arRingTryOn) {
            if (list.length === 0) {
              smoothedRingPoses.forEach((p) => (p.initialized = false));
            }
            // AR Ring Finger Try-On: seat sparkling 18K diamond ring directly onto Ring Finger (#13-#14)
            list.forEach((lm, idx) => {
              drawArDiamondRingOnFinger(ctx, lm, videoEl, canvasEl.width, canvasEl.height, now, idx);
            });
            // Subtle non-mirrored diagnostic pill inside canvas corner so user sees real-time hand count
            ctx.save();
            ctx.translate(canvasEl.width, 0);
            ctx.scale(-1, 1);
            ctx.fillStyle = list.length > 0 ? 'rgba(34, 197, 94, 0.85)' : 'rgba(234, 179, 8, 0.85)';
            ctx.beginPath();
            ctx.arc(16, 16, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = '600 12px "PingFang SC", "Microsoft YaHei", sans-serif';
            ctx.fillStyle = '#fff8e7';
            ctx.fillText(list.length > 0 ? `已锁定手部 (${list.length}) · 试戴中` : '模型已就绪 · 未检测到手部', 26, 20);
            ctx.restore();
          } else {
            ctx.fillStyle = '#f0c975';
            for (const lm of list) {
              for (const pt of lm) {
                const p = mapLandmarkToCanvas(pt, videoEl, canvasEl.width, canvasEl.height);
                ctx.beginPath();
                ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }

        if (this.arRingTryOn) {
          if (list.length > 0) {
            emitStatus('💍 AR 试戴中 — 钻戒已精准套在你的无名指上，转动手掌欣赏火彩');
          } else {
            emitStatus('💍 请将手背或手掌伸到镜头前，自动为你戴上钻戒');
          }
          return;
        }

        if (list.length === 0) {
          this.lastPalmX = null;
          this.lastPalmY = null;
          this.fistStartMs = 0;
          if (this.pinchActive) {
            this.pinchActive = false;
            cbs.onPinchRing(false);
          }
          emitStatus('🫶比心放爱心烟花 · 👌捏合取戒 · ✊张手开盒 · 👋挥手换树');
          return;
        }

        // PRIORITY 1: Two-Hand Gestures (strictly isolated from all 1-hand gestures!)
        if (list.length >= 2) {
          if (this.pinchActive) {
            this.pinchActive = false;
            cbs.onPinchRing(false);
          }
          this.fistStartMs = 0;
          this.lastPalmX = null;
          if (isTwoHandHeart(list[0], list[1])) {
            if (now - this.lastHeartMs > 2500) {
              this.lastHeartMs = now;
              this.motionLockUntilMs = now + 900;
              cbs.onTwoHandHeart();
              cbs.onStatus('🫶 检测到双手比心！粉色爱心烟花为你绽放');
            }
          } else {
            // PRIORITY 1b: Two-Hand Cupping Orbit — cradle & turn the 3D music box with both hands!
            const palmA = list[0][9];
            const palmB = list[1][9];
            const sep = Math.hypot(palmA.x - palmB.x, palmA.y - palmB.y);
            if (sep > 0.16) {
              const midX = (palmA.x + palmB.x) * 0.5;
              const midY = (palmA.y + palmB.y) * 0.5;
              // Mirrored horizontal axis so moving hands right rotates globe right naturally
              const normX = (0.5 - midX) * 2.2;
              const normY = (0.5 - midY) * 2.0;
              cbs.onTwoHandCupOrbit(normX, normY);
              cbs.onStatus('🤲 双手捧起操控中 — 随双手轻转八音盒视角');
            }
          }
          return;
        }

        // Single-hand gestures
        const lm = list[0];
        const palm = lm[9];
        const okPinchNow = isOkPinch(lm);
        const fistNow = !okPinchNow && isStrictFist(lm);

        // PRIORITY 2: OK-Pinch -> Float Diamond Ring to Camera Close-Up
        if (okPinchNow) {
          this.fistStartMs = 0;
          this.motionLockUntilMs = now + 700;
          if (!this.pinchActive) {
            this.pinchActive = true;
            cbs.onPinchRing(true);
            cbs.onStatus('💍 👌 捏合取戒中 — 钻戒已递到镜头前特写（松手归位）');
          }
          this.lastPalmX = palm.x;
          this.lastPalmY = palm.y;
          return;
        } else if (this.pinchActive) {
          this.pinchActive = false;
          this.motionLockUntilMs = now + 800;
          cbs.onPinchRing(false);
          cbs.onStatus('💍 已松手 · 钻戒优雅飘回丝绒盒');
          this.lastPalmX = palm.x;
          this.lastPalmY = palm.y;
          return;
        }

        // PRIORITY 3: Fist Charge (>=250ms) -> Open Palm Release
        if (fistNow) {
          if (this.fistStartMs === 0) this.fistStartMs = now;
          this.motionLockUntilMs = now + 600;
          cbs.onStatus('✊ 蓄力中…张开手掌弹开戒盒并绽放礼花');
          this.lastPalmX = palm.x;
          this.lastPalmY = palm.y;
          return;
        } else if (this.fistStartMs > 0) {
          const heldMs = now - this.fistStartMs;
          this.fistStartMs = 0;
          if (heldMs >= 250) {
            this.motionLockUntilMs = now + 850;
            cbs.onFistReleaseMagic();
            cbs.onStatus('✨ 张手释放魔法：开戒盒 + 放烟花！');
            this.lastPalmX = palm.x;
            this.lastPalmY = palm.y;
            return;
          }
        }

        // PRIORITY 4 & 5: Open-Palm Dynamic Gestures (Wave & Shake — locked out after static gestures)
        if (now >= this.motionLockUntilMs && this.lastPalmX !== null && this.lastPalmY !== null) {
          const dx = palm.x - this.lastPalmX;
          const dy = palm.y - this.lastPalmY;
          const speed = Math.hypot(dx, dy);

          if (Math.abs(dx) > 0.16 && Math.abs(dy) < 0.085 && now - this.lastWaveMs > 1400) {
            this.lastWaveMs = now;
            this.shakeEnergy = 0;
            cbs.onWaveNextStyle();
            cbs.onStatus('👋 挥手切换圣诞树配色与相册');
          } else {
            this.shakeEnergy = this.shakeEnergy * 0.72 + speed * 2.1;
            if (this.shakeEnergy > 0.42 && now - this.lastShakeMs > 500) {
              this.lastShakeMs = now;
              cbs.onShakeSnow();
              cbs.onStatus('❄️ 摇晃雪球！暴风雪漩涡已触发');
            }
          }
        }
        this.lastPalmX = palm.x;
        this.lastPalmY = palm.y;
      });

      this.active = true;
      cbs.onStatus(
        this.arRingTryOn
          ? '⏳ 摄像头已开启，正在初始化无名指识别模型…'
          : '⏳ 摄像头已开启，正在初始化手势识别模型…'
      );

      let busy = false;
      const pump = async () => {
        if (!this.active) return;
        if (!busy && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
          busy = true;
          try {
            await hands.send({ image: videoEl });
          } catch (err) {
            if (!modelReady) {
              cbs.onStatus('手部模型加载失败（网络受限），可点击镜框内「模拟手部演示」');
            }
          } finally {
            busy = false;
          }
        }
        this.rafId = requestAnimationFrame(pump);
      };
      pump();
      return true;
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? '摄像头权限被拒绝，请在浏览器地址栏允许摄像头权限'
          : !navigator.mediaDevices
            ? '当前非 HTTPS/localhost 地址，浏览器禁止调用摄像头（请用 http://localhost:3000/）'
            : '无法打开摄像头，请检查设备是否被占用';
      cbs.onStatus(msg);
      this.stop();
      return false;
    }
  }

  public stop() {
    this.active = false;
    cancelAnimationFrame(this.rafId);
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.lastPalmX = null;
    this.lastPalmY = null;
    this.fistStartMs = 0;
    this.pinchActive = false;
  }
}

/**
 * Web Audio Microphone Blow Detector: blow gently into the mic to blow out the candle & make a wish!
 */
export class CandleMicBlowDetector {
  private active = false;
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private rafId = 0;
  private lastBlowMs = 0;

  public async start(onBlow: () => void, onError: (msg: string) => void): Promise<boolean> {
    if (this.active) return true;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      const src = this.ctx.createMediaStreamSource(this.stream);
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      this.active = true;

      const check = () => {
        if (!this.active) return;
        analyser.getByteFrequencyData(data);
        let lowSum = 0;
        for (let i = 1; i <= 14; i++) lowSum += data[i];
        const avgLow = lowSum / 14;
        const now = performance.now();
        if (avgLow > 142 && now - this.lastBlowMs > 4500) {
          this.lastBlowMs = now;
          onBlow();
        }
        this.rafId = requestAnimationFrame(check);
      };
      check();
      return true;
    } catch {
      onError('未获取到麦克风权限，可直接点「吹烛许愿」触发');
      this.stop();
      return false;
    }
  }

  public stop() {
    this.active = false;
    cancelAnimationFrame(this.rafId);
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
