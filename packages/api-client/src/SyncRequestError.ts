export class SyncRequestError extends Error {
  readonly status: number;

  constructor({ method, path, status }: { method: string; path: string; status: number }) {
    super(`sync request failed: ${method} ${path} -> ${status}`);
    this.name = 'SyncRequestError';
    this.status = status;
  }
}
