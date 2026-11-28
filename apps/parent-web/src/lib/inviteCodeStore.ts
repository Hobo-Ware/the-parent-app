const STORAGE_KEY = 'tpa-invite-code';

export interface InviteCodeStore {
  load(): string;
  save(code: string): void;
  clear(): void;
}

export function createInviteCodeStore(): InviteCodeStore {
  return {
    load() {
      try {
        return localStorage.getItem(STORAGE_KEY) ?? '';
      } catch {
        return '';
      }
    },
    save(code) {
      try {
        localStorage.setItem(STORAGE_KEY, code);
      } catch {
        return;
      }
    },
    clear() {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        return;
      }
    },
  };
}
