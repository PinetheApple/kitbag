import {
  KB_TOOL_DOWNLOADS,
  type ToolCatalogue,
  type ToolCatalogueTool,
} from '@kitbag/core-native';
import { describe, expect, it } from 'vitest';

import {
  DOWNLOAD_OFFER,
  downloadOffer,
  findTool,
  isListed,
  onToolIds,
  toolCounts,
  toolDataUsage,
  toolSections,
} from './catalogue.ts';

const BUILT = ['metronome', 'tuner'];

function tool(
  toolId: string,
  installedVersion: string | null = null,
): ToolCatalogueTool {
  return {
    toolId,
    name: toolId,
    icon: null,
    summary: null,
    version: '1.0.0',
    sizeBytes: 1000,
    capabilities: [],
    unpackedBytes: 0,
    requires: [],
    installedVersion,
    installedManifestSha256: null,
    installedBytes: installedVersion === null ? 0 : 3000,
    installedProblem: null,
    highWaterVersion: null,
    installedManifest: null,
  };
}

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
