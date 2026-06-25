/** In-memory FamilyStore for tests and ephemeral local runs. */
import { type SignedBundleMessage } from '@the-parent-app/sync-protocol/messages';
import { type Device, type Family, type FamilyStore } from './store';

export function createMemoryStore(): FamilyStore {
  const families = new Map<string, Family>();
  const devices = new Map<string, Device>();
  const bundles = new Map<string, SignedBundleMessage>();
  const deviceKey = (familyId: string, token: string) => `${familyId}:${token}`;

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
    async revokeDevice(familyId, token) {
      const key = deviceKey(familyId, token);
      const device = devices.get(key);
      if (device) devices.set(key, { ...device, revoked: true });
    },
    async putBundle(familyId, signed) {
      bundles.set(familyId, signed);
    },
    async getBundle(familyId) {
      return bundles.get(familyId) ?? null;
    },
  };
}
