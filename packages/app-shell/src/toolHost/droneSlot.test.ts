import type { ToolDrone } from '@kitbag/core-plugin-api';
import { getToolsStore } from '@kitbag/core-state';
import { afterEach, describe, expect, it } from 'vitest';

import { attachDrone, clearDrone, provideDrone } from './droneSlot.ts';

const DRONE_TOOL = 'drone';
const ROOT_MIDI = 57;

const drone: ToolDrone = {
  Sheet: () => null,
  actions: {
    play: () => undefined,
    stop: () => undefined,
    setRoot: () => undefined,
  },
  useOn: () => false,
  useRootMidi: () => ROOT_MIDI,
  useVoicing: () => 'Root',
  useSummary: () => 'A',
};

function assembledHost() {
  return attachDrone({ name: 'host' });
}

afterEach(() => {
  clearDrone();
  getToolsStore().getState().setOff([]);
});

describe('host.drone', () => {
  it('is undefined while no tool provides a drone', () => {
    expect(assembledHost().drone).toBeUndefined();
  });

  it('is the provided drone once the Drone tool registers', () => {
    const host = assembledHost();
    provideDrone(DRONE_TOOL, drone);
    expect(host.drone).toBe(drone);
  });

  it('is undefined while the Drone tool is switched off', () => {
    const host = assembledHost();
    provideDrone(DRONE_TOOL, drone);
    getToolsStore().getState().setOff([DRONE_TOOL]);
    expect(host.drone).toBeUndefined();
    getToolsStore().getState().setOff([]);
    expect(host.drone).toBe(drone);
  });

  it('is undefined again once the drone is cleared', () => {
    const host = assembledHost();
    provideDrone(DRONE_TOOL, drone);
    clearDrone();
    expect(host.drone).toBeUndefined();
  });
});
