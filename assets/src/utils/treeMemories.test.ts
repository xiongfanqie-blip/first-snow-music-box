import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cloneDefaultTreeMemories,
  loadTreeMemories,
  saveTreeMemories,
  updateTreeMemoryById,
  validateTreeMemoryInput,
} from './treeMemories';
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

test('validateTreeMemoryInput enforces required title, date, and story fields', () => {
  const invalid = validateTreeMemoryInput({ title: '', date: '  ', story: '' });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.date);
  assert.ok(invalid.errors.story);

  const valid = validateTreeMemoryInput({
    title: '圣诞树下的合影',
    date: '2025.12.24',
    story: '那晚雪落满肩头，我们一起听完了一整首平安夜。',
  });
  assert.equal(valid.valid, true);
});

test('updateTreeMemoryById edits only the targeted ornament and persists through localStorage', () => {
  const storage = createMemoryStorage();
  const base = cloneDefaultTreeMemories();
  assert.equal(base.length, 5);

  const updated = updateTreeMemoryById(base, 'first-snow', {
    title: '湖畔初雪之约',
    date: '2025.12.24',
    location: '西湖边',
    story: '把初雪和你的笑脸一起藏进八音盒。',
  });

  assert.equal(updated.find((m) => m.id === 'first-snow')?.title, '湖畔初雪之约');
  assert.equal(updated.find((m) => m.id === 'first-meet')?.title, base[0].title);

  const res = saveTreeMemories(updated, storage);
  assert.equal(res.ok, true);

  const restored = loadTreeMemories(storage);
  assert.equal(restored.find((m) => m.id === 'first-snow')?.title, '湖畔初雪之约');
  assert.equal(restored.find((m) => m.id === 'first-snow')?.location, '西湖边');
});
