/** In-memory FamilyStore for tests and ephemeral local runs. */
import { type FamilyContact } from '@the-parent-app/core/familyContact';
import { compareRequests } from '@the-parent-app/sync-protocol/compareRequests';
import { type ChannelWatchTime, type PairedDevice, type SignedBundleMessage } from '@the-parent-app/sync-protocol/messages';
import {
  type Device,
  type Family,
  type FamilyStore,
  type StoredAccessRequest,
  type StoredPasskey,
  type StoredPushSubscription,
} from './store';

export function createMemoryStore(): FamilyStore {
  const families = new Map<string, Family>();
  const devices = new Map<string, Device>();
  const details = new Map<string, PairedDevice>();
  const bundles = new Map<string, SignedBundleMessage>();
  const requests = new Map<string, StoredAccessRequest>();
  const passkeys = new Map<string, StoredPasskey>();
  const pushSubscriptions = new Map<string, StoredPushSubscription>();
  const contacts = new Map<string, FamilyContact>();
  const deviceKey = (familyId: string, token: string) => `${familyId}:${token}`;
  const requestKey = (familyId: string, id: string) => `${familyId}:${id}`;
  const pushKey = (familyId: string, endpoint: string) => `${familyId}:${endpoint}`;
  const watchTime = new Map<string, { familyId: string; day: string; channelId: string; channelTitle: string; seconds: number }>();

  const familyRequests = (familyId: string) =>
    [...requests.values()].filter((stored) => stored.familyId === familyId);

  return {
    async createFamily(family) {
      families.set(family.id, family);
    },
    async getFamily(id) {
      return families.get(id) ?? null;
    },
    async addDevice(device) {
      devices.set(deviceKey(device.familyId, device.token), device);
    },
    async findDevice(familyId, token) {
      return devices.get(deviceKey(familyId, token)) ?? null;
    },
    async markDeviceSeen({ familyId, token, deviceId, day }) {
      const key = deviceKey(familyId, token);
      const known = details.get(key);
      details.set(key, known ? { ...known, lastSeenDay: day } : { id: deviceId, name: null, pairedDay: day, lastSeenDay: day });
      const device = devices.get(key);
      if (device) devices.set(key, { ...device, lastSeenDay: day });
    },
    async nameDevice({ familyId, token, name }) {
      const key = deviceKey(familyId, token);
      const known = details.get(key);
      if (known) details.set(key, { ...known, name });
    },
    async listDevices(familyId) {
      return [...details.entries()]
        .filter(([key]) => key.startsWith(`${familyId}:`) && devices.get(key)?.revoked === false)
        .map(([, device]) => device)
        .sort((a, b) => a.pairedDay.localeCompare(b.pairedDay) || a.id.localeCompare(b.id));
    },
    async revokeDeviceById(familyId, deviceId) {
      const key = [...details.entries()].find(([k, d]) => k.startsWith(`${familyId}:`) && d.id === deviceId)?.[0];
      const device = key ? devices.get(key) : undefined;
      if (key && device) devices.set(key, { ...device, revoked: true });
    },
    async putBundle(familyId, signed) {
      bundles.set(familyId, signed);
    },
    async getBundle(familyId) {
      return bundles.get(familyId) ?? null;
    },

    async createRequest(stored) {
      const existing = await this.findRequestByRef(
        stored.familyId,
        stored.request.target,
        stored.request.refId,
      );
      if (existing) return { request: existing, created: false };
      requests.set(requestKey(stored.familyId, stored.request.id), stored);
      return { request: stored.request, created: true };
    },
    async findRequestByRef(familyId, target, refId) {
      const match = familyRequests(familyId).find(
        ({ request }) => request.target === target && request.refId === refId,
      );
      return match?.request ?? null;
    },
    async countPendingRequests(familyId) {
      return familyRequests(familyId).filter(({ request }) => request.status === 'pending')
        .length;
    },
    async listRequests(familyId) {
      return familyRequests(familyId)
        .map(({ request }) => request)
        .sort(compareRequests);
    },
    async listDeviceRequests(familyId, deviceToken) {
      return familyRequests(familyId)
        .filter((stored) => stored.deviceToken === deviceToken)
        .map(({ request }) => request)
        .sort((a, b) => b.createdAtMs - a.createdAtMs || (a.id < b.id ? -1 : 1));
    },
    async decideRequest({ familyId, id, status, decidedAtMs }) {
      const key = requestKey(familyId, id);
      const stored = requests.get(key);
      if (!stored) return null;
      const request = { ...stored.request, status, decidedAtMs };
      requests.set(key, { ...stored, request });
      return request;
    },
    async deleteRequest(familyId, id) {
      requests.delete(requestKey(familyId, id));
    },
    async pruneRequests(createdBeforeMs) {
      for (const [key, stored] of requests) {
        if (stored.request.createdAtMs < createdBeforeMs) requests.delete(key);
      }
    },
    async addPasskey(passkey) {
      if (passkeys.has(passkey.credentialId)) throw new Error('passkey already registered');
      passkeys.set(passkey.credentialId, passkey);
    },
    async findPasskey(credentialId) {
      return passkeys.get(credentialId) ?? null;
    },
    async listPasskeyIds(familyId) {
      return [...passkeys.values()]
        .filter((passkey) => passkey.familyId === familyId)
        .sort((a, b) => a.createdAtMs - b.createdAtMs)
        .map((passkey) => passkey.credentialId);
    },
    async updatePasskeyCounter(credentialId, counter) {
      const passkey = passkeys.get(credentialId);
      if (passkey) passkeys.set(credentialId, { ...passkey, counter });
    },
    async addPushSubscription(subscription) {
      pushSubscriptions.set(pushKey(subscription.familyId, subscription.endpoint), subscription);
    },
    async listPushSubscriptions(familyId) {
      return [...pushSubscriptions.values()]
        .filter((subscription) => subscription.familyId === familyId)
        .sort(
          (a, b) =>
            a.createdAtMs - b.createdAtMs || (a.endpoint < b.endpoint ? -1 : a.endpoint > b.endpoint ? 1 : 0),
        );
    },
    async deletePushSubscription(familyId, endpoint) {
      pushSubscriptions.delete(pushKey(familyId, endpoint));
    },
    async getFamilyContact(familyId) {
      return contacts.get(familyId) ?? null;
    },
    async putFamilyContact(familyId, contact) {
      contacts.set(familyId, contact);
    },
    async deleteFamilyContact(familyId) {
      contacts.delete(familyId);
    },
    async claimCodeAttempt({ familyId, maxAttempts }) {
      const contact = contacts.get(familyId);
      if (!contact?.pending || contact.pending.attempts >= maxAttempts) return null;
      const counted = { ...contact, pending: { ...contact.pending, attempts: contact.pending.attempts + 1 } };
      contacts.set(familyId, counted);
      return counted;
    },
    async pruneFamilyContacts(nowMs) {
      for (const [familyId, contact] of contacts) {
        const expired = contact.pending !== null && contact.pending.expiresAtMs <= nowMs;
        const kept = expired ? { ...contact, pending: null } : contact;
        if (kept.email === null && kept.pending === null) contacts.delete(familyId);
        else contacts.set(familyId, kept);
      }
    },
    async addWatchTime({ familyId, entries, keepFromDay }) {
      for (const entry of entries) {
        const key = `${familyId}:${entry.day}:${entry.channelId}`;
        const seconds = Math.min(86_400, (watchTime.get(key)?.seconds ?? 0) + entry.seconds);
        watchTime.set(key, { familyId, ...entry, seconds });
      }
      for (const [key, row] of watchTime) {
        if (row.familyId === familyId && row.day < keepFromDay) watchTime.delete(key);
      }
    },
    async listWatchTime(familyId, fromDay) {
      const totals = new Map<string, ChannelWatchTime & { latestDay: string }>();
      for (const row of watchTime.values()) {
        if (row.familyId !== familyId || row.day < fromDay) continue;
        const total = totals.get(row.channelId);
        const newer = !total || row.day > total.latestDay;
        totals.set(row.channelId, {
          channelId: row.channelId,
          channelTitle: newer ? row.channelTitle : total.channelTitle,
          latestDay: newer ? row.day : total.latestDay,
          seconds: (total?.seconds ?? 0) + row.seconds,
        });
      }
      return [...totals.values()]
        .map(({ channelId, channelTitle, seconds }) => ({ channelId, channelTitle, seconds }))
        .sort((a, b) => b.seconds - a.seconds || a.channelId.localeCompare(b.channelId));
    },
  };
}
