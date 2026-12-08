import { useEffect, useRef } from 'react';

export type SimGestureStage =
  | 'unbox'
  | 'shake'
  | 'wave'
  | 'pinch'
  | 'heart'
  | 'blow'
  | 'cup';

export interface SimGestureState {
  stage: SimGestureStage;
  timeSec: number;
  durationSec: number;
  label: string;
  subtitle: string;
}

interface SimulatedGestureHudProps {
  visible: boolean;
  state: SimGestureState;
  onSwitchToRealCam?: () => void;
}

type Pt2 = [number, number];

// 21 MediaPipe-style anatomical hand bone connections
const HAND_BONES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17],            // Palm arch
];

function buildOpenHand(cx: number, cy: number, scale: number, mirror = false, spread = 1.0): Pt2[] {
  const s = mirror ? -1 : 1;
  const raw: Pt2[] = [
    [0.0, 0.42],                                            // 0 wrist
    [-0.18, 0.30], [-0.30, 0.14], [-0.38, -0.02], [-0.44, -0.14], // 1..4 thumb
    [-0.14, 0.04], [-0.18 * spread, -0.18], [-0.20 * spread, -0.34], [-0.21 * spread, -0.46], // 5..8 index
    [-0.02, 0.01], [-0.03, -0.22], [-0.03, -0.40], [-0.03, -0.52], // 9..12 middle
    [0.10, 0.04], [0.13 * spread, -0.18], [0.15 * spread, -0.34], [0.16 * spread, -0.45], // 13..16 ring
    [0.21, 0.11], [0.27 * spread, -0.06], [0.31 * spread, -0.20], [0.34 * spread, -0.30], // 17..20 pinky
  ];
  return raw.map(([x, y]) => [cx + x * scale * s, cy + y * scale]);
}

function buildOkPinchHand(cx: number, cy: number, scale: number, pulse: number): Pt2[] {
  const raw: Pt2[] = [
    [0.0, 0.42],                                     // 0 wrist
    [-0.17, 0.28], [-0.26, 0.10], [-0.21, -0.05], [-0.12, -0.14 + pulse * 0.015], // 1..4 thumb curved to tip
    [-0.13, 0.04], [-0.18, -0.11], [-0.16, -0.18], [-0.11, -0.14 - pulse * 0.015], // 5..8 index pinched to thumb!
    [-0.01, 0.01], [0.02, -0.22], [0.04, -0.40], [0.05, -0.52], // 9..12 middle straight
    [0.11, 0.05], [0.16, -0.16], [0.20, -0.32], [0.23, -0.43],  // 13..16 ring straight
    [0.22, 0.12], [0.30, -0.04], [0.35, -0.17], [0.39, -0.27],  // 17..20 pinky straight
  ];
  return raw.map(([x, y]) => [cx + x * scale, cy + y * scale]);
}

function buildTapHand(cx: number, cy: number, scale: number, tapAmt: number): Pt2[] {
  const raw: Pt2[] = [
    [0.04, 0.42],
    [-0.12, 0.28], [-0.20, 0.14], [-0.16, 0.04], [-0.08, 0.02],
    [-0.10, 0.04], [-0.12, -0.18 + tapAmt * 0.06], [-0.13, -0.35 + tapAmt * 0.10], [-0.13, -0.48 + tapAmt * 0.14],
    [0.02, 0.06], [0.04, 0.16], [0.02, 0.22], [-0.01, 0.24],
    [0.12, 0.09], [0.14, 0.19], [0.11, 0.24], [0.08, 0.26],
    [0.21, 0.14], [0.22, 0.23], [0.19, 0.27], [0.16, 0.28],
  ];
  return raw.map(([x, y]) => [cx + x * scale, cy + y * scale]);
}

function buildHalfHeartHand(cx: number, cy: number, scale: number, mirror: boolean): Pt2[] {
  const s = mirror ? -1 : 1;
  // Curved half-heart silhouette: thumb meets bottom tip, index arches over top to center
  const raw: Pt2[] = [
    [-0.28, 0.36],
    [-0.22, 0.24], [-0.14, 0.18], [-0.06, 0.20], [0.0, 0.24],     // thumb curving to bottom point of heart
    [-0.24, 0.04], [-0.20, -0.18], [-0.10, -0.26], [0.0, -0.14],  // index arching to top dip of heart
    [-0.26, 0.08], [-0.24, -0.06], [-0.18, -0.02], [-0.16, 0.08],
    [-0.28, 0.15], [-0.26, 0.04], [-0.21, 0.08], [-0.20, 0.16],
    [-0.29, 0.22], [-0.27, 0.14], [-0.23, 0.18], [-0.22, 0.24],
  ];
  return raw.map(([x, y]) => [cx + x * scale * s, cy + y * scale]);
}

function drawHoloHand(
  ctx: CanvasRenderingContext2D,
  pts: Pt2[],
  strokeCol: string,
  jointCol: string,
  glowCol: string
) {
  ctx.save();
  // Soft holographic palm aura
  const palm = pts[9];
  const aura = ctx.createRadialGradient(palm[0], palm[1], 2, palm[0], palm[1], 44);
  aura.addColorStop(0, glowCol);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(palm[0], palm[1], 44, 0, Math.PI * 2);
  ctx.fill();

  // Translucent anatomical silhouette fill inside palm
  ctx.fillStyle = glowCol.replace(/[\d.]+\)$/, '0.16)');
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const idx of [1, 5, 9, 13, 17]) {
    ctx.lineTo(pts[idx][0], pts[idx][1]);
  }
  ctx.closePath();
  ctx.fill();

  // Luminous skeleton bones
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.shadowColor = strokeCol;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  for (const [a, b] of HAND_BONES) {
    ctx.moveTo(pts[a][0], pts[a][1]);
    ctx.lineTo(pts[b][0], pts[b][1]);
  }
  ctx.stroke();

  // Glowing crystal keypoint joints
  ctx.shadowBlur = 6;
  for (let i = 0; i < pts.length; i++) {
    const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
    ctx.fillStyle = isTip ? '#ffffff' : jointCol;
    ctx.beginPath();
    ctx.arc(pts[i][0], pts[i][1], isTip ? 3.1 : 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Luxury Holographic Simulated Hand-Gesture PIP HUD for Short-Video Demos.
 * Synchronizes 1:1 with the 45-second Viral Showcase Cinema Mode!
 */
export function SimulatedGestureHud({
  visible,
  state,
  onSwitchToRealCam,
}: SimulatedGestureHudProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (!visible) return;
    let rafId = 0;

    const render = (nowMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const t = nowMs * 0.001;
          const cur = stateRef.current;

          ctx.clearRect(0, 0, w, h);

          // Subtle precision calibration grid inside HUD
          ctx.strokeStyle = 'rgba(227, 185, 120, 0.08)';
          ctx.lineWidth = 1;
          for (let gx = 28; gx < w; gx += 28) {
            ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
          }
          for (let gy = 28; gy < h; gy += 28) {
            ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
          }

          const cx = w * 0.5;
          const cy = h * 0.56;

          if (cur.stage === 'unbox') {
            const tap = 0.5 + 0.5 * Math.sin(t * 5.2);
            const pts = buildTapHand(cx + 8, cy + 4, 96, tap);
            drawHoloHand(ctx, pts, '#f2cf82', '#ffe9b8', 'rgba(240, 201, 117, 0.34)');
            // Expanding golden tap ripple at index fingertip
            const tip = pts[8];
            const r = 6 + ((t * 28) % 24);
            ctx.strokeStyle = `rgba(255, 224, 150, ${Math.max(0, 1 - r / 30)})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(tip[0], tip[1], r, 0, Math.PI * 2);
            ctx.stroke();
          } else if (cur.stage === 'shake') {
            const swayX = Math.sin(t * 14.0) * 26;
            const rot = Math.sin(t * 14.0) * 0.22;
            ctx.save();
            ctx.translate(cx + swayX, cy);
            ctx.rotate(rot);
            const pts = buildOpenHand(0, 0, 96, false, 1.08);
            drawHoloHand(ctx, pts, '#7de2ff', '#d6f8ff', 'rgba(110, 224, 255, 0.32)');
            ctx.restore();
            // Motion arcs on both sides
            ctx.strokeStyle = 'rgba(140, 232, 255, 0.45)';
            ctx.lineWidth = 1.6;
            for (const dir of [-1, 1]) {
              ctx.beginPath();
              ctx.arc(cx + dir * 56, cy - 10, 18, dir > 0 ? -0.7 : Math.PI - 0.7, dir > 0 ? 0.7 : Math.PI + 0.7);
              ctx.stroke();
            }
          } else if (cur.stage === 'wave') {
            const sweep = Math.sin(t * 4.2) * 34;
            const tilt = Math.cos(t * 4.2) * 0.22;
            // Golden wave ribbon trail
            ctx.strokeStyle = 'rgba(240, 201, 117, 0.38)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(cx - 58, cy - 22);
            ctx.quadraticCurveTo(cx, cy - 42, cx + 58, cy - 22);
            ctx.stroke();

            ctx.save();
            ctx.translate(cx + sweep, cy + 2);
            ctx.rotate(tilt);
            const pts = buildOpenHand(0, 0, 94, false, 1.0);
            drawHoloHand(ctx, pts, '#f2cf82', '#fff0cc', 'rgba(240, 201, 117, 0.34)');
            ctx.restore();
          } else if (cur.stage === 'pinch') {
            const pulse = Math.sin(t * 4.0);
            const pts = buildOkPinchHand(cx + 4, cy + 4 + pulse * 3, 102, pulse);
            drawHoloHand(ctx, pts, '#ffe094', '#ffffff', 'rgba(255, 214, 128, 0.36)');
            // Sparkling diamond star right at the OK-pinch fingertips!
            const tip = pts[8];
            const r = 10 + Math.sin(t * 9.0) * 3;
            ctx.strokeStyle = 'rgba(255, 248, 224, 0.92)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(tip[0] - r, tip[1]); ctx.lineTo(tip[0] + r, tip[1]);
            ctx.moveTo(tip[0], tip[1] - r); ctx.lineTo(tip[0], tip[1] + r);
            ctx.stroke();
          } else if (cur.stage === 'heart') {
            const beat = 1.0 + Math.sin(t * 6.0) * 0.04;
            const leftPts = buildHalfHeartHand(cx - 2, cy + 4, 102 * beat, false);
            const rightPts = buildHalfHeartHand(cx + 2, cy + 4, 102 * beat, true);
            drawHoloHand(ctx, leftPts, '#ff86c4', '#ffe4f2', 'rgba(255, 116, 188, 0.32)');
            drawHoloHand(ctx, rightPts, '#ff86c4', '#ffe4f2', 'rgba(255, 116, 188, 0.32)');
            // Glowing pink heart core inside hands
            ctx.fillStyle = `rgba(255, 110, 180, ${0.45 + 0.25 * Math.sin(t * 6.0)})`;
            ctx.beginPath();
            ctx.arc(cx, cy + 4, 10 * beat, 0, Math.PI * 2);
            ctx.fill();
          } else if (cur.stage === 'blow') {
            // Animated warm breath acoustic waveform + rising wish sparks
            ctx.save();
            ctx.strokeStyle = '#ffd985';
            ctx.lineWidth = 2.4;
            ctx.shadowColor = '#ffb84d';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            for (let x = 22; x <= w - 22; x += 3) {
              const norm = (x - 22) / (w - 44);
              const env = Math.sin(norm * Math.PI);
              const amp = (16 + 10 * Math.sin(t * 7.5)) * env;
              const y = h * 0.50 + Math.sin(norm * 20.0 - t * 11.0) * amp;
              if (x === 22) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.restore();
            // Floating golden wish sparks
            for (let k = 0; k < 12; k++) {
              const px = 34 + ((k * 37 + t * 24) % (w - 68));
              const py = h - 24 - ((t * 36 + k * 21) % (h - 46));
              ctx.fillStyle = 'rgba(255, 224, 145, 0.78)';
              ctx.beginPath();
              ctx.arc(px, py, 2.0, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            // 'cup' — Two cupped hands gently cradling & tilting the music box
            const tilt = Math.sin(t * 2.2) * 14;
            const leftPts = buildOpenHand(cx - 48 + tilt * 0.4, cy + 8, 76, false, 0.85);
            const rightPts = buildOpenHand(cx + 48 + tilt * 0.4, cy + 8, 76, true, 0.85);
            drawHoloHand(ctx, leftPts, '#f0c975', '#fff2d2', 'rgba(240, 201, 117, 0.28)');
            drawHoloHand(ctx, rightPts, '#f0c975', '#fff2d2', 'rgba(240, 201, 117, 0.28)');
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [visible]);

  if (!visible) return null;

  const pct = Math.min(100, Math.max(0, (state.timeSec / state.durationSec) * 100));
  const mmss = (sec: number) => {
    const s = Math.floor(sec);
    return `0:${String(s).padStart(2, '0')}`;
  };

  return (
    <aside
      aria-label="虚拟仿真手势追踪示教窗"
      style={{ width: 236, height: 176 }}
      className="fixed bottom-12 left-5 z-30 flex flex-col overflow-hidden rounded-2xl border border-[#e3b978]/55 bg-[#120d0b]/84 shadow-[0_16px_42px_rgba(0,0,0,0.72)] backdrop-blur-md"
    >
      {/* Top HUD bar */}
      <div className="flex items-center justify-between border-b border-[#e3b978]/18 px-3 py-1.5">
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#7de2ff]" />
          <span className="text-[10.5px] font-medium tracking-wide text-[#f6e6c8]">
            {state.label}
          </span>
        </div>
        <span className="font-mono text-[10px] text-[#c7b394]">
          {mmss(state.timeSec)} / {mmss(state.durationSec)}
        </span>
      </div>

      {/* Holographic articulated hand canvas */}
      <div className="relative flex-1">
        <canvas ref={canvasRef} width={236} height={116} className="h-full w-full" />
        <div className="pointer-events-none absolute inset-x-2.5 bottom-1.5 flex items-center justify-between">
          <span className="rounded bg-black/55 px-1.5 py-0.5 text-[10px] text-[#dfd1bc]">
            {state.subtitle}
          </span>
          {onSwitchToRealCam && (
            <button
              type="button"
              onClick={onSwitchToRealCam}
              className="pointer-events-auto rounded border border-[#e3b978]/40 bg-black/60 px-1.5 py-0.5 text-[9.5px] text-[#f0c975] hover:bg-black/85"
            >
              切实景
            </button>
          )}
        </div>
      </div>

      {/* Smooth 45s timeline progress strip */}
      <div className="h-1 w-full bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-[#7de2ff] via-[#f0c975] to-[#ff86c4] transition-[width] duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>
    </aside>
  );
}
