import { describe, expect, it } from 'bun:test';
import { createRoot, createSignal } from 'solid-js';
import { createStableList } from './createStableList';

describe('util: createStableList', () => {
  it('should keep the same item object for a key across fresh copies', () => {
    createRoot((dispose) => {
      const [list, setList] = createSignal([
        { id: 'a', n: 1 },
        { id: 'b', n: 1 },
      ]);
      const stable = createStableList(list, (item) => item.id);
      const first = stable().at(0);
      setList([
        { id: 'b', n: 2 },
        { id: 'a', n: 1 },
        { id: 'c', n: 1 },
      ]);
      expect(stable().map((item) => item.id)).toEqual(['b', 'a', 'c']);
      expect(stable().at(1)).toBe(first);
      expect(stable().at(0)?.n).toBe(2);
      dispose();
    });
  });
});
