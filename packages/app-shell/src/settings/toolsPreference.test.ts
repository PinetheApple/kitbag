import type { ToolsHistory } from '@kitbag/core-state';
import { manifest as earTrainerManifest } from '@kitbag/tool-ear-trainer/manifest';
import { describe, expect, it } from 'vitest';

import {
  BUILT_TOOL_IDS,
  TOOL_ID,
  TOOL_IDS_BEFORE_SWITCH_TRACKING,
} from '../home/registry.ts';
import type { StoredPreference } from '../runtime/storedPreference.ts';

import {
  toolEnabledKey,
  toolsHistory,
  toolsPersistence,
} from './toolsPreference.ts';

const ROSTER = ['metronome', 'tuner', 'stems'];
const UPDATED = [...ROSTER, 'drone'];

const history = (existing: boolean): ToolsHistory => ({
  builtBeforeTracking: ROSTER,
  existingInstall: () => existing,
});
const FRESH = history(false);
const EXISTING = history(true);

function memory() {
  const data = new Map<string, string>();
  const stored = (key: string): StoredPreference => ({
    read: () => data.get(key),
    write: (value) => {
      data.set(key, value);
    },
  });
  return { data, stored };
}

describe('tool switches in preferences', () => {
  it('has every tool on when nothing is stored', () => {
    expect(toolsPersistence(memory().stored, ROSTER, FRESH).load()).toEqual([]);
  });

  it('survives a reload', () => {
    const { stored } = memory();
    toolsPersistence(stored, ROSTER, FRESH).save(['tuner']);
    expect(toolsPersistence(stored, ROSTER, FRESH).load()).toEqual(['tuner']);
  });

  it('stores one switch per tool under its own key', () => {
    const { data, stored } = memory();
    toolsPersistence(stored, ROSTER, FRESH).save(['stems']);
    expect(data.get(toolEnabledKey('stems'))).toBe('false');
    expect(data.get(toolEnabledKey('metronome'))).toBe('true');
  });

  it('turns a tool back on', () => {
    const { stored } = memory();
    const persistence = toolsPersistence(stored, ROSTER, FRESH);
    persistence.save(['stems']);
    persistence.save([]);
    expect(persistence.load()).toEqual([]);
  });

  it('keeps a downloaded tool switched off across a restart', () => {
    const { stored } = memory();
    toolsPersistence(stored, ROSTER, FRESH).save(['drone']);
    const restarted = toolsPersistence(stored, ROSTER, FRESH);
    expect(restarted.load()).toEqual([]);
    expect(restarted.loadFor(['drone', 'chords'])).toEqual(['drone']);
  });

  it('turns a downloaded tool back on', () => {
    const { data, stored } = memory();
    const persistence = toolsPersistence(stored, ROSTER, FRESH);
    persistence.loadFor(['drone']);
    persistence.save(['drone']);
    persistence.save([]);
    expect(data.get(toolEnabledKey('drone'))).toBe('true');
    expect(toolsPersistence(stored, ROSTER, FRESH).loadFor(['drone'])).toEqual(
      [],
    );
  });
});

describe('a tool built into a later version', () => {
  it('starts on in a fresh install and stays on after a restart', () => {
    const { stored } = memory();
    expect(toolsPersistence(stored, UPDATED, FRESH).load()).toEqual([]);
    expect(toolsPersistence(stored, UPDATED, EXISTING).load()).toEqual([]);
  });

  it('starts off beside the switches an install already stored', () => {
    const { data, stored } = memory();
    for (const toolId of ROSTER) data.set(toolEnabledKey(toolId), 'true');
    data.set(toolEnabledKey('tuner'), 'false');
    expect(toolsPersistence(stored, UPDATED, FRESH).load()).toEqual([
      'tuner',
      'drone',
    ]);
  });

  it('starts off alone in an install from before switches were stored', () => {
    expect(toolsPersistence(memory().stored, UPDATED, EXISTING).load()).toEqual(
      ['drone'],
    );
  });

  it('starts off when an update adds it to an install that already ran', () => {
    const { stored } = memory();
    toolsPersistence(stored, ROSTER, FRESH).load();
    expect(toolsPersistence(stored, UPDATED, FRESH).load()).toEqual(['drone']);
  });

  it('starts the Intonation trainer off on an existing install', () => {
    const shipped: ToolsHistory = {
      builtBeforeTracking: TOOL_IDS_BEFORE_SWITCH_TRACKING,
      existingInstall: () => true,
    };
    expect(
      toolsPersistence(memory().stored, BUILT_TOOL_IDS, shipped).load(),
    ).toContain(TOOL_ID.intonation);
  });

  it('starts the Ear trainer off on an existing install', () => {
    const shipped: ToolsHistory = {
      builtBeforeTracking: TOOL_IDS_BEFORE_SWITCH_TRACKING,
      existingInstall: () => true,
    };
    expect(
      toolsPersistence(memory().stored, BUILT_TOOL_IDS, shipped).load(),
    ).toContain(earTrainerManifest.id);
  });

  it('keeps the switch the user set across a restart', () => {
    const { stored } = memory();
    toolsPersistence(stored, ROSTER, FRESH).load();
    toolsPersistence(stored, UPDATED, FRESH).save([]);
    expect(toolsPersistence(stored, UPDATED, EXISTING).load()).toEqual([]);
  });
});

describe('first-launch switches by build', () => {
  const firstLoad = (downloadsTools: boolean, existing: boolean) =>
    toolsPersistence(
      memory().stored,
      BUILT_TOOL_IDS,
      toolsHistory(downloadsTools, () => existing),
    ).load();

  it('starts a fresh F-Droid install with only the Metronome on (7f)', () => {
    expect(firstLoad(false, false)).toEqual(
      BUILT_TOOL_IDS.filter((toolId) => toolId !== TOOL_ID.metronome),
    );
  });

  it('starts a fresh GitHub install with every compiled tool on', () => {
    expect(firstLoad(true, false)).toEqual([]);
  });

  it('starts the same tools off on an existing install of either build', () => {
    expect(firstLoad(false, true)).toEqual(firstLoad(true, true));
  });

  it('keeps the switches an F-Droid install stored and starts a newly added tool off (7g)', () => {
    const { data, stored } = memory();
    for (const toolId of TOOL_IDS_BEFORE_SWITCH_TRACKING)
      data.set(toolEnabledKey(toolId), 'true');
    data.set(toolEnabledKey(TOOL_ID.stems), 'false');
    const off = toolsPersistence(
      stored,
      BUILT_TOOL_IDS,
      toolsHistory(false, () => true),
    ).load();
    expect(off).toContain(TOOL_ID.stems);
    expect(off).not.toContain(TOOL_ID.tuner);
    expect(off).not.toContain(TOOL_ID.metronome);
    expect(off).toContain(TOOL_ID.drone);
  });
});

describe('the fresh-install fact', () => {
  it('holds from the first launch of a fresh install onward', () => {
    const { stored } = memory();
    expect(toolsPersistence(stored, ROSTER, FRESH).freshInstall?.()).toBe(true);
    expect(toolsPersistence(stored, ROSTER, EXISTING).freshInstall?.()).toBe(
      true,
    );
  });

  it('does not hold for an install that ran before it was recorded', () => {
    const { stored } = memory();
    expect(toolsPersistence(stored, ROSTER, EXISTING).freshInstall?.()).toBe(
      false,
    );
  });
});
