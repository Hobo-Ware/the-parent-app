/**
 * A curator's durable identity: the family it owns, the token that authorizes
 * curation, the key it signs whitelists with, and the whitelist itself. Persisted
 * so a parent survives a restart without orphaning every paired child device (a
 * new signing key would fail verification on every child).
 *
 * Stored state is untrusted input, so it is schema-parsed before use and carries
 * a version - an unreadable or outdated blob is treated as absent, which means a
 * fresh family rather than a half-restored one.
 *
 * This file defines the shape and the storage *port* only. Storage itself is a
 * platform side effect and lives in an adapter outside the core.
 */
import { z } from 'zod';
import { WhitelistEntrySchema } from './entry';

export const CURATOR_STATE_VERSION = 1;

export const CuratorStateSchema = z.object({
  version: z.literal(CURATOR_STATE_VERSION),
  familyId: z.string().min(1),
  ownerToken: z.string().min(1),
  signingKey: z.string().min(1),
  verifyKey: z.string().min(1),
  entries: z.array(WhitelistEntrySchema),
});

export type CuratorState = z.infer<typeof CuratorStateSchema>;

export interface CuratorStateStore {
  /** The persisted state, or null when absent, unreadable, or a stale version. */
  load(): Promise<CuratorState | null>;
  save(state: CuratorState): Promise<void>;
}

/** Parse a raw stored value, yielding null rather than throwing on bad input. */
export function parseCuratorState(value: unknown): CuratorState | null {
  const result = CuratorStateSchema.safeParse(value);
  return result.success ? result.data : null;
}
