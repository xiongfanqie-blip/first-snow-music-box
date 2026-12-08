import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKDROP_STORAGE_KEY,
  clearBackdropPhoto,
  computeCoverCrop,
  loadBackdropPhoto,
  MAX_UPLOAD_BYTES,
  saveBackdropPhoto,
  validatePhotoFile,
  type StorageLike,
} from './backdropStorage';

function createMemoryStorage(options?: { throwOnSet?: boolean }): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      if (options?.throwOnSet) {
        throw new Error('QuotaExceededError');
      }
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

test('computeCoverCrop fills 16:9 cleanly for ultrawide, portrait, and exact 16:9 photos', () => {
  // Exact 16:9 -> full frame
  const exact = computeCoverCrop(1920, 1080, 1280, 720);
  assert.equal(exact.sx, 0);
  assert.equal(exact.sy, 0);
  assert.equal(exact.sw, 1920);
  assert.equal(exact.sh, 1080);

  // Ultrawide 21:9 -> horizontal crop centered
  const wide = computeCoverCrop(2520, 1080, 1280, 720);
  assert.equal(wide.sy, 0);
  assert.equal(wide.sh, 1080);
  assert.ok(Math.abs(wide.sw / wide.sh - 16 / 9) < 0.001);
  assert.ok(wide.sx > 0);

  // Portrait 3:4 -> vertical crop biased slightly upper-center for faces
  const portrait = computeCoverCrop(1200, 1600, 1280, 720);
  assert.equal(portrait.sx, 0);
  assert.equal(portrait.sw, 1200);
  assert.ok(Math.abs(portrait.sw / portrait.sh - 16 / 9) < 0.001);
  assert.ok(portrait.sy > 0 && portrait.sy + portrait.sh < 1600);
});

test('validatePhotoFile enforces image format and size limits', () => {
  assert.equal(validatePhotoFile({ type: 'image/jpeg', size: 204_800, name: 'couple.jpg' }).valid, true);
  assert.equal(validatePhotoFile({ type: 'image/png', size: 512_000, name: 'snow.png' }).valid, true);
  assert.equal(validatePhotoFile({ type: 'application/pdf', size: 50_000, name: 'doc.pdf' }).valid, false);
  assert.equal(validatePhotoFile({ type: 'image/jpeg', size: 0, name: 'empty.jpg' }).valid, false);
  assert.equal(
    validatePhotoFile({ type: 'image/jpeg', size: MAX_UPLOAD_BYTES + 1, name: 'huge.jpg' }).valid,
    false
  );
});

test('saveBackdropPhoto, loadBackdropPhoto, and clearBackdropPhoto round-trip reliably', () => {
  const mem = createMemoryStorage();
  const sample = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

  assert.equal(loadBackdropPhoto(mem), null);

  const saved = saveBackdropPhoto(sample, mem);
  assert.equal(saved.ok, true);
  assert.equal(mem.getItem(BACKDROP_STORAGE_KEY), sample);
  assert.equal(loadBackdropPhoto(mem), sample);

  clearBackdropPhoto(mem);
  assert.equal(loadBackdropPhoto(mem), null);
});

test('saveBackdropPhoto handles invalid payload and storage quota errors gracefully', () => {
  const mem = createMemoryStorage();
  const bad = saveBackdropPhoto('https://example.com/photo.jpg', mem);
  assert.equal(bad.ok, false);

  const fullStorage = createMemoryStorage({ throwOnSet: true });
  const quotaErr = saveBackdropPhoto('data:image/jpeg;base64,AAAA', fullStorage);
  assert.equal(quotaErr.ok, false);
  assert.ok(quotaErr.error && quotaErr.error.length > 0);
});
