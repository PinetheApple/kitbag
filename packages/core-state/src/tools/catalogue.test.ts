import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_LIFECYCLE,
  KB_TOOL_REJECTION,
  type ToolCatalogue,
  type ToolCatalogueTool,
} from '@kitbag/core-native';
import { describe, expect, it } from 'vitest';

import { manifest, tool } from './catalogue.test-helper.ts';

import {
  addsHomeTile,
  addsToMetronome,
  dependentsOf,
  DOWNLOAD_OFFER,
  downloadOffer,
  findTool,
  installedHomeTile,
  installWithRequirementsBytes,
  isBrokenInstall,
  isInstalled,
  isListed,
  isOnPhone,
  isRefusedToLoad,
  isStopped,
  missingRequirements,
  onToolIds,
  toolCounts,
  toolDataUsage,
  toolSections,
  unavailableRequirements,
} from './catalogue.ts';

const BUILT = ['metronome', 'tuner'];

function catalogue(tools: readonly ToolCatalogueTool[]): ToolCatalogue {
  return {
    hostVersionName: '0.31.0',
    indexProblem: null,
    highWaterProblem: null,
    tools,
  };
}

const MIXED = catalogue([
  tool('drone', '1.0.2'),
  tool('recorder'),
  tool('chords'),
  tool('tuner'),
]);

describe('tool sections', () => {
  it('splits the catalogue into built in, downloaded and to download', () => {
    const sections = toolSections(BUILT, MIXED);
    expect(sections.builtIn).toEqual(BUILT);
    expect(sections.downloaded.map((t) => t.toolId)).toEqual(['drone']);
    expect(sections.toDownload.map((t) => t.toolId)).toEqual([
      'recorder',
      'chords',
    ]);
  });

  it('lists only the built-in tools before the catalogue has loaded', () => {
    expect(toolSections(BUILT, null)).toEqual({
      builtIn: BUILT,
      downloaded: [],
      toDownload: [],
    });
  });

  it('counts downloaded tools among those on, and what is left to download', () => {
    const sections = toolSections(BUILT, MIXED);
    expect(toolCounts(sections, [])).toEqual({ on: 3, toDownload: 2 });
    expect(toolCounts(sections, ['drone'])).toEqual({ on: 2, toDownload: 2 });
  });

  it('counts a tool the breaker stopped as off', () => {
    const sections = toolSections(BUILT, MIXED);
    expect(onToolIds(sections, [], ['drone'])).toEqual(BUILT);
    expect(toolCounts(sections, [], ['drone'])).toEqual({
      on: 2,
      toDownload: 2,
    });
  });

  it('applies the one-tool-on rule to built-in tools only', () => {
    const sections = toolSections(BUILT, MIXED);
    expect(toolCounts(sections, BUILT).on).toBe(3);
  });

  describe('a broken install', () => {
    const broken = {
      ...tool('recorder'),
      installedProblem: 'signature',
      installedBytes: 3000,
    };
    const withBroken = catalogue([tool('drone', '1.0.2'), broken]);

    it.each([
      ['readable', null],
      ['unreadable', 'index'],
    ])('lists it under Downloaded with a %s index', (_, indexProblem) => {
      const sections = toolSections(BUILT, { ...withBroken, indexProblem });
      expect(sections.downloaded.map((t) => t.toolId)).toEqual([
        'drone',
        'recorder',
      ]);
      expect(sections.toDownload).toEqual([]);
    });

    it('counts it neither as on nor as to download', () => {
      const sections = toolSections(BUILT, withBroken);
      expect(onToolIds(sections, [])).toEqual([...BUILT, 'drone']);
      expect(toolCounts(sections, [])).toEqual({ on: 3, toDownload: 0 });
    });
  });
});

describe('an install that no longer fits this Kitbag', () => {
  const incompatible: ToolCatalogueTool = {
    ...tool('drone', '1.0.2'),
    installedProblem: KB_TOOL_REJECTION.incompatible,
    installedManifest: manifest(),
  };
  const withIncompatible = catalogue([incompatible, tool('chords')]);

  it('is a broken install even though its version and manifest are kept', () => {
    expect(isInstalled(incompatible)).toBe(false);
    expect(isBrokenInstall(incompatible)).toBe(true);
  });

  it('sits under Downloaded and counts neither as on nor as to download', () => {
    const sections = toolSections(BUILT, withIncompatible);
    expect(sections.downloaded.map((t) => t.toolId)).toEqual(['drone']);
    expect(onToolIds(sections, [])).toEqual(BUILT);
    expect(toolCounts(sections, [])).toEqual({ on: 2, toDownload: 1 });
  });

  it('is never offered for download', () => {
    const offer = downloadOffer(BUILT, withIncompatible, KB_TOOL_DOWNLOADS.on);
    expect(offer?.tools.map((t) => t.toolId)).toEqual(['chords']);
  });
});

describe('a tool Kitbag will not load', () => {
  const drone: ToolCatalogueTool = {
    ...tool('drone', '1.0.2'),
    installedManifest: manifest(),
  };

  it.each([
    ['paused by Kitbag', { lifecycle: KB_TOOL_LIFECYCLE.pausedByKitbag }],
    [
      'withdrawn with a replacement',
      { lifecycle: KB_TOOL_LIFECYCLE.withdrawn, replacementAvailable: true },
    ],
    [
      'needing an update',
      {
        lifecycle: KB_TOOL_LIFECYCLE.needsUpdate,
        installedProblem: KB_TOOL_REJECTION.incompatible,
      },
    ],
  ])(
    'is neither installed, on nor on Home while %s, and stays under Downloaded',
    (_, state) => {
      const refused = { ...drone, ...state };
      const sections = toolSections(
        BUILT,
        catalogue([refused, tool('chords')]),
      );
      expect(isRefusedToLoad(refused)).toBe(true);
      expect(isInstalled(refused)).toBe(false);
      expect(isOnPhone(refused)).toBe(true);
      expect(installedHomeTile(refused)).toBeNull();
      expect(addsToMetronome(refused)).toBe(false);
      expect(sections.downloaded.map((t) => t.toolId)).toEqual(['drone']);
      expect(onToolIds(sections, [])).toEqual(BUILT);
      expect(toolCounts(sections, [])).toEqual({ on: 2, toDownload: 1 });
    },
  );

  it('is still installed and on while withdrawn with no replacement, which Kitbag still loads', () => {
    const kept = {
      ...drone,
      lifecycle: KB_TOOL_LIFECYCLE.withdrawn,
      replacementAvailable: false,
    };
    const sections = toolSections(BUILT, catalogue([kept]));
    expect(isRefusedToLoad(kept)).toBe(false);
    expect(isInstalled(kept)).toBe(true);
    expect(installedHomeTile(kept)).toEqual({
      label: 'Drone',
      route: '/t/drone',
    });
    expect(onToolIds(sections, [])).toEqual([...BUILT, 'drone']);
  });

  it('stays installed while stopped, so its switch can clear the stop, and the breaker keeps it off', () => {
    const stopped = { ...drone, lifecycle: KB_TOOL_LIFECYCLE.stopped };
    const sections = toolSections(BUILT, catalogue([stopped]));
    expect(isRefusedToLoad(stopped)).toBe(false);
    expect(isInstalled(stopped)).toBe(true);
    expect(onToolIds(sections, [], ['drone'])).toEqual(BUILT);
  });

  it('is stopped by the breaker for the session or by its lifecycle', () => {
    expect(isStopped(drone, ['drone'])).toBe(true);
    expect(isStopped({ ...drone, lifecycle: KB_TOOL_LIFECYCLE.stopped })).toBe(
      true,
    );
    expect(isStopped(drone, ['chords'])).toBe(false);
  });

  it('ignores a lifecycle code this build does not know', () => {
    expect(isInstalled({ ...drone, lifecycle: 'TOOL_LIFECYCLE_NAPPING' })).toBe(
      true,
    );
  });
});

describe('a metronome extra', () => {
  it('is an installed tool whose manifest has no Home tile', () => {
    const extra = {
      ...tool('clicks', '1.0.0'),
      installedManifest: manifest({ homeTile: null }),
    };
    expect(addsToMetronome(extra)).toBe(true);
  });

  it('is not a tool with a Home tile, one nothing is known about, or an install that no longer fits', () => {
    expect(
      addsToMetronome({
        ...tool('drone', '1.0.2'),
        installedManifest: manifest(),
      }),
    ).toBe(false);
    expect(addsToMetronome(tool('clicks'))).toBe(false);
    expect(
      addsToMetronome({
        ...tool('clicks', '1.0.0'),
        installedProblem: KB_TOOL_REJECTION.incompatible,
        installedManifest: manifest({ homeTile: null }),
      }),
    ).toBe(false);
  });
});

describe('the Home tile of a downloaded tool', () => {
  it('is the one an installed manifest declares', () => {
    expect(
      installedHomeTile({
        ...tool('drone', '1.0.2'),
        installedManifest: manifest(),
      }),
    ).toEqual({ label: 'Drone', route: '/t/drone' });
  });

  it('is none for a metronome extra, a listed tool or an install that no longer fits', () => {
    expect(
      installedHomeTile({
        ...tool('clicks', '1.0.0'),
        installedManifest: manifest({ homeTile: null }),
      }),
    ).toBeNull();
    expect(installedHomeTile(tool('drone'))).toBeNull();
    expect(
      installedHomeTile({
        ...tool('drone', '1.0.2'),
        installedProblem: KB_TOOL_REJECTION.incompatible,
        installedManifest: manifest(),
      }),
    ).toBeNull();
  });
});

describe('whether a downloaded tool adds a Home tile', () => {
  it("follows an installed manifest over the index's listing", () => {
    expect(
      addsHomeTile({
        ...tool('drone', '1.0.2'),
        hasHomeTile: false,
        installedManifest: manifest(),
      }),
    ).toBe(true);
    expect(
      addsHomeTile({
        ...tool('clicks', '1.0.0'),
        hasHomeTile: true,
        installedManifest: manifest({ homeTile: null }),
      }),
    ).toBe(false);
  });

  it('follows the index for a tool that is not installed', () => {
    expect(addsHomeTile({ ...tool('drone'), hasHomeTile: true })).toBe(true);
    expect(addsHomeTile({ ...tool('clicks'), hasHomeTile: false })).toBe(false);
  });

  it.each([
    [
      'an install that no longer fits',
      { installedProblem: KB_TOOL_REJECTION.incompatible },
    ],
    [
      'an install that needs an update',
      { lifecycle: KB_TOOL_LIFECYCLE.needsUpdate },
    ],
  ])('follows the index for %s', (_, state) => {
    expect(
      addsHomeTile({
        ...tool('drone', '1.0.2'),
        hasHomeTile: true,
        installedManifest: manifest({ homeTile: null }),
        ...state,
      }),
    ).toBe(true);
  });

  it('is unknown, so no, when the index predates the field', () => {
    expect(addsHomeTile(tool('drone'))).toBe(false);
    expect(addsHomeTile({ ...tool('drone'), hasHomeTile: null })).toBe(false);
  });
});

describe('download offer', () => {
  const ids = (offer: ReturnType<typeof downloadOffer>) =>
    offer === null
      ? null
      : { kind: offer.kind, tools: offer.tools.map((t) => t.toolId) };

  it('lists the tools to download unless downloads are off', () => {
    const listed = {
      kind: DOWNLOAD_OFFER.list,
      tools: ['recorder', 'chords'],
    };
    expect(ids(downloadOffer(BUILT, MIXED, KB_TOOL_DOWNLOADS.on))).toEqual(
      listed,
    );
    expect(ids(downloadOffer(BUILT, MIXED, KB_TOOL_DOWNLOADS.unasked))).toEqual(
      listed,
    );
  });

  it('only counts them while downloads are off', () => {
    expect(ids(downloadOffer(BUILT, MIXED, KB_TOOL_DOWNLOADS.off))).toEqual({
      kind: DOWNLOAD_OFFER.off,
      tools: ['recorder', 'chords'],
    });
  });

  it('offers nothing when there is nothing to download', () => {
    const none = catalogue([tool('drone', '1.0.2')]);
    expect(downloadOffer(BUILT, none, KB_TOOL_DOWNLOADS.on)).toBeNull();
    expect(downloadOffer(BUILT, null, null)).toBeNull();
  });

  it('offers nothing when the index could not be read', () => {
    expect(
      downloadOffer(
        BUILT,
        { ...MIXED, indexProblem: 'index' },
        KB_TOOL_DOWNLOADS.on,
      ),
    ).toBeNull();
  });

  it('never offers a tool that is on the phone, even a broken one', () => {
    const broken = { ...tool('recorder'), installedProblem: 'signature' };
    const offer = downloadOffer(
      BUILT,
      catalogue([broken, tool('chords')]),
      KB_TOOL_DOWNLOADS.on,
    );
    expect(offer?.tools.map((t) => t.toolId)).toEqual(['chords']);
  });
});

describe('tool data usage', () => {
  it('adds the UTF-8 bytes of every key and value and counts the items', () => {
    expect(
      toolDataUsage([
        { key: 'ab', value: '"é"' },
        { key: 'c', value: '1' },
      ]),
    ).toEqual({ bytes: 2 + 4 + 1 + 1, items: 2 });
  });

  it('is empty for a tool with no data', () => {
    expect(toolDataUsage([])).toEqual({ bytes: 0, items: 0 });
  });
});

it('calls a tool listed when the index has an entry for it', () => {
  expect(isListed(tool('drone'))).toBe(true);
  expect(isListed({ ...tool('drone'), version: null })).toBe(false);
});

it('finds a tool in the catalogue by id', () => {
  expect(findTool(MIXED, 'chords')?.toolId).toBe('chords');
  expect(findTool(MIXED, 'nope')).toBeUndefined();
  expect(findTool(null, 'chords')).toBeUndefined();
});

describe('tool requirements', () => {
  const NEEDS = ['metronome', 'drone', 'chords', 'gone', 'delisted', 'broken'];
  const needy = { ...tool('looper'), sizeBytes: 5000, requires: NEEDS };
  const REQUIRED = catalogue([
    needy,
    tool('drone', '1.0.2'),
    { ...tool('chords'), sizeBytes: 700 },
    { ...tool('delisted'), version: null },
    {
      ...tool('broken', '1.0.0'),
      sizeBytes: 300,
      installedProblem: KB_TOOL_REJECTION.manifest,
    },
  ]);

  it('is missing when neither built in nor installed, in the order required', () => {
    expect(missingRequirements(REQUIRED, needy, BUILT)).toEqual([
      'chords',
      'gone',
      'delisted',
      'broken',
    ]);
  });

  it('is unavailable when missing and not listed in the index', () => {
    expect(unavailableRequirements(REQUIRED, needy, BUILT)).toEqual([
      'gone',
      'delisted',
    ]);
  });

  it('is nothing for a tool that requires nothing', () => {
    expect(missingRequirements(REQUIRED, tool('chords'), BUILT)).toEqual([]);
  });

  it('adds the download size of each missing requirement to the tool', () => {
    expect(installWithRequirementsBytes(REQUIRED, needy, BUILT)).toBe(
      5000 + 700 + 300,
    );
  });

  it('counts as dependents only installed tools whose manifest requires it', () => {
    const requiresDrone = manifest({ requires: ['drone'] });
    const dependents = catalogue([
      { ...tool('looper', '1.0.0'), installedManifest: requiresDrone },
      { ...tool('listed'), requires: ['drone'] },
      {
        ...tool('broken', '1.0.0'),
        installedManifest: requiresDrone,
        installedProblem: KB_TOOL_REJECTION.manifest,
      },
      { ...tool('other', '1.0.0'), installedManifest: manifest() },
    ]);
    expect(dependentsOf(dependents, 'drone').map((t) => t.toolId)).toEqual([
      'looper',
    ]);
  });
});
