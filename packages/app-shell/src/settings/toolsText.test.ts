import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_LIFECYCLE,
  KB_TOOL_REJECTION,
} from '@kitbag/core-native';
import { manifest as earTrainerManifest } from '@kitbag/tool-ear-trainer/manifest';
import { describe, expect, it } from 'vitest';

import { TOOL_ID } from '../home/registry.ts';

import {
  catalogueTool,
  installedManifest,
} from './catalogueTool.test-helper.ts';
import {
  downloadedSubtitle,
  LAST_ON_REASON,
  NEEDS_UPDATE,
  newerKitbagTitle,
  PAUSED_BY_KITBAG,
  STOPPED,
  removedNotice,
  TOOLS_INTRO,
  TOOLS_NOTE,
  toDownloadSubtitle,
  toolName,
  toolsRowSummary,
  toolSwitchStep,
  WITHDRAWN,
} from './toolsText.ts';

const RECORDER = catalogueTool('recorder', {
  name: 'Practice recorder',
  icon: 'mic',
  summary: 'Record with the click, play it back',
  version: '0.9.0',
  sizeBytes: 1_600_000,
});

describe('toolsRowSummary', () => {
  const counts = { on: 7, toDownload: 4 };

  it('adds the download count only while downloads are on', () => {
    expect(toolsRowSummary(counts, KB_TOOL_DOWNLOADS.on)).toBe(
      '7 on · 4 to download',
    );
  });

  it.each([KB_TOOL_DOWNLOADS.unasked, KB_TOOL_DOWNLOADS.off, null])(
    'counts only the tools on while downloads read %s',
    (downloads) => {
      expect(toolsRowSummary(counts, downloads)).toBe('7 on');
    },
  );
});

describe('row subtitles', () => {
  it('gives a downloaded tool its version and size', () => {
    expect(
      downloadedSubtitle({
        ...RECORDER,
        installedVersion: '1.0.2',
        installedBytes: 2_600_000,
      }),
    ).toBe('1.0.2 · 2.6 MB');
  });

  it('says a broken install failed its check, with its size on the phone', () => {
    expect(
      downloadedSubtitle({
        ...RECORDER,
        installedBytes: 2_600_000,
        installedProblem: 'signature',
      }),
    ).toBe('Failed its check · 2.6 MB');
  });

  it('gives a downloaded tool its measured size, not what its manifest unpacks to', () => {
    expect(
      downloadedSubtitle({
        ...RECORDER,
        installedVersion: '0.9.0',
        installedBytes: 1_600_000,
        installedManifest: installedManifest({ unpackedBytes: 4_100_000 }),
      }),
    ).toBe('0.9.0 · 1.6 MB');
  });

  it('says an install that no longer fits this Kitbag needs an update', () => {
    expect(
      downloadedSubtitle({
        ...RECORDER,
        installedVersion: '0.9.0',
        installedBytes: 1_600_000,
        installedProblem: KB_TOOL_REJECTION.incompatible,
        lifecycle: KB_TOOL_LIFECYCLE.needsUpdate,
        installedManifest: installedManifest({ unpackedBytes: 4_100_000 }),
      }),
    ).toBe('Needs update · 1.6 MB');
  });

  describe('a tool with a lifecycle state', () => {
    const DOWNLOADED = {
      ...RECORDER,
      installedVersion: '1.0.2',
      installedBytes: 2_600_000,
    };

    it.each([
      [
        NEEDS_UPDATE,
        {
          lifecycle: KB_TOOL_LIFECYCLE.needsUpdate,
          installedProblem: KB_TOOL_REJECTION.incompatible,
        },
      ],
      [PAUSED_BY_KITBAG, { lifecycle: KB_TOOL_LIFECYCLE.pausedByKitbag }],
      [STOPPED, { lifecycle: KB_TOOL_LIFECYCLE.stopped }],
      [
        WITHDRAWN,
        { lifecycle: KB_TOOL_LIFECYCLE.withdrawn, replacementAvailable: true },
      ],
    ])('says %s in place of its version', (label, state) => {
      expect(downloadedSubtitle({ ...DOWNLOADED, ...state })).toBe(
        `${label} · 2.6 MB`,
      );
    });

    it('says a tool the breaker stopped for this session is stopped', () => {
      expect(downloadedSubtitle(DOWNLOADED, true)).toBe(`${STOPPED} · 2.6 MB`);
    });

    it('shows paused over an incompatible rejection, as native ranks them', () => {
      expect(
        downloadedSubtitle({
          ...DOWNLOADED,
          installedProblem: KB_TOOL_REJECTION.incompatible,
          lifecycle: KB_TOOL_LIFECYCLE.pausedByKitbag,
        }),
      ).toBe(`${PAUSED_BY_KITBAG} · 2.6 MB`);
    });

    it('keeps its version while withdrawn with no replacement, since it still runs', () => {
      expect(
        downloadedSubtitle({
          ...DOWNLOADED,
          lifecycle: KB_TOOL_LIFECYCLE.withdrawn,
          replacementAvailable: false,
        }),
      ).toBe('1.0.2 · 2.6 MB');
    });
  });

  it('gives a tool to download its size and summary', () => {
    expect(toDownloadSubtitle(RECORDER, { bytes: 0, items: 0 })).toBe(
      '1.6 MB · Record with the click, play it back',
    );
  });

  it('says a removed tool left its data behind', () => {
    expect(toDownloadSubtitle(RECORDER, { bytes: 38_000_000, items: 12 })).toBe(
      '1.6 MB · Not installed · data kept, 38 MB',
    );
  });
});

it('names an installed tool from its manifest when the index does not list it', () => {
  expect(
    toolName({
      ...catalogueTool('not-a-tool', { name: null, version: null }),
      installedVersion: '1.0.2',
      installedManifest: installedManifest({ name: 'Not a tool' }),
    }),
  ).toBe('Not a tool');
});

it('says whether a removed tool kept its data', () => {
  expect(removedNotice('Practice recorder', true)).toBe(
    'Practice recorder removed. Its data is kept.',
  );
  expect(removedNotice('Practice recorder', false)).toBe(
    'Practice recorder removed.',
  );
});

describe('toolSwitchStep', () => {
  it('switches a tool off and keeps the usual note', () => {
    expect(toolSwitchStep([], TOOL_ID.tuner, false)).toEqual({
      off: [TOOL_ID.tuner],
      note: TOOLS_NOTE,
    });
  });

  it('switches a downloaded tool on and off', () => {
    expect(toolSwitchStep([], 'not-a-tool', false).off).toEqual(['not-a-tool']);
    expect(toolSwitchStep(['not-a-tool'], 'not-a-tool', true).off).toEqual([]);
  });

  const allButTuner = [
    TOOL_ID.metronome,
    TOOL_ID.library,
    TOOL_ID.stems,
    TOOL_ID.drone,
    TOOL_ID.intonation,
    earTrainerManifest.id,
    TOOL_ID.sync,
  ];

  it('refuses to switch off the last built-in tool on, and says why', () => {
    expect(toolSwitchStep(allButTuner, TOOL_ID.tuner, false)).toEqual({
      off: allButTuner,
      note: LAST_ON_REASON,
    });
  });

  it('keeps a built-in tool on even while a downloaded tool is on', () => {
    expect(toolSwitchStep(allButTuner, TOOL_ID.tuner, false).note).toBe(
      LAST_ON_REASON,
    );
  });
});

describe('Tools text', () => {
  it('says a switch acts everywhere and Home tiles are chosen on Home', () => {
    expect(TOOLS_INTRO).toBe(
      'Turn a tool off to hide it everywhere. Nothing is deleted.',
    );
    expect(TOOLS_NOTE).toBe(
      'Choose Home tiles with Edit on Home. Other tools are under More tools.',
    );
  });
});

describe('newerKitbagTitle', () => {
  it('names a release by major and minor only', () => {
    expect(newerKitbagTitle('0.32.0-rc.1')).toBe('Kitbag 0.32 is out');
    expect(newerKitbagTitle('1.0.0')).toBe('Kitbag 1.0 is out');
  });
});
