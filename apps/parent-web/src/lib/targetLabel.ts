import { type AccessRequestTarget } from '@the-parent-app/sync-protocol/messages';

export const TARGET_LABEL: Readonly<Record<AccessRequestTarget, string>> = {
  video: 'Video',
  channel: 'Channel',
  playlist: 'Playlist',
};
