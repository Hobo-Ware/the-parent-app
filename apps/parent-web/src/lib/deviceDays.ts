const DAY_MS = 86_400_000;

const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);

export const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function activeLabel(lastSeenDay: string, today: string): string {
  const ago = dayNumber(today) - dayNumber(lastSeenDay);
  if (ago <= 0) return 'Active today';
  if (ago === 1) return 'Active yesterday';
  return `Active ${ago} days ago`;
}

export function pairedLabel(pairedDay: string, today: string): string {
  const sameYear = pairedDay.slice(0, 4) === today.slice(0, 4);
  const date = new Date(`${pairedDay}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  return `Paired ${date}`;
}
