import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PHOTO_FRAME,
  loadPhotoFrameConfig,
  savePhotoFrameConfig,
  validatePhotoFrameConfig,
  type PhotoFrameConfig,
} from './photoFrameStorage';
import type { StorageLike } from './backdropStorage';

function createMemoryStorage(): StorageLike {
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

test('validatePhotoFrameConfig rejects empty date or caption without silent fallback', () => {
  const empty = validatePhotoFrameConfig({ dateText: '   ', caption: '' });
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.dateText);
  assert.ok(empty.errors.caption);

  const ok = validatePhotoFrameConfig({ dateText: '2025.12.24', caption: '和你看的第一场雪' });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, {});
});

test('savePhotoFrameConfig and loadPhotoFrameConfig round-trip custom style, photo, and caption', () => {
  const storage = createMemoryStorage();
  const sample: PhotoFrameConfig = {
    style: 'brass',
    photoDataUrl: 'data:image/jpeg;base64,ZmFrZQ==',
    dateText: '2025.12.25',
    caption: '永远珍藏的平安夜',
  };

  const saved = savePhotoFrameConfig(sample, storage);
  assert.equal(saved.ok, true);

  const loaded = loadPhotoFrameConfig(storage);
  assert.deepEqual(loaded, sample);
});

test('loadPhotoFrameConfig falls back cleanly when storage is empty or corrupted', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(loadPhotoFrameConfig(storage), DEFAULT_PHOTO_FRAME);

  storage.setItem('first_snow_musicbox_photo_frame_v1', '{bad-json');
  assert.deepEqual(loadPhotoFrameConfig(storage), DEFAULT_PHOTO_FRAME);
});
