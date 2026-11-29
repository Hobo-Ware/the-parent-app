import { describe, expect, it } from 'bun:test';
import { transitionName } from './viewTransition';

describe('util: transitionName', () => {
  it('should turn any id into a valid CSS name', () => {
    expect(transitionName('entry', 'yt:video:a.b/c')).toBe('entry-yt-video-a-b-c');
    expect(transitionName('req', '0f8e-11')).toBe('req-0f8e-11');
  });
});
