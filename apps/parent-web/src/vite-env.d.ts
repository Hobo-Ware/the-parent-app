/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** When set, the parent app talks to a real Sync Core instead of the in-browser demo. */
  readonly VITE_SYNC_ENDPOINT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
