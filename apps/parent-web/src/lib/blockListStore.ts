export interface TextStorage {
  read(): string | null;
  write(value: string): void;
}

export interface BlockListStore {
  load(): ReadonlySet<string>;
  save(ids: ReadonlySet<string>): void;
}

/** The ids of the block lists a parent switched on, kept on this device only. */
export function createBlockListStore({
  storage,
  knownIds,
}: {
  storage: TextStorage;
  knownIds: readonly string[];
}): BlockListStore {
  const known = new Set(knownIds);
  return {
    load() {
      try {
        const parsed: unknown = JSON.parse(storage.read() ?? '[]');
        if (!Array.isArray(parsed)) return new Set();
        return new Set(parsed.filter((id): id is string => typeof id === 'string' && known.has(id)));
      } catch {
        return new Set();
      }
    },
    save(ids) {
      storage.write(JSON.stringify([...ids].filter((id) => known.has(id)).sort()));
    },
  };
}
