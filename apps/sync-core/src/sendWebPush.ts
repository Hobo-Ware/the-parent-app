import { encryptPayload } from './encryptPayload';
import { type UpstreamFetch } from './lookupYouTube';
import { signVapidJwt, type VapidKeys } from './vapid';

const TTL_SECONDS = 24 * 60 * 60;

/** Posts one encrypted message to a browser's push service and returns its HTTP status. */
export async function sendWebPush({
  subscription,
  payload,
  vapid,
  fetch,
  nowMs,
}: {
  subscription: { readonly endpoint: string; readonly p256dh: string; readonly auth: string };
  payload: Uint8Array;
  vapid: VapidKeys;
  fetch: UpstreamFetch;
  nowMs: number;
}): Promise<number> {
  const jwt = await signVapidJwt({
    vapid,
    audience: new URL(subscription.endpoint).origin,
    nowMs,
  });
  const body = await encryptPayload({
    payload,
    keys: { p256dh: subscription.p256dh, auth: subscription.auth },
  });
  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapid.publicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(TTL_SECONDS),
      Urgency: 'normal',
    },
    body,
    redirect: 'manual',
  });
  return res.status;
}
