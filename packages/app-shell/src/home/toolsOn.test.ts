import { manifest as earTrainerManifest } from '@kitbag/tool-ear-trainer/manifest';
import { describe, expect, it } from 'vitest';

import {
  arrangedWithOff,
  homeArrangement,
  shownArrangement,
} from './arrangement.ts';
import {
  continueTarget,
  HOME_TOOLS,
  TOOL_ID,
  type HomeToolEntry,
} from './registry.ts';
import { resumeTest, toolOnTest } from './toolsOn.ts';

const DOWNLOADED_ID = 'chords';
const NOTHING_STOPPED: readonly string[] = [];
const onTest = (off: readonly string[]) => toolOnTest(off, NOTHING_STOPPED);

const ids = (tiles: readonly { readonly toolId: string }[]) =>
  tiles.map((t) => t.toolId);

describe('toolOnTest', () => {
  it('has every tool on by default', () => {
    const isOn = onTest([]);
    expect(HOME_TOOLS.every((tool) => isOn(tool.id))).toBe(true);
  });

  it('reports a switched-off tool as off', () => {
    expect(onTest([TOOL_ID.tuner])(TOOL_ID.tuner)).toBe(false);
  });

  it('never switches off a tool the Tools screen does not list', () => {
    expect(onTest([TOOL_ID.practiceHistory])(TOOL_ID.practiceHistory)).toBe(
      true,
    );
  });

  it('switches a downloaded tool on and off by its id', () => {
    expect(onTest([])(DOWNLOADED_ID)).toBe(true);
    expect(onTest([DOWNLOADED_ID])(DOWNLOADED_ID)).toBe(false);
  });

  it('treats a tool the crash-loop breaker stopped as off', () => {
    expect(toolOnTest([], [DOWNLOADED_ID])(DOWNLOADED_ID)).toBe(false);
    expect(toolOnTest([], [DOWNLOADED_ID])(TOOL_ID.tuner)).toBe(true);
  });

  it('switches Play along off like any built tool', () => {
    expect(onTest([TOOL_ID.sync])(TOOL_ID.sync)).toBe(false);
  });
});

describe('Home and Arrange with a tool off', () => {
  const isOn = onTest([TOOL_ID.tuner]);

  it('leave the off tool out of the grid and the Arrange sheet', () => {
    expect(ids(shownArrangement(undefined, HOME_TOOLS, isOn))).toEqual([
      TOOL_ID.metronome,
      TOOL_ID.library,
      TOOL_ID.stems,
      TOOL_ID.drone,
      TOOL_ID.intonation,
      earTrainerManifest.id,
      TOOL_ID.practiceHistory,
    ]);
  });

  it('keep the off tool in the saved layout through an edit', () => {
    const shown = shownArrangement(undefined, HOME_TOOLS, isOn);
    const edited = [...shown].reverse();
    const saved = arrangedWithOff(undefined, edited, HOME_TOOLS, isOn);
    expect(ids(saved)).toEqual([
      earTrainerManifest.id,
      TOOL_ID.tuner,
      TOOL_ID.intonation,
      TOOL_ID.drone,
      TOOL_ID.stems,
      TOOL_ID.library,
      TOOL_ID.metronome,
      TOOL_ID.practiceHistory,
    ]);
  });

  it('bring the tool back where it was when it is turned on', () => {
    const saved = arrangedWithOff(
      undefined,
      shownArrangement(undefined, HOME_TOOLS, isOn),
      HOME_TOOLS,
      isOn,
    );
    expect(ids(shownArrangement(saved, HOME_TOOLS, onTest([])))).toEqual(
      ids(homeArrangement(undefined, HOME_TOOLS)),
    );
  });
});

describe('Continue with a tool off', () => {
  it('skips the last tool when it is off', () => {
    expect(
      continueTarget(TOOL_ID.tuner, HOME_TOOLS, onTest([TOOL_ID.tuner])),
    ).toBeUndefined();
  });

  const downloaded: HomeToolEntry = {
    id: DOWNLOADED_ID,
    name: 'Chords',
    icon: 'metronome',
    routes: [{ path: `/t/${DOWNLOADED_ID}` }],
    homeTile: { label: 'Chords', route: `/t/${DOWNLOADED_ID}` },
    layout: '1x1',
  };

  it('never resumes a tool that died while loading', () => {
    const isOn = resumeTest(onTest([]), [DOWNLOADED_ID]);
    expect(continueTarget(DOWNLOADED_ID, [downloaded], isOn)).toBeUndefined();
  });

  it('resumes a downloaded tool that did not die while loading', () => {
    const isOn = resumeTest(onTest([]), [TOOL_ID.tuner]);
    expect(continueTarget(DOWNLOADED_ID, [downloaded], isOn)?.id).toBe(
      DOWNLOADED_ID,
    );
  });

  it('still resumes the last tool when another is off', () => {
    expect(
      continueTarget(TOOL_ID.tuner, HOME_TOOLS, onTest([TOOL_ID.stems]))?.id,
    ).toBe(TOOL_ID.tuner);
  });
});
