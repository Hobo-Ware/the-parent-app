import { afterEach, describe, expect, it } from 'bun:test';
import { localTextStorage } from './localTextStorage';

const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function stubLocalStorage(value: unknown) {
  Object.defineProperty(globalThis, 'localStorage', { value, configurable: true });
}

afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original);
  else Reflect.deleteProperty(globalThis, 'localStorage');
});

describe('util: localTextStorage', () => {
  it('should read and write the value under its own key', () => {
    const data = new Map<string, string>();
    stubLocalStorage({
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    });
    const storage = localTextStorage('tpa-test');

    expect(storage.read()).toBeNull();
    storage.write('hello');
    expect(storage.read()).toBe('hello');
    expect(data.get('tpa-test')).toBe('hello');
  });

  it('should read null and ignore writes when storage throws', () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    stubLocalStorage({ getItem: blocked, setItem: blocked });
    const storage = localTextStorage('tpa-test');

    expect(storage.read()).toBeNull();
    expect(() => storage.write('hello')).not.toThrow();
  });
});
