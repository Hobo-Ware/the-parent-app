/**
 * Storage boundary for the Sync Core. The app depends on this interface, never
 * a concrete database, so the same handlers run against an in-memory store
 * (tests), bun:sqlite (self-host), or a Cloudflare binding (managed cloud). See
 * .agents/rules/backend.md.
 */
import {
  type AccessRequest,
  type AccessRequestStatus,
  type AccessRequestTarget,
  type ChannelWatchTime,
  type PairedDevice,
  type SignedBundleMessage,
  type WatchTimeEntry,
} from '@the-parent-app/sync-protocol/messages';

export interface Family {
  readonly id: string;
  readonly ownerToken: string;
  /** The hobopass user that owns the family; null until a signed-in parent claims it. */
  readonly ownerUserId?: string | null;
}

export interface Device {
  readonly familyId: string;
  readonly token: string;
  readonly revoked: boolean;
  readonly lastSeenDay?: string | null;
}

export interface StoredVault {
  readonly familyId: string;
  /** The hobopass passkey whose PRF output sealed it, base64url. */
  readonly credentialId: string;
  /** The parent link sealed with that passkey's PRF output; opaque to the server. */
  readonly vault: string;
  readonly createdAtMs: number;
}

export interface StoredPushSubscription {
  readonly familyId: string;
  readonly endpoint: string;
  /** The browser's P-256 public key, base64url. */
  readonly p256dh: string;
  /** The browser's 16-byte auth secret, base64url. */
  readonly auth: string;
  readonly createdAtMs: number;
}

/** The device that asked is stored for `my-requests` scoping, never sent back. */
export interface StoredAccessRequest {
  readonly familyId: string;
  readonly deviceToken: string;
  readonly request: AccessRequest;
}

export interface FamilyStore {
  createFamily(family: Family): Promise<void>;
  getFamily(id: string): Promise<Family | null>;
  /** Sets the owner only while the family has none. */
  claimFamily(familyId: string, userId: string): Promise<void>;
  /** Removes every family the user owns and all data stored for them. */
  deleteFamiliesOwnedBy(userId: string): Promise<void>;
  addDevice(device: Device): Promise<void>;
  findDevice(familyId: string, token: string): Promise<Device | null>;
  /** Records the day a device last synced; `deviceId` is used only the first time. */
  markDeviceSeen(input: { familyId: string; token: string; deviceId: string; day: string }): Promise<void>;
  nameDevice(input: { familyId: string; token: string; name: string }): Promise<void>;
  listDevices(familyId: string): Promise<readonly PairedDevice[]>;
  revokeDeviceById(familyId: string, deviceId: string): Promise<void>;
  putBundle(familyId: string, signed: SignedBundleMessage): Promise<void>;
  getBundle(familyId: string): Promise<SignedBundleMessage | null>;

  /** Keeps the existing request when the family already has one for (target, refId). */
  createRequest(
    stored: StoredAccessRequest,
  ): Promise<{ readonly request: AccessRequest; readonly created: boolean }>;
  findRequestByRef(
    familyId: string,
    target: AccessRequestTarget,
    refId: string,
  ): Promise<AccessRequest | null>;
  countPendingRequests(familyId: string): Promise<number>;
  /** Pending first, then newest first. */
  listRequests(familyId: string): Promise<readonly AccessRequest[]>;
  /** Newest first. */
  listDeviceRequests(familyId: string, deviceToken: string): Promise<readonly AccessRequest[]>;
  decideRequest(input: {
    familyId: string;
    id: string;
    status: AccessRequestStatus;
    decidedAtMs: number;
  }): Promise<AccessRequest | null>;
  deleteRequest(familyId: string, id: string): Promise<void>;
  pruneRequests(createdBeforeMs: number): Promise<void>;

  /** Replaces the vault the family already has for the same credential. */
  putVault(vault: StoredVault): Promise<void>;
  /** Oldest first, across every family the user owns. */
  listVaultsForUser(userId: string): Promise<readonly StoredVault[]>;

  /** Replaces the family's subscription for the same endpoint. */
  addPushSubscription(subscription: StoredPushSubscription): Promise<void>;
  /** Oldest first. */
  listPushSubscriptions(familyId: string): Promise<readonly StoredPushSubscription[]>;
  deletePushSubscription(familyId: string, endpoint: string): Promise<void>;

  /** Adds seconds to each (day, channel), capped at a full day, and deletes the family's days before keepFromDay. */
  addWatchTime(input: {
    familyId: string;
    entries: readonly WatchTimeEntry[];
    keepFromDay: string;
  }): Promise<void>;
  /** Summed per channel from fromDay on, most watched first. */
  listWatchTime(familyId: string, fromDay: string): Promise<readonly ChannelWatchTime[]>;
}
