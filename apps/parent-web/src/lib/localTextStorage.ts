import { type TextStorage } from './TextStorage';

export function localTextStorage(key: string): TextStorage {
  return {
    read() {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    write(value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        // storage unavailable (private mode): the value is simply not kept
      }
    },
  };
}
