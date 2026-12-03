import {
  KB_TOOL_LIFECYCLE,
  KB_TOOL_REJECTION,
  type ToolCatalogue,
  type ToolCatalogueTool,
} from '@kitbag/core-native';
import { describe, expect, it } from 'vitest';

import {
  catalogueTool,
  installedManifest,
} from '../settings/catalogueTool.test-helper.ts';
import {
  BUILT_TOOL_IDS,
  continueTarget,
  downloadedHomeTools,
  HOME_TOOLS,
  TOOL_ID,
  TOOL_IDS_BEFORE_SWITCH_TRACKING,
} from './registry.ts';

const ALL_ON = () => true;

describe('continueTarget', () => {
  it('offers nothing before any tool has been opened', () => {
    expect(continueTarget(undefined, HOME_TOOLS, ALL_ON)).toBeUndefined();
  });

  it('resumes the last tool that can open', () => {
    expect(
      continueTarget(TOOL_ID.metronome, HOME_TOOLS, ALL_ON)?.homeTile?.route,
    ).toBe('/metronome');
  });

  it('resumes the tuner', () => {
    expect(
      continueTarget(TOOL_ID.tuner, HOME_TOOLS, ALL_ON)?.homeTile?.route,
    ).toBe('/tuner');
  });

  it('resumes the library', () => {
    expect(
      continueTarget(TOOL_ID.library, HOME_TOOLS, ALL_ON)?.homeTile?.route,
    ).toBe('/library');
  });

  it('resumes the stem songs screen', () => {
    expect(
      continueTarget(TOOL_ID.stems, HOME_TOOLS, ALL_ON)?.homeTile?.route,
    ).toBe('/stems');
  });

  it('resumes Play along', () => {
    expect(
      continueTarget(TOOL_ID.sync, HOME_TOOLS, ALL_ON)?.homeTile?.route,
    ).toBe('/sync');
  });

  it('opens Songs and Stem songs on their own screens, with no filter', () => {
    const routes = [TOOL_ID.library, TOOL_ID.stems].map(
      (id) => HOME_TOOLS.find((t) => t.id === id)?.homeTile?.route,
    );
    expect(routes).toEqual(['/library', '/stems']);
  });

  it('ignores an id no longer on the roster', () => {
    expect(continueTarget('removed-tool', HOME_TOOLS, ALL_ON)).toBeUndefined();
  });
});

describe('the Practice history shortcut', () => {
  it('opens the history and is no tool to switch off', () => {
    const shortcut = HOME_TOOLS.find((t) => t.id === TOOL_ID.practiceHistory);
    expect(shortcut?.homeTile?.route).toBe('/practice');
    expect(BUILT_TOOL_IDS).not.toContain(TOOL_ID.practiceHistory);
  });
});

describe('TOOL_IDS_BEFORE_SWITCH_TRACKING', () => {
  it('stays the five tools built before switches were stored', () => {
    expect(TOOL_IDS_BEFORE_SWITCH_TRACKING).toEqual([
      'metronome',
      'tuner',
      'library',
      'stems',
      'sync',
    ]);
  });
});

describe('downloadedHomeTools', () => {
  const SUMMARY = 'Record with the click, play it back';
  const RECORDER = catalogueTool('recorder', {
    installedVersion: '0.9.0',
    installedManifest: installedManifest({ summary: SUMMARY }),
  });

  const tilesOf = (...tools: ToolCatalogueTool[]) => {
    const catalogue: ToolCatalogue = {
      hostVersionName: null,
      indexProblem: null,
      highWaterProblem: null,
      tools,
    };
    return downloadedHomeTools(catalogue, BUILT_TOOL_IDS);
  };

  const idsOf = (...tools: ToolCatalogueTool[]) =>
    tilesOf(...tools).map((t) => t.id);

  it('gives an installed tool with a Home tile its name, route, icon and summary', () => {
    expect(tilesOf(RECORDER)).toEqual([
      {
        id: 'recorder',
        name: 'Practice recorder',
        icon: 'mic',
        routes: [{ path: '/t/recorder' }],
        homeTile: { label: 'Practice recorder', route: '/t/recorder' },
        layout: '1x1',
        summary: SUMMARY,
      },
    ]);
  });

  it("falls back to the catalogue's summary, and has none when neither gives one", () => {
    const listed = 'Reference tones under your playing';
    const unsummarised = {
      ...RECORDER,
      installedManifest: installedManifest(),
    };
    const [fallback] = tilesOf({ ...unsummarised, summary: listed });
    expect(fallback?.summary).toBe(listed);
    const [bare] = tilesOf(unsummarised);
    expect(bare).not.toHaveProperty('summary');
  });

  it('leaves out a metronome extra, which has no Home tile', () => {
    const extra = {
      ...RECORDER,
      installedManifest: installedManifest({ homeTile: null }),
    };
    expect(idsOf(extra)).toEqual([]);
  });

  it('leaves out a broken install and one that no longer fits', () => {
    const { signature, incompatible } = KB_TOOL_REJECTION;
    const broken = { ...RECORDER, installedProblem: signature };
    const stale = { ...RECORDER, installedProblem: incompatible };
    expect(idsOf(broken, stale)).toEqual([]);
  });

  it('leaves out a tool Kitbag paused or withdrew with a replacement', () => {
    const paused = { ...RECORDER, lifecycle: KB_TOOL_LIFECYCLE.pausedByKitbag };
    const withdrawn = {
      ...RECORDER,
      lifecycle: KB_TOOL_LIFECYCLE.withdrawn,
      replacementAvailable: true,
    };
    expect(idsOf(paused, withdrawn)).toEqual([]);
  });

  it('still lists a tool the breaker stopped, since Home hides it through the stopped list', () => {
    const stopped = { ...RECORDER, lifecycle: KB_TOOL_LIFECYCLE.stopped };
    expect(idsOf(stopped)).toEqual(['recorder']);
  });

  it('leaves out a tool that is only listed for download', () => {
    expect(idsOf(catalogueTool('not-a-tool'))).toEqual([]);
  });

  it('leaves out a built-in tool the catalogue also carries', () => {
    const tuner = { ...RECORDER, toolId: TOOL_ID.tuner };
    expect(idsOf(tuner, RECORDER)).toEqual(['recorder']);
  });
});

describe('HOME_TOOLS', () => {
  it('has unique ids', () => {
    const ids = HOME_TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
