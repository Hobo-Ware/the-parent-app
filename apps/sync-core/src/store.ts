/**
 * Storage boundary for the Sync Core. The app depends on this interface, never
 * a concrete database, so the same handlers run against an in-memory store
 * (tests), bun:sqlite (self-host), or a Cloudflare binding (managed cloud). See
 * .agents/rules/backend.md.
 */
import { type SignedBundleMessage } from '@the-parent-app/sync-protocol/messages';

export interface Family {
  readonly id: string;
  readonly ownerToken: string;
}

export interface Device {
  readonly familyId: string;
  readonly token: string;
  readonly revoked: boolean;
}

export interface FamilyStore {
  createFamily(family: Family): Promise<void>;
  getFamily(id: string): Promise<Family | null>;
  addDevice(device: Device): Promise<void>;
  findDevice(familyId: string, token: string): Promise<Device | null>;
  revokeDevice(familyId: string, token: string): Promise<void>;
  putBundle(familyId: string, signed: SignedBundleMessage): Promise<void>;
  getBundle(familyId: string): Promise<SignedBundleMessage | null>;
}
