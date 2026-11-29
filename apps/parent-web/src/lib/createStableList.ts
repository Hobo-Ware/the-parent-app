import { createComputed } from 'solid-js';
import { createStore, reconcile } from 'solid-js/store';

/**
 * Mirrors a list into a store keyed by `key`, so an item that comes back as a
 * fresh object with the same key keeps its identity and its rendered row.
 */
export function createStableList<T extends object>(
  source: () => readonly T[],
  key: (item: T) => string,
): () => readonly T[] {
  const [rows, setRows] = createStore<{ key: string; item: T }[]>([]);
  createComputed(() =>
    setRows(
      reconcile(
        source().map((item) => ({ key: key(item), item })),
        { key: 'key' },
      ),
    ),
  );
  return () => rows.map((row) => row.item);
}
