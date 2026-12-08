import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCandleDynamics } from './candlePhysics';

test('calm candle dynamics visibly sway and breathe smoothly without strobing', () => {
  let minFlicker = Infinity;
  let maxFlicker = -Infinity;
  let minSwayX = Infinity;
  let maxSwayX = -Infinity;

  for (let i = 0; i <= 200; i++) {
    const t = i * 0.1;
    const d = computeCandleDynamics(t, 0);
    minFlicker = Math.min(minFlicker, d.flickerFactor);
    maxFlicker = Math.max(maxFlicker, d.flickerFactor);
    minSwayX = Math.min(minSwayX, d.swayX);
    maxSwayX = Math.max(maxSwayX, d.swayX);

    // Must never clip or strobe outside calm photographic bounds
    assert.ok(d.flickerFactor >= 0.86 && d.flickerFactor <= 1.12);
    assert.ok(d.stretchY >= 0.90 && d.stretchY <= 1.09);
  }

  // Visibly alive sway & breathing range
  assert.ok(maxSwayX - minSwayX > 0.65, 'candle swayX should have noticeable gentle range');
  assert.ok(maxFlicker - minFlicker > 0.06, 'candle light should gently breathe over time');
});

test('breeze impulse leans candle flame smoothly and stays bounded', () => {
  const calm = computeCandleDynamics(4.2, 0);
  const breezy = computeCandleDynamics(4.2, 0.95);

  assert.ok(breezy.swayX > calm.swayX + 0.8, 'breeze should bend flame noticeably to the side');
  assert.ok(breezy.stretchY < calm.stretchY, 'breeze should slightly crouch flame height as it leans');
  assert.ok(Number.isFinite(breezy.flickerFactor));
});
