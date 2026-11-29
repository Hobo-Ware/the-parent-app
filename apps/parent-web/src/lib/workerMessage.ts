export const WORKER_MESSAGE = {
  newRequest: 'new-request',
  showRequests: 'show-requests',
} as const;

export type WorkerMessageType = (typeof WORKER_MESSAGE)[keyof typeof WORKER_MESSAGE];

export const workerMessage = (type: WorkerMessageType) => ({ type });

export function parseWorkerMessage(data: unknown): WorkerMessageType | null {
  if (typeof data !== 'object' || data === null || !('type' in data)) return null;
  return Object.values(WORKER_MESSAGE).find((type) => type === data.type) ?? null;
}
