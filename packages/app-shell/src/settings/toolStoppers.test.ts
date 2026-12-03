import { createToolSwitchesStore } from '@kitbag/core-state';
import { describe, expect, it, vi } from 'vitest';

import { TOOL_ID } from '../home/registry.ts';
import { stopWhenSwitchedOff, toolStoppers } from './toolStoppers.ts';

function fakeTools(
  running: boolean,
  stemSetId: number | null,
  songId: number | null = null,
  lock?: object,
  droneOn = false,
) {
  const release = vi.fn();
  const close = vi.fn();
  const closeSong = vi.fn();
  const unlock = vi.fn();
  const stopClick = vi.fn();
  const stopDrone = vi.fn();
  const stoppers = toolStoppers({
    metronome: { active: () => running, release },
    stemPlayer: { getState: () => ({ setId: stemSetId, close }) },
    songPlayer: { getState: () => ({ songId, close: closeSong }) },
    playAlong: { getState: () => ({ lock, unlock, stopClick }) },
    drone: { active: () => droneOn, stop: stopDrone },
  });
  return {
    stoppers,
    release,
    close,
    closeSong,
    unlock,
    stopClick,
    stopDrone,
  };
}

describe('toolStoppers', () => {
  it('stops a playing metronome and drops its notification', () => {
    const { stoppers, release } = fakeTools(true, null);
    stoppers[TOOL_ID.metronome]?.();
    expect(release).toHaveBeenCalledOnce();
  });

  it('leaves an idle metronome alone', () => {
    const { stoppers, release } = fakeTools(false, null);
    stoppers[TOOL_ID.metronome]?.();
    expect(release).not.toHaveBeenCalled();
  });

  it('closes an open stem song, which stops it and hides its notification', () => {
    const { stoppers, close } = fakeTools(false, 7);
    stoppers[TOOL_ID.stems]?.();
    expect(close).toHaveBeenCalledOnce();
  });

  it('does nothing when no stem song is open', () => {
    const { stoppers, close } = fakeTools(false, null);
    stoppers[TOOL_ID.stems]?.();
    expect(close).not.toHaveBeenCalled();
  });

  it('closes an open song when the library goes off', () => {
    const { stoppers, closeSong } = fakeTools(false, null, 3);
    stoppers[TOOL_ID.library]?.();
    expect(closeSong).toHaveBeenCalledOnce();
  });

  it('does nothing when no song is open', () => {
    const { stoppers, closeSong } = fakeTools(false, null);
    stoppers[TOOL_ID.library]?.();
    expect(closeSong).not.toHaveBeenCalled();
  });

  it('unlocks a following Play along and stops its click', () => {
    const { stoppers, unlock, stopClick } = fakeTools(false, null, null, {});
    stoppers[TOOL_ID.sync]?.();
    expect(unlock).toHaveBeenCalledOnce();
    expect(stopClick).toHaveBeenCalledOnce();
  });

  it('stops a sounding drone', () => {
    const { stoppers, stopDrone } = fakeTools(
      false,
      null,
      null,
      undefined,
      true,
    );
    stoppers[TOOL_ID.drone]?.();
    expect(stopDrone).toHaveBeenCalledOnce();
  });

  it('leaves a silent drone alone', () => {
    const { stoppers, stopDrone } = fakeTools(false, null);
    stoppers[TOOL_ID.drone]?.();
    expect(stopDrone).not.toHaveBeenCalled();
  });

  it('stops a click-alone Play along without unlocking', () => {
    const { stoppers, unlock, stopClick } = fakeTools(false, null);
    stoppers[TOOL_ID.sync]?.();
    expect(unlock).not.toHaveBeenCalled();
    expect(stopClick).toHaveBeenCalledOnce();
  });
});

describe('stopWhenSwitchedOff', () => {
  it('stops only the tool that was just switched off', () => {
    const store = createToolSwitchesStore();
    const metronome = vi.fn();
    const stems = vi.fn();
    stopWhenSwitchedOff(store, {
      [TOOL_ID.metronome]: metronome,
      [TOOL_ID.stems]: stems,
    });
    store.getState().setOff([TOOL_ID.metronome]);
    store.getState().setOff([TOOL_ID.metronome, TOOL_ID.tuner]);
    expect(metronome).toHaveBeenCalledOnce();
    expect(stems).not.toHaveBeenCalled();
  });
});
