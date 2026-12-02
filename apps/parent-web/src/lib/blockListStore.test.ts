import { describe, expect, test } from 'bun:test';
import { createBlockListStore } from './blockListStore';
import { type TextStorage } from './TextStorage';

function memory(initial: string | null): TextStorage & { value: string | null } {
  const box = {
    value: initial,
    read: () => box.value,
    write: (next: string) => {
      box.value = next;
    },
  };
  return box;
}

describe('parent-web: blockListStore', () => {
  test('should save and load the switched-on list ids', () => {
    const storage = memory(null);
    const store = createBlockListStore({ storage, knownIds: ['a', 'b'] });
    store.save(new Set(['b', 'a']));
    expect(storage.value).toBe('["a","b"]');
    expect([...store.load()]).toEqual(['a', 'b']);
  });

  test('should drop ids that no longer exist', () => {
    const store = createBlockListStore({ storage: memory('["a","gone",3]'), knownIds: ['a'] });
    expect([...store.load()]).toEqual(['a']);
  });

  test('should load nothing from missing or broken storage', () => {
    expect(createBlockListStore({ storage: memory(null), knownIds: ['a'] }).load().size).toBe(0);
    expect(createBlockListStore({ storage: memory('{not json'), knownIds: ['a'] }).load().size).toBe(0);
    expect(createBlockListStore({ storage: memory('{"a":1}'), knownIds: ['a'] }).load().size).toBe(0);
  });
});
