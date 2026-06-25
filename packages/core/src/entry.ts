/**
 * A whitelist entry is content-type-agnostic: a YouTube target, a website
 * pattern, an installed app, an approved contact, or a DNS domain. One
 * discriminated union, one schema - adding a new kind extends the union, never
 * special-cases a consumer. See .agents/rules/domain-core.md.
 */
import { z } from 'zod';

const Meta = z.object({
  title: z.string().min(1),
  addedAtMs: z.number().int().nonnegative(),
  addedBy: z.string().min(1),
});

export const YouTubeEntrySchema = Meta.extend({
  kind: z.literal('youtube'),
  target: z.enum(['channel', 'playlist', 'video']),
  refId: z.string().min(1),
});

export const WebsiteEntrySchema = Meta.extend({
  kind: z.literal('website'),
  urlPattern: z.string().min(1),
});

export const AppEntrySchema = Meta.extend({
  kind: z.literal('app'),
  packageId: z.string().min(1),
});

export const ContactEntrySchema = Meta.extend({
  kind: z.literal('contact'),
  contactId: z.string().min(1),
});

export const DomainEntrySchema = Meta.extend({
  kind: z.literal('domain'),
  domain: z.string().min(1),
});

export const WhitelistEntrySchema = z.discriminatedUnion('kind', [
  YouTubeEntrySchema,
  WebsiteEntrySchema,
  AppEntrySchema,
  ContactEntrySchema,
  DomainEntrySchema,
]);

export type WhitelistEntry = z.infer<typeof WhitelistEntrySchema>;
export type WhitelistEntryKind = WhitelistEntry['kind'];
export type WhitelistEntryId = string;

/**
 * Canonical, stable identity for an entry. Deterministic from its content so
 * the same approval always maps to the same id - the basis of default-deny
 * lookups and of deterministic CRDT merges.
 */
export function entryId(entry: WhitelistEntry): string {
  switch (entry.kind) {
    case 'youtube':
      return `yt:${entry.target}:${entry.refId}`;
    case 'website':
      return `web:${entry.urlPattern}`;
    case 'app':
      return `app:${entry.packageId}`;
    case 'contact':
      return `contact:${entry.contactId}`;
    case 'domain':
      return `domain:${entry.domain}`;
  }
}

export function parseEntry(input: unknown): WhitelistEntry {
  return WhitelistEntrySchema.parse(input);
}

export function safeParseEntry(input: unknown): WhitelistEntry | null {
  const result = WhitelistEntrySchema.safeParse(input);
  return result.success ? result.data : null;
}
