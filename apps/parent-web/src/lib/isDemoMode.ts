export function isDemoMode(): boolean {
  return !import.meta.env.VITE_SYNC_ENDPOINT;
}
