import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cloneDefaultRituals,
  countPartnerNotes,
  decodeRitualsFromHash,
  encodeRitualsToHash,
  getCapsuleStatus,
  getStepFrequencies,
  isStripNoteActive,
  loadRitualsFromStorage,
  saveRitualsToStorage,
  STRIP_PRESETS,
  toggleStripNote,
  validateCapsuleLetter,
  validateWishInput,
} from './coupleRituals';
import type { StorageLike } from './backdropStorage';

function createMemStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('getCapsuleStatus enforces dual-seal and optional future unlock date rules', () => {
  const ref = new Date(2026, 11, 1); // 2026-12-01

  assert.equal(
    getCapsuleStatus({ letterA: 'hi', sealedA: false, letterB: '', sealedB: false, unlockDate: '' }, ref),
    'draft'
  );
  assert.equal(
    getCapsuleStatus({ letterA: 'hi', sealedA: true, letterB: '', sealedB: false, unlockDate: '' }, ref),
    'waiting_b'
  );
  assert.equal(
    getCapsuleStatus(
      { letterA: 'hi', sealedA: true, letterB: 'reply', sealedB: true, unlockDate: '2026-12-24' },
      ref
    ),
    'date_locked'
  );
  assert.equal(
    getCapsuleStatus(
      { letterA: 'hi', sealedA: true, letterB: 'reply', sealedB: true, unlockDate: '2026-12-01' },
      ref
    ),
    'unlocked'
  );
  assert.equal(
    getCapsuleStatus(
      { letterA: 'hi', sealedA: true, letterB: 'reply', sealedB: true, unlockDate: '' },
      ref
    ),
    'unlocked'
  );
});

test('validateCapsuleLetter and validateWishInput reject empty inputs cleanly', () => {
  assert.equal(validateCapsuleLetter('   ').valid, false);
  assert.equal(validateCapsuleLetter('圣诞快乐，明年见').valid, true);

  const badWish = validateWishInput('', '  ');
  assert.equal(badWish.valid, false);
  assert.ok(badWish.errors.title);
  assert.ok(badWish.errors.secretText);

  const okWish = validateWishInput('热红酒券', '下雪天一起喝热红酒');
  assert.equal(okWish.valid, true);
});

test('punched-paper strip toggling, partner counts, and frequencies work accurately', () => {
  let steps = [...STRIP_PRESETS.empty];
  assert.deepEqual(countPartnerNotes(steps), { aCount: 0, bCount: 0, total: 0 });

  // Partner A punches col 0 row 0 (C6) & col 3 row 3 (G5)
  steps = toggleStripNote(steps, 0, 0);
  steps = toggleStripNote(steps, 3, 3);
  // Partner B punches col 8 row 4 (E5)
  steps = toggleStripNote(steps, 4, 8);

  assert.equal(isStripNoteActive(steps, 0, 0), true);
  assert.equal(isStripNoteActive(steps, 4, 8), true);
  assert.deepEqual(countPartnerNotes(steps), { aCount: 2, bCount: 1, total: 3 });

  const freqs0 = getStepFrequencies(steps, 0);
  assert.deepEqual(freqs0, [1046.5]);

  // Toggle off col 0 row 0
  steps = toggleStripNote(steps, 0, 0);
  assert.equal(isStripNoteActive(steps, 0, 0), false);
  assert.deepEqual(countPartnerNotes(steps), { aCount: 1, bCount: 1, total: 2 });
});

test('rituals state round-trips through localStorage and URL hash sharing', () => {
  const mem = createMemStorage();
  const state = cloneDefaultRituals();
  state.capsule.letterA = '给你的圣诞胶囊';
  state.capsule.sealedA = true;
  state.capsule.letterB = '我也盖章啦';
  state.capsule.sealedB = true;
  state.stripSteps = toggleStripNote(STRIP_PRESETS.empty, 2, 1);
  state.wishes[0].revealed = true;
  state.wishes[0].redeemed = true;

  assert.equal(saveRitualsToStorage(state, mem), true);
  const loaded = loadRitualsFromStorage(mem);
  assert.ok(loaded);
  assert.equal(loaded.capsule.sealedA, true);
  assert.equal(loaded.capsule.letterB, '我也盖章啦');
  assert.equal(loaded.wishes[0].redeemed, true);
  assert.equal(isStripNoteActive(loaded.stripSteps, 2, 1), true);

  const hash = encodeRitualsToHash(state);
  assert.ok(hash.startsWith('#ritual='));
  const decoded = decodeRitualsFromHash(hash);
  assert.ok(decoded);
  assert.equal(decoded.capsule.letterA, '给你的圣诞胶囊');
  assert.equal(decoded.capsule.sealedB, true);
  assert.equal(decoded.wishes[0].revealed, true);
  assert.equal(isStripNoteActive(decoded.stripSteps, 2, 1), true);
});
