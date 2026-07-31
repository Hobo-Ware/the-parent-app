/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** When set, the parent app talks to a real Sync Core instead of the in-browser demo. */
  readonly VITE_SYNC_ENDPOINT?: string;
  /** Required only when the target deployment gates family creation. */
  readonly VITE_SIGNUP_SECRET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
