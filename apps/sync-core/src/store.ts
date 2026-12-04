/**
 * Storage boundary for the Sync Core. The app depends on this interface, never
 * a concrete database, so the same handlers run against an in-memory store
 * (tests), bun:sqlite (self-host), or a Cloudflare binding (managed cloud). See
 * .agents/rules/backend.md.
 */
import { type FamilyContact } from '@the-parent-app/core/familyContact';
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
}

export interface Device {
  readonly familyId: string;
  readonly token: string;
  readonly revoked: boolean;
  readonly lastSeenDay?: string | null;
}

export interface StoredPasskey {
  readonly credentialId: string;
  readonly familyId: string;
  /** COSE public key, base64url. */
  readonly publicKey: string;
  readonly counter: number;
  readonly transports: readonly string[];
  /** The parent link sealed with this passkey's PRF output; opaque to the server. */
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

  addPasskey(passkey: StoredPasskey): Promise<void>;
  findPasskey(credentialId: string): Promise<StoredPasskey | null>;
  listPasskeyIds(familyId: string): Promise<readonly string[]>;
  updatePasskeyCounter(credentialId: string, counter: number): Promise<void>;

  /** Replaces the family's subscription for the same endpoint. */
  addPushSubscription(subscription: StoredPushSubscription): Promise<void>;
  /** Oldest first. */
  listPushSubscriptions(familyId: string): Promise<readonly StoredPushSubscription[]>;
  deletePushSubscription(familyId: string, endpoint: string): Promise<void>;

  /** Null when the family never started an email. */
  getFamilyContact(familyId: string): Promise<FamilyContact | null>;
  putFamilyContact(familyId: string, contact: FamilyContact): Promise<void>;
  /** Removes the family's email, consents and any pending code. */
  deleteFamilyContact(familyId: string): Promise<void>;
  /**
   * Counts one verification attempt in a single write and returns the contact with it
   * counted, or null when there is no pending code or the attempts are used up.
   */
  claimCodeAttempt(input: { familyId: string; maxAttempts: number }): Promise<FamilyContact | null>;
  /** Drops expired pending codes and rows left with nothing to keep. */
  pruneFamilyContacts(nowMs: number): Promise<void>;

  /** Adds seconds to each (day, channel), capped at a full day, and deletes the family's days before keepFromDay. */
  addWatchTime(input: {
    familyId: string;
    entries: readonly WatchTimeEntry[];
    keepFromDay: string;
  }): Promise<void>;
  /** Summed per channel from fromDay on, most watched first. */
  listWatchTime(familyId: string, fromDay: string): Promise<readonly ChannelWatchTime[]>;
}
