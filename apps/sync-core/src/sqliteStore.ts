/**
 * Self-host FamilyStore backed by Bun's built-in SQLite. Same interface as the
 * in-memory and (future) Cloudflare adapters, so handlers are unchanged. The
 * managed-cloud target swaps this for D1 + a per-family Durable Object.
 */
import { Database } from 'bun:sqlite';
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

type Param = string | number | null;

export function createSqliteStore(path: string): FamilyStore {
  const db = new Database(path);
  db.exec('PRAGMA journal_mode = WAL;');
  db.run('CREATE TABLE IF NOT EXISTS families (id TEXT PRIMARY KEY, owner_token TEXT NOT NULL)');
  db.run(
    'CREATE TABLE IF NOT EXISTS devices (family_id TEXT, token TEXT, revoked INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (family_id, token))',
  );
  db.run('CREATE TABLE IF NOT EXISTS bundles (family_id TEXT PRIMARY KEY, signed TEXT NOT NULL)');
  db.run(
    "CREATE TABLE IF NOT EXISTS access_requests (id TEXT PRIMARY KEY, family_id TEXT NOT NULL, device_token TEXT NOT NULL, target TEXT NOT NULL, ref_id TEXT NOT NULL, title TEXT NOT NULL, channel_title TEXT, thumbnail_url TEXT, status TEXT NOT NULL DEFAULT 'pending', created_at_ms INTEGER NOT NULL, decided_at_ms INTEGER, UNIQUE (family_id, target, ref_id))",
  );
  db.run(
    'CREATE INDEX IF NOT EXISTS access_requests_device ON access_requests (family_id, device_token)',
  );
  db.run('CREATE INDEX IF NOT EXISTS access_requests_created ON access_requests (created_at_ms)');
  db.run(
    'CREATE TABLE IF NOT EXISTS passkeys (credential_id TEXT PRIMARY KEY, family_id TEXT NOT NULL, public_key TEXT NOT NULL, counter INTEGER NOT NULL, transports TEXT NOT NULL, vault TEXT NOT NULL, created_at_ms INTEGER NOT NULL)',
  );
  db.run('CREATE INDEX IF NOT EXISTS passkeys_family ON passkeys (family_id)');
  db.run(PUSH_SQL.create);
  db.run(WATCH_TIME_SQL.create);
  db.run(DEVICE_SQL.createDetails);
  db.run(FAMILY_CONTACT_SQL.create);

  const requestRow = (sql: string, ...params: Param[]) =>
    toAccessRequest(db.query<AccessRequestRow, Param[]>(sql).get(...params));
  const requestRows = (sql: string, ...params: Param[]) =>
    toAccessRequests(db.query<AccessRequestRow, Param[]>(sql).all(...params));

  return {
    async createFamily(family: Family) {
      db.run(FAMILY_SQL.insert, [family.id, family.ownerToken]);
    },
    async getFamily(id: string) {
      return toFamily(db.query<FamilyRow, [string]>(FAMILY_SQL.get).get(id));
    },
    async addDevice(device: Device) {
      db.run(DEVICE_SQL.insert, [device.familyId, device.token, device.revoked ? 1 : 0]);
    },
    async findDevice(familyId: string, token: string) {
      return toDevice(db.query<DeviceRow, [string, string]>(DEVICE_SQL.find).get(familyId, token));
    },
    async markDeviceSeen({ familyId, token, deviceId, day }) {
      db.run(DEVICE_SQL.seen, [familyId, token, deviceId, day, day]);
    },
    async nameDevice({ familyId, token, name }) {
      db.run(DEVICE_SQL.name, [name, familyId, token]);
    },
    async listDevices(familyId) {
      return toPairedDevices(db.query<PairedDeviceRow, [string]>(DEVICE_SQL.list).all(familyId));
    },
    async revokeDeviceById(familyId, deviceId) {
      db.run(DEVICE_SQL.revokeById, [familyId, familyId, deviceId]);
    },
    async putBundle(familyId: string, signed: SignedBundleMessage) {
      db.run(BUNDLE_SQL.upsert, [familyId, JSON.stringify(signed)]);
    },
    async getBundle(familyId: string) {
      return toSignedBundle(db.query<BundleRow, [string]>(BUNDLE_SQL.get).get(familyId));
    },

    async createRequest(stored) {
      db.run(ACCESS_REQUEST_SQL.insert, [...insertParams(stored)]);
      const request = requestRow(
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
      const row = db
        .query<{ n: number }, [string]>(ACCESS_REQUEST_SQL.countPending)
        .get(familyId);
      return row?.n ?? 0;
    },
    async listRequests(familyId) {
      return requestRows(ACCESS_REQUEST_SQL.listFamily, familyId);
    },
    async listDeviceRequests(familyId, deviceToken) {
      return requestRows(ACCESS_REQUEST_SQL.listDevice, familyId, deviceToken);
    },
    async decideRequest({ familyId, id, status, decidedAtMs }) {
      db.run(ACCESS_REQUEST_SQL.decide, [status, decidedAtMs, familyId, id]);
      return requestRow(ACCESS_REQUEST_SQL.findById, familyId, id);
    },
    async deleteRequest(familyId, id) {
      db.run(ACCESS_REQUEST_SQL.delete, [familyId, id]);
    },
    async pruneRequests(createdBeforeMs) {
      db.run(ACCESS_REQUEST_SQL.prune, [createdBeforeMs]);
    },
    async addPasskey(passkey) {
      db.run(PASSKEY_SQL.insert, [...passkeyParams(passkey)]);
    },
    async findPasskey(credentialId) {
      return toPasskey(db.query<PasskeyRow, [string]>(PASSKEY_SQL.find).get(credentialId));
    },
    async listPasskeyIds(familyId) {
      return db
        .query<{ credential_id: string }, [string]>(PASSKEY_SQL.listIds)
        .all(familyId)
        .map((row) => row.credential_id);
    },
    async updatePasskeyCounter(credentialId, counter) {
      db.run(PASSKEY_SQL.updateCounter, [counter, credentialId]);
    },
    async addPushSubscription(subscription) {
      db.run(PUSH_SQL.upsert, [...pushParams(subscription)]);
    },
    async listPushSubscriptions(familyId) {
      return toPushSubscriptions(db.query<PushSubscriptionRow, [string]>(PUSH_SQL.list).all(familyId));
    },
    async deletePushSubscription(familyId, endpoint) {
      db.run(PUSH_SQL.delete, [familyId, endpoint]);
    },
    async getFamilyContact(familyId) {
      return toFamilyContact(db.query<FamilyContactRow, [string]>(FAMILY_CONTACT_SQL.get).get(familyId));
    },
    async putFamilyContact(familyId, contact) {
      db.run(FAMILY_CONTACT_SQL.upsert, [...contactParams(familyId, contact)]);
    },
    async deleteFamilyContact(familyId) {
      db.run(FAMILY_CONTACT_SQL.delete, [familyId]);
    },
    async claimCodeAttempt({ familyId, maxAttempts }) {
      return toFamilyContact(
        db.query<FamilyContactRow, [string, number]>(FAMILY_CONTACT_SQL.claimAttempt).get(familyId, maxAttempts),
      );
    },
    async pruneFamilyContacts(nowMs) {
      db.run(FAMILY_CONTACT_SQL.clearExpiredCodes, [nowMs]);
      db.run(FAMILY_CONTACT_SQL.deleteEmpty);
    },
    async addWatchTime({ familyId, entries, keepFromDay }) {
      db.transaction(() => {
        for (const e of entries) db.run(WATCH_TIME_SQL.add, [familyId, e.day, e.channelId, e.channelTitle, e.seconds]);
        db.run(WATCH_TIME_SQL.prune, [familyId, keepFromDay]);
      })();
    },
    async listWatchTime(familyId, fromDay) {
      return toChannelWatchTime(
        db.query<ChannelWatchTimeRow, [string, string]>(WATCH_TIME_SQL.list).all(familyId, fromDay),
      );
    },
  };
}
