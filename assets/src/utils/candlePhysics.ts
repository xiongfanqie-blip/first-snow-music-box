export interface CandleDynamics {
  /** Horizontal lean/sway driver (X axis), centered around 0, increases with breeze */
  swayX: number;
  /** Depth lean/sway driver (Z axis), centered around 0 */
  swayZ: number;
  /** Smooth luminance/buoyancy multiplier centered near 1.0 (never strobing) */
  flickerFactor: number;
  /** Signed luminance delta (flickerFactor - 1.0) */
  flickerDelta: number;
  /** Subtle vertical stretch factor for the teardrop flame */
  stretchY: number;
}

/**
 * Computes calm, organic indoor beeswax candle convection dynamics plus
 * smooth response to a passing draft (`breezeEnergy` in [0, 1]).
 *
 * Uses incommensurate low-frequency harmonics + gentle breathing envelopes
 * so the flame visibly sways and breathes like a real indoor candle without
 * harsh high-frequency strobing or robotic repetition.
 */
export function computeCandleDynamics(
  elapsedSec: number,
  breezeEnergy = 0
): CandleDynamics {
  const t = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const breeze = Math.min(Math.max(Number.isFinite(breezeEnergy) ? breezeEnergy : 0, 0), 1);

  // Slow indoor room-air convection envelope (cycles every ~9-14s so motion breathes organically)
  const calmBreath = 0.62 + 0.38 * Math.sin(t * 0.43 + 0.7) * Math.cos(t * 0.27);

  // Multi-harmonic gentle flame tip sway (non-periodic feel)
  const ambientX =
    (Math.sin(t * 1.15) * 0.42 +
      Math.sin(t * 2.38 + 1.2) * 0.24 +
      Math.cos(t * 3.75 + 0.4) * 0.11) *
    calmBreath;

  const ambientZ =
    (Math.cos(t * 0.94 + 0.6) * 0.34 +
      Math.sin(t * 2.05 + 2.1) * 0.18 +
      Math.sin(t * 3.22) * 0.08) *
    calmBreath;

  // Passing breeze bends the flame gently to the right (toward the snow globe) with soft flutter
  const breezeLeanX = breeze * (1.28 + Math.sin(t * 7.4) * 0.24);
  const breezeLeanZ = breeze * (0.36 * Math.cos(t * 6.1 + 0.8));

  const swayX = ambientX + breezeLeanX;
  const swayZ = ambientZ + breezeLeanZ;

  // Warm photographic candlelight breathing (~±6% calm, dips slightly on strong breeze, zero strobe)
  const ambientFlicker =
    Math.sin(t * 1.65) * 0.036 +
    Math.cos(t * 2.87 + 0.9) * 0.021 +
    Math.sin(t * 4.55 + 1.7) * 0.011;

  const breezeDip = -breeze * 0.065 + breeze * Math.sin(t * 8.2) * 0.025;
  const flickerDelta = Math.max(-0.14, Math.min(0.11, ambientFlicker + breezeDip));
  const flickerFactor = 1.0 + flickerDelta;

  // Buoyant flame height gently elongates when calm and crouches slightly when leaning in a breeze
  const stretchY = Math.max(
    0.90,
    Math.min(1.09, 1.0 + flickerDelta * 0.65 - breeze * 0.055)
  );

  return {
    swayX,
    swayZ,
    flickerFactor,
    flickerDelta,
    stretchY,
  };
}
