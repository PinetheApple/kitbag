import { KB_TOOL_REJECTION, type ToolCatalogue } from '@kitbag/core-native';
import type { SavedArrangement } from '@kitbag/core-state';
import { describe, expect, it } from 'vitest';

import { catalogueTool } from '../settings/catalogueTool.test-helper.ts';
import {
  ARRANGE_ACTION,
  applyArrangeAction,
  arrangeActions,
  arrangedWithOff,
  DEFAULT_ARRANGEMENT,
  homeArrangement,
  moreTools,
  savedOnPhone,
  shownArrangement,
  type HomeArrangement,
} from './arrangement.ts';
import {
  BUILT_TOOL_IDS,
  HOME_TOOLS,
  TOOL_ID,
  type HomeToolEntry,
} from './registry.ts';
import { toolOnTest } from './toolsOn.ts';
import { homeTools } from './useHomeTools.ts';

const NOTHING_STOPPED: readonly string[] = [];

const ids = (arrangement: HomeArrangement) => arrangement.map((t) => t.toolId);

const visibleIds = (arrangement: HomeArrangement) =>
  arrangement.filter((t) => !t.hidden).map((t) => t.toolId);

describe('homeArrangement', () => {
  it('with nothing saved, lays out the grid tools in registry order', () => {
    expect(ids(homeArrangement(undefined, HOME_TOOLS))).toEqual([
      TOOL_ID.metronome,
      TOOL_ID.tuner,
      TOOL_ID.library,
      TOOL_ID.stems,
      TOOL_ID.drone,
      TOOL_ID.intonation,
      TOOL_ID.earTrainer,
      TOOL_ID.practiceHistory,
    ]);
    expect(visibleIds(homeArrangement(undefined, HOME_TOOLS))).not.toContain(
      TOOL_ID.practiceHistory,
    );
  });

  it('never offers a row tool as a tile', () => {
    expect(ids(DEFAULT_ARRANGEMENT)).not.toContain(TOOL_ID.sync);
  });

  it('restores a saved layout and appends a tool it did not know', () => {
    const saved: SavedArrangement = [
      { toolId: TOOL_ID.stems, size: '2x1', hidden: false },
      { toolId: TOOL_ID.metronome, size: '1x1', hidden: false },
      { toolId: TOOL_ID.tuner, size: '1x1', hidden: true },
    ];
    expect(homeArrangement(saved, HOME_TOOLS)).toEqual([
      { toolId: TOOL_ID.stems, size: '2x1', hidden: false },
      { toolId: TOOL_ID.metronome, size: '1x1', hidden: false },
      { toolId: TOOL_ID.library, size: '1x1', hidden: false },
      { toolId: TOOL_ID.drone, size: '1x1', hidden: false },
      { toolId: TOOL_ID.intonation, size: '1x1', hidden: false },
      { toolId: TOOL_ID.earTrainer, size: '1x1', hidden: false },
      { toolId: TOOL_ID.practiceHistory, size: '1x1', hidden: true },
      { toolId: TOOL_ID.tuner, size: '1x1', hidden: true },
    ]);
  });
});

describe('arrange accessibility actions', () => {
  const tile = (toolId: string) => {
    const found = DEFAULT_ARRANGEMENT.find((t) => t.toolId === toolId);
    if (found === undefined) throw new Error(toolId);
    return found;
  };

  it('offers move down, resize and hide on the first tile, but not move up', () => {
    expect(
      arrangeActions(DEFAULT_ARRANGEMENT, tile(TOOL_ID.metronome)).map(
        (a) => a.label,
      ),
    ).toEqual(['Move down', 'Make 2×1', 'Hide']);
  });

  it('offers move up but not move down on the last tile', () => {
    expect(
      arrangeActions(DEFAULT_ARRANGEMENT, tile(TOOL_ID.earTrainer)).map(
        (a) => a.name,
      ),
    ).toEqual([
      ARRANGE_ACTION.moveUp,
      ARRANGE_ACTION.makeWide,
      ARRANGE_ACTION.hide,
    ]);
  });

  it('offers only show on a hidden tool', () => {
    const hidden = applyArrangeAction(
      DEFAULT_ARRANGEMENT,
      TOOL_ID.tuner,
      ARRANGE_ACTION.hide,
    );
    const tuner = hidden.find((t) => t.toolId === TOOL_ID.tuner);
    if (tuner === undefined) throw new Error('tuner');
    expect(arrangeActions(hidden, tuner).map((a) => a.label)).toEqual(['Show']);
  });

  it('moves up and down one place', () => {
    const down = applyArrangeAction(
      DEFAULT_ARRANGEMENT,
      TOOL_ID.metronome,
      ARRANGE_ACTION.moveDown,
    );
    expect(ids(down)).toEqual([
      TOOL_ID.tuner,
      TOOL_ID.metronome,
      TOOL_ID.library,
      TOOL_ID.stems,
      TOOL_ID.drone,
      TOOL_ID.intonation,
      TOOL_ID.earTrainer,
      TOOL_ID.practiceHistory,
    ]);
    expect(
      applyArrangeAction(down, TOOL_ID.metronome, ARRANGE_ACTION.moveUp),
    ).toEqual(DEFAULT_ARRANGEMENT);
  });

  it('resizes to 2×1 and back', () => {
    const wide = applyArrangeAction(
      DEFAULT_ARRANGEMENT,
      TOOL_ID.tuner,
      ARRANGE_ACTION.makeWide,
    );
    expect(wide.find((t) => t.toolId === TOOL_ID.tuner)?.size).toBe('2x1');
    expect(
      applyArrangeAction(wide, TOOL_ID.tuner, ARRANGE_ACTION.makeSingle),
    ).toEqual(DEFAULT_ARRANGEMENT);
  });

  it('hides a tool and shows it again at the end', () => {
    const hidden = applyArrangeAction(
      DEFAULT_ARRANGEMENT,
      TOOL_ID.metronome,
      ARRANGE_ACTION.hide,
    );
    expect(visibleIds(hidden)).not.toContain(TOOL_ID.metronome);
    const shown = applyArrangeAction(
      hidden,
      TOOL_ID.metronome,
      ARRANGE_ACTION.show,
    );
    expect(visibleIds(shown)).toEqual([
      TOOL_ID.tuner,
      TOOL_ID.library,
      TOOL_ID.stems,
      TOOL_ID.drone,
      TOOL_ID.intonation,
      TOOL_ID.earTrainer,
      TOOL_ID.metronome,
    ]);
  });
});

describe('Home tiles and More tools', () => {
  const listed = (saved: SavedArrangement | undefined, off: string[]) => {
    const shown = shownArrangement(
      saved,
      HOME_TOOLS,
      toolOnTest(off, NOTHING_STOPPED),
    );
    return {
      tiles: visibleIds(shown),
      more: moreTools(shown, HOME_TOOLS).map((tool) => tool.id),
    };
  };

  const hiding = (toolIds: readonly string[]) =>
    toolIds.reduce(
      (arrangement, toolId) =>
        applyArrangeAction(arrangement, toolId, ARRANGE_ACTION.hide),
      DEFAULT_ARRANGEMENT,
    );

  it('on a fresh install lists Practice history under More tools only', () => {
    expect(listed(undefined, [])).toEqual({
      tiles: [
        TOOL_ID.metronome,
        TOOL_ID.tuner,
        TOOL_ID.library,
        TOOL_ID.stems,
        TOOL_ID.drone,
        TOOL_ID.intonation,
        TOOL_ID.earTrainer,
      ],
      more: [TOOL_ID.practiceHistory],
    });
  });

  it('lists a hidden tool under More tools and a tool that is off nowhere', () => {
    expect(listed(hiding([TOOL_ID.stems]), [TOOL_ID.tuner])).toEqual({
      tiles: [
        TOOL_ID.metronome,
        TOOL_ID.library,
        TOOL_ID.drone,
        TOOL_ID.intonation,
        TOOL_ID.earTrainer,
      ],
      more: [TOOL_ID.practiceHistory, TOOL_ID.stems],
    });
    expect(listed(hiding([TOOL_ID.tuner]), [TOOL_ID.tuner])).toEqual({
      tiles: [
        TOOL_ID.metronome,
        TOOL_ID.library,
        TOOL_ID.stems,
        TOOL_ID.drone,
        TOOL_ID.intonation,
        TOOL_ID.earTrainer,
      ],
      more: [TOOL_ID.practiceHistory],
    });
  });

  it('lists every tool that is on exactly once, whatever is hidden or off', () => {
    const tileIds = ids(DEFAULT_ARRANGEMENT);
    const subsets = <T>(items: readonly T[]): T[][] =>
      items.reduce<T[][]>(
        (all, item) => [...all, ...all.map((subset) => [...subset, item])],
        [[]],
      );
    for (const hidden of subsets(tileIds)) {
      for (const off of [[], ...BUILT_TOOL_IDS.map((id) => [id])]) {
        const { tiles, more } = listed(hiding(hidden), off);
        const on = tileIds.filter((id) => !off.includes(id));
        expect([...tiles, ...more].sort()).toEqual([...on].sort());
      }
    }
  });
});

describe("a downloaded tool's tile", () => {
  const DOWNLOADED_ID = 'not-a-tool';
  const DOWNLOADED: HomeToolEntry = {
    id: DOWNLOADED_ID,
    name: 'Not a tool',
    icon: 'moreTools',
    routes: [{ path: `/t/${DOWNLOADED_ID}` }],
    homeTile: { label: 'Not a tool', route: `/t/${DOWNLOADED_ID}` },
    layout: '1x1',
    summary: 'Reference tones under your playing',
  };
  const WITH_DOWNLOADED = [...HOME_TOOLS, DOWNLOADED];
  const ALL_ON = toolOnTest([], NOTHING_STOPPED);
  const SAVED_WITH_DOWNLOADED: HomeArrangement = [
    { toolId: TOOL_ID.metronome, size: '1x1', hidden: false },
    { toolId: DOWNLOADED_ID, size: '2x1', hidden: false },
    { toolId: TOOL_ID.tuner, size: '1x1', hidden: false },
    { toolId: TOOL_ID.library, size: '1x1', hidden: false },
    { toolId: TOOL_ID.stems, size: '1x1', hidden: false },
    { toolId: TOOL_ID.practiceHistory, size: '1x1', hidden: true },
  ];

  it('lands after the visible tiles and before the hidden ones', () => {
    const saved = applyArrangeAction(
      DEFAULT_ARRANGEMENT,
      TOOL_ID.stems,
      ARRANGE_ACTION.moveUp,
    );
    expect(ids(homeArrangement(saved, WITH_DOWNLOADED))).toEqual([
      TOOL_ID.metronome,
      TOOL_ID.tuner,
      TOOL_ID.stems,
      TOOL_ID.library,
      DOWNLOADED_ID,
      TOOL_ID.practiceHistory,
    ]);
    const fresh = shownArrangement(undefined, WITH_DOWNLOADED, ALL_ON);
    expect(visibleIds(fresh)).toEqual([
      TOOL_ID.metronome,
      TOOL_ID.tuner,
      TOOL_ID.library,
      TOOL_ID.stems,
      DOWNLOADED_ID,
    ]);
  });

  it('keeps its saved place and size once the tool list is read', () => {
    const shown = shownArrangement(
      SAVED_WITH_DOWNLOADED,
      WITH_DOWNLOADED,
      ALL_ON,
    );
    expect(shown).toEqual(SAVED_WITH_DOWNLOADED);
  });

  it('keeps its place and size through an edit made before the tool list is read', () => {
    const before = shownArrangement(SAVED_WITH_DOWNLOADED, HOME_TOOLS, ALL_ON);
    expect(ids(before)).not.toContain(DOWNLOADED_ID);
    const edited = applyArrangeAction(
      before,
      TOOL_ID.stems,
      ARRANGE_ACTION.hide,
    );
    const saved = arrangedWithOff(
      SAVED_WITH_DOWNLOADED,
      edited,
      HOME_TOOLS,
      ALL_ON,
    );
    const after = shownArrangement(saved, WITH_DOWNLOADED, ALL_ON);
    expect(visibleIds(after)).toEqual([
      TOOL_ID.metronome,
      DOWNLOADED_ID,
      TOOL_ID.tuner,
      TOOL_ID.library,
    ]);
    expect(after.find((t) => t.toolId === DOWNLOADED_ID)?.size).toBe('2x1');
  });

  it('leaves Home and More tools once its tool is removed', () => {
    const hidden = applyArrangeAction(
      SAVED_WITH_DOWNLOADED,
      DOWNLOADED_ID,
      ARRANGE_ACTION.hide,
    );
    const shown = shownArrangement(hidden, HOME_TOOLS, ALL_ON);
    expect(ids(shown)).not.toContain(DOWNLOADED_ID);
    expect(moreTools(shown, HOME_TOOLS).map((t) => t.id)).not.toContain(
      DOWNLOADED_ID,
    );
  });
});

describe('savedOnPhone', () => {
  const DOWNLOADED_ID = 'not-a-tool';
  const SAVED: SavedArrangement = [
    { toolId: TOOL_ID.metronome, size: '1x1', hidden: false },
    { toolId: DOWNLOADED_ID, size: '1x1', hidden: true },
  ];
  const read = (...tools: ReturnType<typeof catalogueTool>[]) => {
    const catalogue: ToolCatalogue = {
      hostVersionName: null,
      indexProblem: null,
      highWaterProblem: null,
      tools,
    };
    return homeTools(catalogue, true);
  };

  it('keeps every saved tile before the tool list is read', () => {
    expect(savedOnPhone(SAVED, homeTools(null, true))).toBe(SAVED);
  });

  it('drops the tile of a tool no longer on the phone once the list is read', () => {
    expect(savedOnPhone(SAVED, read(catalogueTool(DOWNLOADED_ID)))).toEqual([
      { toolId: TOOL_ID.metronome, size: '1x1', hidden: false },
    ]);
  });

  it('keeps the tile of a broken install', () => {
    const broken = catalogueTool(DOWNLOADED_ID, {
      installedVersion: '1.0.2',
      installedProblem: KB_TOOL_REJECTION.incompatible,
    });
    expect(savedOnPhone(SAVED, read(broken))).toBe(SAVED);
  });
});
