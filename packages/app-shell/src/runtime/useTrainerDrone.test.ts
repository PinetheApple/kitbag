/* eslint-disable @typescript-eslint/no-deprecated */
import type { DroneAbsent } from '@kitbag/core-plugin-api';
import { getToolsStore } from '@kitbag/core-state';
import { act, createElement, useState } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  useDroneAbsent,
  useTrainerDrone,
  type TrainerDroneWiring,
} from './useTrainerDrone.ts';

const router = vi.hoisted(() => ({
  canGoBack: vi.fn(() => true),
  back: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
}));
const child = vi.hoisted(() => ({
  wiring: [] as TrainerDroneWiring[],
  mounts: 0,
}));

vi.mock('expo-router', () => ({
  useRouter: () => router,
  useFocusEffect: () => undefined,
}));
vi.mock('@/home/registry', () => ({
  TOOL_ID: { drone: 'drone' },
  BUILT_TOOL_IDS: ['metronome', 'drone'],
  HOME_TOOLS: [],
}));

function Child() {
  useState(() => {
    child.mounts++;
  });
  return null;
}

function Probe() {
  const wiring = useTrainerDrone();
  child.wiring.push(wiring);
  return createElement(Child, { key: wiring.key });
}

const reported: (DroneAbsent | null)[] = [];

function AbsentProbe() {
  reported.push(useDroneAbsent());
  return null;
}

let mounted: ReactTestRenderer | undefined;

function mount(): void {
  act(() => {
    mounted = create(createElement(Probe));
  });
}

function latest(): TrainerDroneWiring {
  const wiring = child.wiring.at(-1);
  if (wiring === undefined) throw new Error('not rendered');
  return wiring;
}

afterEach(() => {
  act(() => {
    mounted?.unmount();
  });
  mounted = undefined;
});

beforeEach(() => {
  vi.clearAllMocks();
  child.wiring = [];
  child.mounts = 0;
  reported.length = 0;
  getToolsStore().getState().setOff(['drone']);
});

describe('useTrainerDrone', () => {
  it('reports a built Drone that is off as switched off', () => {
    mount();
    expect(latest().droneAbsence).toBe('switchedOff');
  });

  it('remounts the trainer when the Drone is switched', () => {
    mount();
    act(() => {
      getToolsStore().getState().setOff([]);
    });
    expect(child.mounts).toBe(2);
    act(() => {
      getToolsStore().getState().setOff(['drone']);
    });
    expect(child.mounts).toBe(3);
  });

  it('switches the Drone on in place without navigating', () => {
    mount();
    act(() => {
      latest().onDroneAction();
    });
    expect(getToolsStore().getState().off).not.toContain('drone');
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
    expect(child.mounts).toBe(2);
  });
});

describe('useDroneAbsent', () => {
  it('offers to turn a switched-off Drone on, then reports it available', () => {
    act(() => {
      mounted = create(createElement(AbsentProbe));
    });
    const absent = reported.at(-1);
    expect(absent?.absence).toBe('switchedOff');
    act(() => {
      absent?.onAction();
    });
    expect(getToolsStore().getState().off).not.toContain('drone');
    expect(reported.at(-1)).toBeNull();
  });
});
