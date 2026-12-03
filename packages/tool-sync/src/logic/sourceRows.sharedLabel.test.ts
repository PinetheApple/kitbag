import type { MediaSessionSnapshot } from '@kitbag/core-native';
import { describe, expect, it, vi } from 'vitest';

import { sourceRows } from './sourceRows.ts';

vi.mock('@kitbag/core-design', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@kitbag/core-design')>()),
  playStateLabel: (playing: boolean) => (playing ? 'on' : 'off'),
}));

function music(playing: boolean): MediaSessionSnapshot {
  return {
    sessionId: 'player',
    packageName: 'player',
    appLabel: 'player',
    title: null,
    artist: null,
    durationMs: null,
    playing,
    positionMs: 0,
    positionUpdatedAtMs: 0,
    speed: 0,
    spokenWord: false,
  };
}

describe('sourceRows state word', () => {
  it('comes from the shared play-state label', () => {
    const rows = sourceRows([music(true)], undefined);
    expect(rows.map((row) => row.detail)).toEqual(['on']);
  });
});
