import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDaysTogether,
  decodeKeepsakeFromHash,
  DEFAULT_KEEPSAKE,
  encodeKeepsakeToHash,
  stepSnowParticle,
  validateKeepsakeInput,
  type SnowParticleState,
} from './keepsake';

test('calculateDaysTogether returns inclusive day count and handles invalid/future dates', () => {
  const ref = new Date(2026, 11, 25); // 2026-12-25
  assert.equal(calculateDaysTogether('2026-12-25', ref), 1);
  assert.equal(calculateDaysTogether('2026-12-24', ref), 2);
  assert.equal(calculateDaysTogether('2025-12-25', ref), 366);
  assert.equal(calculateDaysTogether('2027-01-01', ref), null);
  assert.equal(calculateDaysTogether('2026-02-30', ref), null);
  assert.equal(calculateDaysTogether('not-a-date', ref), null);
});

test('validateKeepsakeInput rejects empty required fields without silent fallback', () => {
  const emptyResult = validateKeepsakeInput({
    partnerA: '   ',
    partnerB: '',
    anniversaryDate: '',
    plaqueMotto: 'Forever',
    letterTitle: 'Title',
    letterBody: '   ',
  });
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.partnerA);
  assert.ok(emptyResult.errors.partnerB);
  assert.ok(emptyResult.errors.anniversaryDate);
  assert.ok(emptyResult.errors.letterBody);

  const validResult = validateKeepsakeInput(DEFAULT_KEEPSAKE);
  assert.equal(validResult.valid, true);
  assert.deepEqual(validResult.errors, {});
});

test('encodeKeepsakeToHash and decodeKeepsakeFromHash round-trip UTF-8 Chinese text faithfully', () => {
  const custom = {
    keepsake: {
      partnerA: '陈星河',
      partnerB: '沈清欢',
      anniversaryDate: '2023-05-20',
      plaqueMotto: 'Merry Xmas 2026',
      letterTitle: '给最爱的你',
      letterBody: '愿每个雪夜都有你在身边，圣诞快乐！',
    },
    finish: 'mahogany_rosegold' as const,
    atmosphere: 'aurora' as const,
  };

  const hash = encodeKeepsakeToHash(custom);
  assert.ok(hash.startsWith('#gift='));

  const decoded = decodeKeepsakeFromHash(hash);
  assert.ok(decoded !== null);
  assert.deepEqual(decoded, custom);

  assert.equal(decodeKeepsakeFromHash('#invalid'), null);
  assert.equal(decodeKeepsakeFromHash('#gift=%%%not-base64%%%'), null);
});

test('stepSnowParticle confines flakes inside spherical dome and swirls upward on shake', () => {
  const domeCenterY = 2.0;
  const domeRadius = 1.6;
  const floorY = 0.85;

  const p: SnowParticleState = {
    x: 0.9,
    y: 1.5,
    z: 0.2,
    vx: 0,
    vy: 0,
    vz: 0,
    phase: 1.2,
    speed: 1.0,
  };

  // Apply strong shake for 30 frames
  for (let i = 0; i < 30; i++) {
    stepSnowParticle(p, 1 / 60, i * (1 / 60), 1.0, domeCenterY, domeRadius, floorY);
    const dist = Math.hypot(p.x, p.y - domeCenterY, p.z);
    assert.ok(dist <= domeRadius * 0.95 + 1e-4, `Particle escaped dome: ${dist}`);
  }

  // Particle should have gained horizontal swirling momentum
  assert.ok(Math.hypot(p.vx, p.vz) > 0.1);

  // When flake falls below floorY, it should recycle near top of dome
  p.y = floorY - 0.1;
  stepSnowParticle(p, 1 / 60, 2.0, 0, domeCenterY, domeRadius, floorY);
  assert.ok(p.y > domeCenterY, 'Snowflake should respawn in upper hemisphere');
});
