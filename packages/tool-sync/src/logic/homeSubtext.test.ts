import { describe, expect, it } from 'vitest';

import { homeSubtext, UNLOCKED_SUBTEXT } from './homeSubtext.ts';

describe('homeSubtext', () => {
  it('says what Play along does on Home while nothing is locked', () => {
    expect(homeSubtext(undefined)).toBe(UNLOCKED_SUBTEXT);
  });

  it('names the lock while one holds', () => {
    expect(homeSubtext('Locked · Spotify')).toBe('Locked · Spotify');
  });
});
