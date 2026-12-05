import { describe, expect, it } from 'vitest';

import { catalogueTool } from '../settings/catalogueTool.test-helper.ts';
import {
  bridgeFallbackBody,
  bridgeFallbackTitle,
  bridgeNoticeBody,
  installAllLabel,
  keptCounts,
} from './bridgeText.ts';
import { TOOL_ID } from './toolRoutes.ts';

const FIVE = [
  { toolId: TOOL_ID.tuner, name: 'Tuner' },
  { toolId: TOOL_ID.library, name: 'Songs' },
  { toolId: TOOL_ID.stems, name: 'Stem songs' },
  { toolId: TOOL_ID.sync, name: 'Play along' },
  { toolId: TOOL_ID.practiceHistory, name: 'Practice history' },
];

describe('bridge notice', () => {
  it('reads as drawn for the five tools', () => {
    expect(bridgeNoticeBody(FIVE)).toBe(
      'Tuner, Songs, Stem songs, Play along and Practice history were installed from this update, with nothing downloaded. Your songs, stems, tunings and practice history are untouched. Manage them in Settings, Tools.',
    );
  });

  it('names only what the installed tools keep, in the singular for one', () => {
    expect(
      bridgeNoticeBody([
        { toolId: TOOL_ID.practiceHistory, name: 'Practice history' },
      ]),
    ).toBe(
      'Practice history was installed from this update, with nothing downloaded. Your practice history is untouched. Manage it in Settings, Tools.',
    );
  });

  it('leaves out the kept sentence for a tool with nothing to name', () => {
    expect(bridgeNoticeBody([{ toolId: 'recorder', name: 'Recorder' }])).toBe(
      'Recorder was installed from this update, with nothing downloaded. Manage it in Settings, Tools.',
    );
  });
});

describe('bridge fallback card', () => {
  it('counts the tools to install', () => {
    expect(bridgeFallbackTitle(5)).toBe('5 tools need installing');
    expect(bridgeFallbackTitle(1)).toBe('1 tool needs installing');
  });

  it('names the tools and lists what is kept', () => {
    expect(bridgeFallbackBody(['Songs', 'Tuner'], [])).toBe(
      'This update moved Songs and Tuner out of the app, and installing them from the update failed. Everything you made is kept.',
    );
    expect(
      bridgeFallbackBody(['Recorder'], ['34 songs', '2 items from Tuner']),
    ).toBe(
      'This update moved Recorder out of the app, and installing it from the update failed. Everything you made is kept: 34 songs and 2 items from Tuner.',
    );
  });

  it('counts songs and stem songs from the library, and items for the rest', () => {
    const absent = [
      { tool: catalogueTool(TOOL_ID.library), data: { bytes: 0, items: 0 } },
      { tool: catalogueTool(TOOL_ID.stems), data: { bytes: 0, items: 0 } },
      {
        tool: catalogueTool(TOOL_ID.tuner, { name: 'Tuner' }),
        data: { bytes: 9, items: 2 },
      },
      { tool: catalogueTool(TOOL_ID.sync), data: { bytes: 0, items: 0 } },
    ];
    const library = { songCount: 34, analyzedCount: 0, stemSongCount: 6 };

    expect(keptCounts(absent, library)).toEqual([
      '34 songs',
      '6 stem songs',
      '2 items from Tuner',
    ]);
    expect(keptCounts(absent, null)).toEqual(['2 items from Tuner']);
  });

  it('labels Install all with the total size', () => {
    expect(installAllLabel(7_000_000, 5)).toBe('Install all · 7.0 MB');
    expect(installAllLabel(1_500_000, 1)).toBe('Install · 1.5 MB');
  });
});
