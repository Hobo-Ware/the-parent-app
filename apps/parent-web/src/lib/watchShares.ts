import { type ChannelWatchTime } from '@the-parent-app/sync-protocol/messages';

export interface WatchShare {
  readonly channelId: string | null;
  readonly title: string;
  readonly seconds: number;
  readonly percent: number;
}

export interface WatchShares {
  readonly totalSeconds: number;
  readonly rows: readonly WatchShare[];
}

/** The top channels by time, with the rest folded into one "Other channels" row so it fits `slots`. */
export function watchShares(channels: readonly ChannelWatchTime[], slots: number): WatchShares {
  const totalSeconds = channels.reduce((sum, c) => sum + c.seconds, 0);
  if (totalSeconds === 0) return { totalSeconds, rows: [] };
  const percent = (seconds: number) => Math.round((seconds / totalSeconds) * 100);
  const sorted = [...channels].filter((c) => c.seconds > 0).sort((a, b) => b.seconds - a.seconds);
  const shown = sorted.length > slots ? sorted.slice(0, slots - 1) : sorted;
  const rest = sorted.slice(shown.length);
  const rows: WatchShare[] = shown.map((c) => ({
    channelId: c.channelId,
    title: c.channelTitle,
    seconds: c.seconds,
    percent: percent(c.seconds),
  }));
  if (rest.length === 0) return { totalSeconds, rows };
  const otherSeconds = rest.reduce((sum, c) => sum + c.seconds, 0);
  return {
    totalSeconds,
    rows: [...rows, { channelId: null, title: `${rest.length} other channels`, seconds: otherSeconds, percent: percent(otherSeconds) }],
  };
}

export function watchDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return 'under 1m';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}
