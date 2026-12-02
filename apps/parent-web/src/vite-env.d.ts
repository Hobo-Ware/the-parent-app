/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SYNC_ENDPOINT?: string;
  readonly VITE_KIDS_APK_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
