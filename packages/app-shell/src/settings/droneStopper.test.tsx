import { createToolSwitchesStore } from '@kitbag/core-state';
import { register } from '@kitbag/tool-drone';
import {
  CONSTANTS,
  fakeHost,
} from '@kitbag/tool-drone/src/testing/fakeHost.test-helper.ts';
import { describe, expect, it, vi } from 'vitest';

import { TOOL_ID } from '@/home/registry';

import { stopWhenSwitchedOff, toolStoppers } from './toolStoppers.ts';

const DRONE_VOICE = CONSTANTS.voices.drone;

function idle() {
  return { getState: () => ({ setId: null, songId: null, close: vi.fn() }) };
}

function wired() {
  const fake = fakeHost();
  const plugin = register(fake.host);
  const switches = createToolSwitchesStore();
  stopWhenSwitchedOff(
    switches,
    toolStoppers({
      metronome: { active: () => false, release: vi.fn() },
      stemPlayer: idle(),
      songPlayer: idle(),
      playAlong: {
        getState: () => ({
          lock: undefined,
          unlock: vi.fn(),
          stopClick: vi.fn(),
        }),
      },
      drone: { active: plugin.isOn, stop: plugin.drone.actions.stop },
    }),
  );
  const switchOff = async () => {
    switches.getState().setOff([TOOL_ID.drone]);
    await fake.settle();
  };
  return { fake, plugin, switchOff };
}

describe('switching the Drone off', () => {
  it('stops a sounding drone', async () => {
    const { fake, plugin, switchOff } = wired();
    plugin.drone.actions.play();
    await fake.settle();
    await switchOff();
    expect(fake.calls.at(-1)).toEqual(['stop', DRONE_VOICE]);
  });

  it('sends nothing to a silent drone', async () => {
    const { fake, switchOff } = wired();
    await switchOff();
    expect(fake.calls).toEqual([]);
  });
});
