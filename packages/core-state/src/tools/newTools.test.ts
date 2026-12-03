import { describe, expect, it, vi } from 'vitest';

import { newToolsOff, type ToolsHistory } from './newTools.ts';

const KNOWN = ['metronome', 'tuner', 'stems'];
const BUILT = [...KNOWN, 'drone'];

function history(existing: boolean): ToolsHistory {
  return { builtBeforeTracking: KNOWN, existingInstall: vi.fn(() => existing) };
}

describe('newToolsOff', () => {
  it('starts every built tool on in a fresh install', () => {
    expect(newToolsOff(BUILT, [], history(false))).toEqual([]);
  });

  it('starts a tool the install never had off, leaving the ones it had', () => {
    expect(newToolsOff(BUILT, [], history(true))).toEqual(['drone']);
  });

  it('starts a tool added by a later update off', () => {
    expect(newToolsOff(BUILT, KNOWN, history(false))).toEqual(['drone']);
  });

  it('starts only the tools named to start on in a fresh install', () => {
    const fresh = { ...history(false), startsOn: ['metronome'] };
    expect(newToolsOff(BUILT, [], fresh)).toEqual(['tuner', 'stems', 'drone']);
  });

  it('ignores the fresh-install tools once the install ran before', () => {
    const existing = { ...history(true), startsOn: ['metronome'] };
    expect(newToolsOff(BUILT, [], existing)).toEqual(['drone']);
  });

  it('changes nothing once every built tool has a stored switch', () => {
    const existing = history(true);
    expect(newToolsOff(BUILT, BUILT, existing)).toEqual([]);
    expect(existing.existingInstall).not.toHaveBeenCalled();
  });
});
