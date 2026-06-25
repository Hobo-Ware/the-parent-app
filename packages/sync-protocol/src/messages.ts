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
