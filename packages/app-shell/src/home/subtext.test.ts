import type { ToolCatalogueTool } from '@kitbag/core-native';
import { DOWNLOAD_OFFER, type DownloadOffer } from '@kitbag/core-state';
import { describe, expect, it } from 'vitest';

import {
  downloadsOffTitle,
  moreToolsHint,
  metronomeResumeSubtitle,
  metronomeTileSubtext,
  moreToolsSubtext,
  songsTileSubtext,
  practiceTileSubtext,
  stemsTileSubtext,
  type MetronomeSummary,
} from './subtext.ts';

const base: MetronomeSummary = {
  bpm: 124,
  beatsPerBar: 7,
  denominator: 8,
  running: false,
  ramp: { enabled: false, startBpm: 80, targetBpm: 120 },
};

describe('metronome subtext', () => {
  it('shows the stored tempo while stopped', () => {
    expect(metronomeTileSubtext(base)).toBe('124 BPM ready');
    expect(metronomeResumeSubtitle(base)).toBe('124 BPM · 7/8');
  });

  it('says when the click is sounding', () => {
    const running = { ...base, running: true };
    expect(metronomeTileSubtext(running)).toBe('124 BPM playing');
    expect(metronomeResumeSubtitle(running)).toBe('124 BPM · 7/8 · playing');
  });

  it('shows the ramp range instead of a tempo the engine is not playing', () => {
    const ramp = {
      ...base,
      running: true,
      ramp: { ...base.ramp, enabled: true },
    };
    expect(metronomeTileSubtext(ramp)).toBe('Ramp 80→120 BPM playing');
    expect(metronomeResumeSubtitle(ramp)).not.toContain('124');
  });
});

describe('library subtext', () => {
  it('counts songs, finished analyses and stem songs', () => {
    const summary = { songCount: 12, analyzedCount: 9, stemSongCount: 3 };
    expect(songsTileSubtext(summary)).toBe('12 songs · 9 analyzed');
    expect(stemsTileSubtext(summary)).toBe('3 stem songs');
  });

  it('reads naturally for one and for none', () => {
    const one = { songCount: 1, analyzedCount: 0, stemSongCount: 1 };
    expect(songsTileSubtext(one)).toBe('1 song · 0 analyzed');
    expect(stemsTileSubtext(one)).toBe('1 stem song');
    expect(
      stemsTileSubtext({ songCount: 0, analyzedCount: 0, stemSongCount: 0 }),
    ).toBe('0 stem songs');
  });
});
describe('practice history subtext', () => {
  const now = new Date(2026, 10, 2, 20, 41);
  const session = (startedAt: Date, durationSeconds: number) => ({
    uuid: startedAt.toISOString(),
    startedAt,
    durationSeconds,
    avgBpm: 100,
    setlistId: null,
    setlistName: null,
    songUuids: [],
  });

  it('shows the last day practised and its total', () => {
    expect(
      practiceTileSubtext(
        [
          session(new Date(2026, 10, 2, 19, 40), 2538),
          session(new Date(2026, 10, 2, 8, 5), 750),
          session(new Date(2026, 9, 31, 21, 10), 3940),
        ],
        now,
      ),
    ).toBe('Today · 54:48');
    expect(
      practiceTileSubtext([session(new Date(2026, 9, 29, 18, 30), 1502)], now),
    ).toBe('4 days ago · 25:02');
  });

  it('says so when nothing is saved', () => {
    expect(practiceTileSubtext([], now)).toBe('No sessions yet');
  });
});

function offered(
  kind: DownloadOffer['kind'],
  ...names: readonly string[]
): DownloadOffer {
  const tools = names.map((name): ToolCatalogueTool => ({
    toolId: name.toLowerCase(),
    name,
    icon: null,
    summary: null,
    version: '1.0.0',
    sizeBytes: 1000,
    capabilities: [],
    installedVersion: null,
    installedManifestSha256: null,
    installedBytes: 0,
    installedProblem: null,
    highWaterVersion: null,
  }));
  return { kind, tools };
}

const FOUR = ['Recorder', 'Trainer', 'Clicks', 'Count'];

describe('more tools subtext', () => {
  it('counts the hidden tools when nothing is to download', () => {
    expect(moreToolsSubtext(1, null)).toBe('1 tool');
    expect(moreToolsSubtext(2, null)).toBe('2 tools');
  });

  it('adds what can still be downloaded', () => {
    expect(moreToolsSubtext(1, offered(DOWNLOAD_OFFER.list, ...FOUR))).toBe(
      '1 tool · 4 to download',
    );
  });

  it('names the first tools to download when none is hidden', () => {
    expect(
      moreToolsSubtext(
        0,
        offered(DOWNLOAD_OFFER.list, 'Tuner', 'Songs', 'Stem songs'),
      ),
    ).toBe('3 tools to download · Tuner, Songs and more');
    expect(
      moreToolsSubtext(0, offered(DOWNLOAD_OFFER.list, 'Tuner', 'Songs')),
    ).toBe('2 tools to download · Tuner and Songs');
    expect(moreToolsSubtext(0, offered(DOWNLOAD_OFFER.list, 'Tuner'))).toBe(
      '1 tool to download · Tuner',
    );
  });

  it('shows no download count while downloads are off', () => {
    expect(moreToolsSubtext(1, offered(DOWNLOAD_OFFER.off, ...FOUR))).toBe(
      '1 tool',
    );
  });

  it('has no row when the sheet would have nothing to list', () => {
    expect(moreToolsSubtext(0, null)).toBeNull();
    expect(
      moreToolsSubtext(0, offered(DOWNLOAD_OFFER.off, ...FOUR)),
    ).toBeNull();
  });
});

describe('more tools sheet text', () => {
  it('points to Edit for hidden tools and to the source for downloads', () => {
    expect(moreToolsHint(1, null)).toBe(
      'To make one a Home tile, tap Edit on Home.',
    );
    expect(moreToolsHint(0, offered(DOWNLOAD_OFFER.list, 'Tuner'))).toBe(
      'Downloads come from Kitbag releases on GitHub.',
    );
    expect(moreToolsHint(1, offered(DOWNLOAD_OFFER.list, 'Tuner'))).toBe(
      'To make one a Home tile, tap Edit on Home. Downloads come from Kitbag releases on GitHub.',
    );
    expect(moreToolsHint(1, offered(DOWNLOAD_OFFER.off, 'Tuner'))).toBe(
      'To make one a Home tile, tap Edit on Home.',
    );
  });

  it('counts the tools held back while downloads are off', () => {
    expect(downloadsOffTitle(4)).toBe('4 tools to download');
    expect(downloadsOffTitle(1)).toBe('1 tool to download');
  });
});
