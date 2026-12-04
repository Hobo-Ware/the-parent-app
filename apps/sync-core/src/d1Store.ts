/**
 * Managed-cloud FamilyStore backed by Cloudflare D1. Same interface and the same
 * SQL shape as the self-host bun:sqlite adapter, so handlers are identical across
 * both targets (see .agents/rules/backend.md).
 *
 * D1 rather than KV because a parent pairs a device and the child pulls seconds
 * later; KV's eventual consistency would make that race visible as an unpaired
 * device. Only the fragment of the D1 surface actually used is typed here, which
 * keeps @cloudflare/workers-types out of a bun-typed workspace and lets the SQL
 * be tested against a real SQLite in-process.
 */
import { type SignedBundleMessage } from '@the-parent-app/sync-protocol/messages';
import {
  ACCESS_REQUEST_SQL,
  insertParams,
  toAccessRequest,
  toAccessRequests,
  type AccessRequestRow,
} from './accessRequestSql';
import { BUNDLE_SQL, toSignedBundle, type BundleRow } from './bundleSql';
import {
  FAMILY_CONTACT_SQL,
  contactParams,
  toFamilyContact,
  type FamilyContactRow,
} from './familyContactSql';
import { FAMILY_SQL, toFamily, type FamilyRow } from './familySql';
import { PASSKEY_SQL, passkeyParams, toPasskey, type PasskeyRow } from './passkeySql';
import { PUSH_SQL, pushParams, toPushSubscriptions, type PushSubscriptionRow } from './pushSql';
import { DEVICE_SQL, toDevice, toPairedDevices, type DeviceRow, type PairedDeviceRow } from './deviceSql';
import { WATCH_TIME_SQL, toChannelWatchTime, type ChannelWatchTimeRow } from './watchTimeSql';
import { type Device, type Family, type FamilyStore } from './store';

export type D1Value = string | number | null;

export interface D1PreparedStatement {
  bind(...values: readonly D1Value[]): D1PreparedStatement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export function createD1Store(db: D1Database): FamilyStore {
  const requestRow = async (sql: string, ...params: D1Value[]) =>
    toAccessRequest(await db.prepare(sql).bind(...params).first<AccessRequestRow>());
  const requestRows = async (sql: string, ...params: D1Value[]) =>
    toAccessRequests((await db.prepare(sql).bind(...params).all<AccessRequestRow>()).results);

  return {
    async createFamily(family: Family) {
      await db.prepare(FAMILY_SQL.insert).bind(family.id, family.ownerToken).run();
    },

    async getFamily(id: string) {
      return toFamily(await db.prepare(FAMILY_SQL.get).bind(id).first<FamilyRow>());
    },

    async addDevice(device: Device) {
      await db
        .prepare(DEVICE_SQL.insert)
        .bind(device.familyId, device.token, device.revoked ? 1 : 0)
        .run();
    },

    async findDevice(familyId: string, token: string) {
      return toDevice(await db.prepare(DEVICE_SQL.find).bind(familyId, token).first<DeviceRow>());
    },

    async markDeviceSeen({ familyId, token, deviceId, day }) {
      await db.prepare(DEVICE_SQL.seen).bind(familyId, token, deviceId, day, day).run();
    },

    async nameDevice({ familyId, token, name }) {
      await db.prepare(DEVICE_SQL.name).bind(name, familyId, token).run();
    },

    async listDevices(familyId) {
      const { results } = await db.prepare(DEVICE_SQL.list).bind(familyId).all<PairedDeviceRow>();
      return toPairedDevices(results);
    },

    async revokeDeviceById(familyId, deviceId) {
      await db.prepare(DEVICE_SQL.revokeById).bind(familyId, familyId, deviceId).run();
    },


    async putBundle(familyId: string, signed: SignedBundleMessage) {
      await db.prepare(BUNDLE_SQL.upsert).bind(familyId, JSON.stringify(signed)).run();
    },

    async getBundle(familyId: string) {
      return toSignedBundle(await db.prepare(BUNDLE_SQL.get).bind(familyId).first<BundleRow>());
    },

    async createRequest(stored) {
      await db
        .prepare(ACCESS_REQUEST_SQL.insert)
        .bind(...insertParams(stored))
        .run();
      const request = await requestRow(
        ACCESS_REQUEST_SQL.findByRef,
        stored.familyId,
        stored.request.target,
        stored.request.refId,
      );
      if (!request) throw new Error('access request vanished after insert');
      return { request, created: request.id === stored.request.id };
    },

    async findRequestByRef(familyId, target, refId) {
      return requestRow(ACCESS_REQUEST_SQL.findByRef, familyId, target, refId);
    },

    async countPendingRequests(familyId) {
      const row = await db
        .prepare(ACCESS_REQUEST_SQL.countPending)
        .bind(familyId)
        .first<{ n: number }>();
      return row?.n ?? 0;
    },

    async listRequests(familyId) {
      return requestRows(ACCESS_REQUEST_SQL.listFamily, familyId);
    },

    async listDeviceRequests(familyId, deviceToken) {
      return requestRows(ACCESS_REQUEST_SQL.listDevice, familyId, deviceToken);
    },

    async decideRequest({ familyId, id, status, decidedAtMs }) {
      await db
        .prepare(ACCESS_REQUEST_SQL.decide)
        .bind(status, decidedAtMs, familyId, id)
        .run();
      return requestRow(ACCESS_REQUEST_SQL.findById, familyId, id);
    },

    async deleteRequest(familyId, id) {
      await db.prepare(ACCESS_REQUEST_SQL.delete).bind(familyId, id).run();
    },

    async pruneRequests(createdBeforeMs) {
      await db.prepare(ACCESS_REQUEST_SQL.prune).bind(createdBeforeMs).run();
    },

    async addPasskey(passkey) {
      await db.prepare(PASSKEY_SQL.insert).bind(...passkeyParams(passkey)).run();
    },

    async findPasskey(credentialId) {
      return toPasskey(await db.prepare(PASSKEY_SQL.find).bind(credentialId).first<PasskeyRow>());
    },

    async listPasskeyIds(familyId) {
      const { results } = await db
        .prepare(PASSKEY_SQL.listIds)
        .bind(familyId)
        .all<{ credential_id: string }>();
      return results.map((row) => row.credential_id);
    },

    async updatePasskeyCounter(credentialId, counter) {
      await db.prepare(PASSKEY_SQL.updateCounter).bind(counter, credentialId).run();
    },

    async addPushSubscription(subscription) {
      await db.prepare(PUSH_SQL.upsert).bind(...pushParams(subscription)).run();
    },

    async listPushSubscriptions(familyId) {
      const { results } = await db
        .prepare(PUSH_SQL.list)
        .bind(familyId)
        .all<PushSubscriptionRow>();
      return toPushSubscriptions(results);
    },

    async deletePushSubscription(familyId, endpoint) {
      await db.prepare(PUSH_SQL.delete).bind(familyId, endpoint).run();
    },

    async getFamilyContact(familyId) {
      return toFamilyContact(
        await db.prepare(FAMILY_CONTACT_SQL.get).bind(familyId).first<FamilyContactRow>(),
      );
    },

    async putFamilyContact(familyId, contact) {
      await db.prepare(FAMILY_CONTACT_SQL.upsert).bind(...contactParams(familyId, contact)).run();
    },

    async deleteFamilyContact(familyId) {
      await db.prepare(FAMILY_CONTACT_SQL.delete).bind(familyId).run();
    },

    async claimCodeAttempt({ familyId, maxAttempts }) {
      return toFamilyContact(
        await db
          .prepare(FAMILY_CONTACT_SQL.claimAttempt)
          .bind(familyId, maxAttempts)
          .first<FamilyContactRow>(),
      );
    },

    async pruneFamilyContacts(nowMs) {
      await db.prepare(FAMILY_CONTACT_SQL.clearExpiredCodes).bind(nowMs).run();
      await db.prepare(FAMILY_CONTACT_SQL.deleteEmpty).run();
    },

    async addWatchTime({ familyId, entries, keepFromDay }) {
      for (const e of entries) {
        await db.prepare(WATCH_TIME_SQL.add).bind(familyId, e.day, e.channelId, e.channelTitle, e.seconds).run();
      }
      await db.prepare(WATCH_TIME_SQL.prune).bind(familyId, keepFromDay).run();
    },
    async listWatchTime(familyId, fromDay) {
      const { results } = await db
        .prepare(WATCH_TIME_SQL.list)
        .bind(familyId, fromDay)
        .all<ChannelWatchTimeRow>();
      return toChannelWatchTime(results);
    },
  };
}
