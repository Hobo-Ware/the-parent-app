export interface RequestNotification {
  readonly title: string;
  readonly body: string;
  readonly tag: string;
}

const FALLBACK: RequestNotification = {
  title: 'New request',
  body: 'Open The Parent App to review it.',
  tag: 'request',
};

/**
 * What the service worker shows for a push. Chrome insists every push shows
 * something, so a payload that cannot be read still gives a plain notice.
 */
export function requestNotification(data: unknown): RequestNotification {
  if (typeof data !== 'object' || data === null) return FALLBACK;
  const { kind, requestId, title } = data as Record<string, unknown>;
  if (kind !== 'new-request' || typeof requestId !== 'string' || typeof title !== 'string') {
    return FALLBACK;
  }
  return { title: 'New request', body: title, tag: `request-${requestId}` };
}
