/**
 * The wire contract between clients and the Sync Core, shared by the backend
 * and (later) the typed client. Validated with Zod at the boundary so the
 * server never trusts an unparsed payload. See .agents/rules/backend.md.
 */
import { z } from 'zod';
import { WhitelistBundleSchema } from '@the-parent-app/core/bundle';
import { DeviceGrantSchema } from '@the-parent-app/core/pairing';

export const SignedBundleSchema = z.object({
  bundle: WhitelistBundleSchema,
  signature: z.string().min(1),
});
export type SignedBundleMessage = z.infer<typeof SignedBundleSchema>;

export const CreateFamilyResponseSchema = z.object({
  familyId: z.string().min(1),
  ownerToken: z.string().min(1),
});
export type CreateFamilyResponse = z.infer<typeof CreateFamilyResponseSchema>;

export const SignupChallengeResponseSchema = z.object({
  challenge: z.string().min(1),
  bits: z.number().int().min(0),
  inviteRequired: z.boolean(),
});
export type SignupChallengeResponse = z.infer<typeof SignupChallengeResponseSchema>;

export const CreateFamilyRequestSchema = z.object({
  challenge: z.string().max(200),
  nonce: z.number(),
});
export type CreateFamilyRequest = z.infer<typeof CreateFamilyRequestSchema>;

/** A WebAuthn response as JSON; the server's WebAuthn library checks the rest. */
const WebAuthnResponseSchema = z.object({ id: z.string().min(1).max(1024) }).passthrough();

export const PasskeyVaultSchema = z.string().startsWith('v1.').max(4096);

export const RegisterPasskeyRequestSchema = z.object({
  response: WebAuthnResponseSchema,
  vault: PasskeyVaultSchema,
});
export type RegisterPasskeyRequest = z.infer<typeof RegisterPasskeyRequestSchema>;

export const PasskeySignInRequestSchema = z.object({ response: WebAuthnResponseSchema });
export type PasskeySignInRequest = z.infer<typeof PasskeySignInRequestSchema>;

export const PasskeySignInResponseSchema = z.object({
  familyId: z.string().min(1),
  vault: PasskeyVaultSchema,
});
export type PasskeySignInResponse = z.infer<typeof PasskeySignInResponseSchema>;

const Base64UrlSchema = z.string().regex(/^[A-Za-z0-9_-]+$/);
const PushEndpointSchema = z.string().url().max(2048);

/** A browser PushSubscription as `toJSON()` gives it: a 65-byte P-256 key and a 16-byte secret. */
export const PushSubscriptionRequestSchema = z.object({
  endpoint: PushEndpointSchema,
  keys: z.object({
    p256dh: Base64UrlSchema.length(87),
    auth: Base64UrlSchema.length(22),
  }),
});
export type PushSubscriptionRequest = z.infer<typeof PushSubscriptionRequestSchema>;

export const PushUnsubscribeRequestSchema = z.object({ endpoint: PushEndpointSchema });
export type PushUnsubscribeRequest = z.infer<typeof PushUnsubscribeRequestSchema>;

export const PushConfigResponseSchema = z.discriminatedUnion('available', [
  z.object({ available: z.literal(true), publicKey: z.string().min(1) }),
  z.object({ available: z.literal(false) }),
]);
export type PushConfigResponse = z.infer<typeof PushConfigResponseSchema>;

/** What the server encrypts into a push: the request title only, never a child or device id. */
export const NewRequestPushSchema = z.object({
  kind: z.literal('new-request'),
  requestId: z.string().min(1),
  title: z.string().min(1).max(200),
});
export type NewRequestPush = z.infer<typeof NewRequestPushSchema>;

/** A successful pairing returns a device grant; the parent app adds its public
 * key to form the QR payload (see core/pairing). */
export const PairResponseSchema = DeviceGrantSchema;
export type PairResponse = z.infer<typeof PairResponseSchema>;

export const PushBundleRequestSchema = z.object({
  signedBundle: SignedBundleSchema,
});
export type PushBundleRequest = z.infer<typeof PushBundleRequestSchema>;

export const PullBundleResponseSchema = z.object({
  signedBundle: SignedBundleSchema.nullable(),
});
export type PullBundleResponse = z.infer<typeof PullBundleResponseSchema>;

export const AccessRequestTargetSchema = z.enum(['video', 'channel', 'playlist']);
export type AccessRequestTarget = z.infer<typeof AccessRequestTargetSchema>;

export const AccessRequestStatusSchema = z.enum(['pending', 'approved', 'denied']);
export type AccessRequestStatus = z.infer<typeof AccessRequestStatusSchema>;

const THUMBNAIL_HOSTS: ReadonlySet<string> = new Set([
  'i.ytimg.com',
  'yt3.ggpht.com',
  'yt3.googleusercontent.com',
]);

function isYouTubeThumbnail(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && THUMBNAIL_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

/** A thumbnail is decoration: one from any other host is dropped, never rendered. */
export const ThumbnailUrlSchema = z
  .string()
  .max(2048)
  .refine(isYouTubeThumbnail)
  .optional()
  .catch(undefined);

export const RefIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

/**
 * A child's ask to watch or subscribe. Informational only: its status never
 * grants playback - only an entry in the parent-signed bundle does.
 */
export const AccessRequestSchema = z.object({
  id: z.string().min(1),
  target: AccessRequestTargetSchema,
  refId: z.string().min(1),
  title: z.string().min(1),
  channelTitle: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  status: AccessRequestStatusSchema,
  createdAtMs: z.number().int().nonnegative(),
  decidedAtMs: z.number().int().nonnegative().optional(),
});
export type AccessRequest = z.infer<typeof AccessRequestSchema>;

export const CreateAccessRequestSchema = z.object({
  target: AccessRequestTargetSchema,
  refId: RefIdSchema,
  title: z.string().trim().min(1).max(300),
  channelTitle: z.string().trim().min(1).max(300).optional().catch(undefined),
  thumbnailUrl: ThumbnailUrlSchema,
});
export type CreateAccessRequest = z.infer<typeof CreateAccessRequestSchema>;

export const AccessRequestResponseSchema = z.object({ request: AccessRequestSchema });
export type AccessRequestResponse = z.infer<typeof AccessRequestResponseSchema>;

export const AccessRequestListResponseSchema = z.object({
  requests: z.array(AccessRequestSchema),
});
export type AccessRequestListResponse = z.infer<typeof AccessRequestListResponseSchema>;

export const DecideAccessRequestSchema = z.object({
  status: z.enum(['approved', 'denied']),
});
export type DecideAccessRequest = z.infer<typeof DecideAccessRequestSchema>;

export const LookupResponseSchema = z.object({
  target: AccessRequestTargetSchema,
  refId: RefIdSchema,
  title: z.string().min(1),
  channelTitle: z.string().optional(),
  thumbnailUrl: ThumbnailUrlSchema,
});
export type LookupResponse = z.infer<typeof LookupResponseSchema>;

export const DaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Seconds a child's device played one channel on one local day. No video ids, no times of day. */
export const WatchTimeEntrySchema = z.object({
  day: DaySchema,
  channelId: z.string().regex(/^UC[A-Za-z0-9_-]{22}$/),
  channelTitle: z.string().trim().min(1).max(300),
  seconds: z.number().int().min(1).max(86_400),
});
export type WatchTimeEntry = z.infer<typeof WatchTimeEntrySchema>;

/** Cloudflare D1 allows 50 queries per Worker call on the free plan; each entry is one. */
export const MAX_WATCH_TIME_ENTRIES = 40;

export const WatchTimeUploadSchema = z.object({
  entries: z.array(WatchTimeEntrySchema).min(1).max(MAX_WATCH_TIME_ENTRIES),
});
export type WatchTimeUpload = z.infer<typeof WatchTimeUploadSchema>;

export const ChannelWatchTimeSchema = z.object({
  channelId: z.string().min(1),
  channelTitle: z.string().min(1),
  seconds: z.number().int().nonnegative(),
});
export type ChannelWatchTime = z.infer<typeof ChannelWatchTimeSchema>;

export const WatchTimeResponseSchema = z.object({
  days: z.number().int().positive(),
  channels: z.array(ChannelWatchTimeSchema),
});
export type WatchTimeResponse = z.infer<typeof WatchTimeResponseSchema>;

export const DeviceNameSchema = z.object({
  name: z.string().trim().min(1).max(60),
});
export type DeviceName = z.infer<typeof DeviceNameSchema>;

export const PairedDeviceSchema = z.object({
  id: z.string().min(1),
  name: z.string().nullable(),
  pairedDay: DaySchema,
  lastSeenDay: DaySchema,
});
export type PairedDevice = z.infer<typeof PairedDeviceSchema>;

export const PairedDeviceListSchema = z.object({
  devices: z.array(PairedDeviceSchema),
});
export type PairedDeviceList = z.infer<typeof PairedDeviceListSchema>;

export const FamilyEmailResponseSchema = z.object({
  email: z.string().nullable(),
  verified: z.boolean(),
  recoveryOptIn: z.boolean(),
  newsOptIn: z.boolean(),
});
export type FamilyEmailResponse = z.infer<typeof FamilyEmailResponseSchema>;

export const FamilyEmailRequestSchema = z.object({ email: z.string().max(320) });
export type FamilyEmailRequest = z.infer<typeof FamilyEmailRequestSchema>;

export const VerifyFamilyEmailRequestSchema = z.object({
  email: z.string().max(320),
  code: z.string().max(16),
});
export type VerifyFamilyEmailRequest = z.infer<typeof VerifyFamilyEmailRequestSchema>;

export const FamilyEmailConsentRequestSchema = z
  .object({
    recoveryOptIn: z.boolean().optional(),
    newsOptIn: z.boolean().optional(),
  })
  .refine((patch) => patch.recoveryOptIn !== undefined || patch.newsOptIn !== undefined);
export type FamilyEmailConsentRequest = z.infer<typeof FamilyEmailConsentRequestSchema>;
