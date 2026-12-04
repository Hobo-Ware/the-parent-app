const MAX_ADDRESS_LENGTH = 254;
const MAX_LOCAL_LENGTH = 64;
const LOCAL_PART = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const DOMAIN_LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/** The address trimmed and lower-cased, or null when it is not a plain ASCII address. */
export function normalizeEmail(raw: string): string | null {
  const address = raw.trim().toLowerCase();
  if (address.length > MAX_ADDRESS_LENGTH) return null;

  const parts = address.split('@');
  if (parts.length !== 2) return null;
  const [local = '', domain = ''] = parts;
  if (local.length > MAX_LOCAL_LENGTH || !LOCAL_PART.test(local)) return null;

  const labels = domain.split('.');
  if (labels.length < 2 || !labels.every((label) => DOMAIN_LABEL.test(label))) return null;
  if (!/[a-z]{2,}$/.test(labels.at(-1) ?? '')) return null;
  return address;
}
