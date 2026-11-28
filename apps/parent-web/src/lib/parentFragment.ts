const PREFIX = '#parent=';

export function parentLinkUrl(origin: string, code: string): string {
  return `${origin}/${PREFIX}${code}`;
}

/** Accepts a `#parent=` fragment, a whole pasted link, or a bare recovery code. */
export function readParentCode(input: string): string | null {
  const trimmed = input.trim();
  const at = trimmed.indexOf(PREFIX);
  const code = at >= 0 ? trimmed.slice(at + PREFIX.length) : trimmed;
  return /^[A-Za-z0-9_-]+$/.test(code) ? code : null;
}
