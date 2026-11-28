const UNITS: ReadonlyArray<[label: string, ms: number]> = [
  ['year', 365 * 24 * 60 * 60 * 1000],
  ['month', 30 * 24 * 60 * 60 * 1000],
  ['week', 7 * 24 * 60 * 60 * 1000],
  ['day', 24 * 60 * 60 * 1000],
  ['hour', 60 * 60 * 1000],
  ['minute', 60 * 1000],
];

export function timeAgo(thenMs: number, nowMs: number): string {
  const elapsed = Math.max(0, nowMs - thenMs);
  const unit = UNITS.find(([, ms]) => elapsed >= ms);
  if (!unit) return 'just now';
  const [label, ms] = unit;
  const count = Math.floor(elapsed / ms);
  return `${count} ${label}${count === 1 ? '' : 's'} ago`;
}
