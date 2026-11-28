/** Grants full control of a family's whitelist, so it travels only in a URL fragment or a kept recovery code. */
import { z } from 'zod';

export const PARENT_LINK_VERSION = 1;

export const ParentLinkSchema = z.object({
  version: z.literal(PARENT_LINK_VERSION),
  familyId: z.string().min(1),
  ownerToken: z.string().min(1),
  signingKey: z.string().min(1),
  verifyKey: z.string().min(1),
});

export type ParentLink = z.infer<typeof ParentLinkSchema>;

const toBase64Url = (text: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

const fromBase64Url = (encoded: string) =>
  new TextDecoder('utf-8', { fatal: true }).decode(
    Uint8Array.from(atob(encoded.replaceAll('-', '+').replaceAll('_', '/')), (ch) =>
      ch.charCodeAt(0),
    ),
  );

export function encodeParentLink(link: ParentLink): string {
  return toBase64Url(JSON.stringify(ParentLinkSchema.parse(link)));
}

export function parseParentLink(encoded: string): ParentLink | null {
  const trimmed = encoded.trim();
  if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) return null;
  try {
    const result = ParentLinkSchema.safeParse(JSON.parse(fromBase64Url(trimmed)));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
