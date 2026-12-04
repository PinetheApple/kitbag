/* eslint-disable @typescript-eslint/no-deprecated */
import { act, createElement, useState, type ComponentType } from 'react';
import { getToolsStore } from '@kitbag/core-state';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface TrainerProps {
  readonly droneAbsence?: string;
  readonly onDroneAction?: () => void;
}

const router = vi.hoisted(() => ({
  canGoBack: vi.fn(() => true),
  back: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
}));
const trainer = vi.hoisted(() => ({
  props: [] as TrainerProps[],
  mounts: 0,
}));

vi.mock('expo-router', () => ({
  useRouter: () => router,
  useFocusEffect: () => undefined,
}));
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
vi.mock('@kitbag/core-state', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  useLastTool: () => () => undefined,
}));
vi.mock('@/home/registry', () => ({
  TOOL_ID: { earTrainer: 'ear-trainer', drone: 'drone' },
  BUILT_TOOL_IDS: ['metronome', 'drone'],
  HOME_TOOLS: [],
}));
vi.mock('@/home/ToolGate', () => ({
  gated: (_id: string, route: ComponentType) => route,
}));

function Trainer(props: TrainerProps) {
  useState(() => {
    trainer.mounts++;
  });
  trainer.props.push(props);
  return null;
}

vi.mock('@/compiledTools', () => ({
  compiledTools: { earTrainer: { screens: { trainer: Trainer } } },
}));

const EarTrainerRoute = (await import('../app/ear-trainer.tsx')).default;
const { useDroneAbsent } = await import('./useTrainerDrone.ts');

let mounted: ReactTestRenderer | undefined;

function mount(): void {
  act(() => {
    mounted = create(createElement(EarTrainerRoute));
  });
}

afterEach(() => {
  act(() => {
    mounted?.unmount();
  });
  mounted = undefined;
});

beforeEach(() => {
  vi.clearAllMocks();
  trainer.props = [];
  trainer.mounts = 0;
  getToolsStore().getState().setOff(['drone']);
});

const absent = vi.hoisted(() => ({ seen: [] as unknown[] }));

function AbsentProbe() {
  absent.seen.push(useDroneAbsent());
  return null;
}

describe('the absent Drone a tool host reports', () => {
  it('offers to turn a switched-off Drone on, then reports it available', () => {
    absent.seen = [];
    act(() => {
      mounted = create(createElement(AbsentProbe));
    });
    const reported = absent.seen.at(-1) as
      { absence: string; onAction: () => void } | undefined;
    expect(reported?.absence).toBe('switchedOff');
    act(() => {
      reported?.onAction();
    });
    expect(getToolsStore().getState().off).not.toContain('drone');
    expect(absent.seen.at(-1)).toBeNull();
  });
});

describe('Ear trainer route', () => {
  it('turns the switched-off Drone on in place', () => {
    mount();
    const props = trainer.props.at(-1);
    expect(props?.droneAbsence).toBe('switchedOff');
    act(() => {
      props?.onDroneAction?.();
    });
    expect(getToolsStore().getState().off).not.toContain('drone');
    expect(router.push).not.toHaveBeenCalled();
    expect(trainer.mounts).toBe(2);
  });

  it('opens the trainer afresh once the Drone is switched on elsewhere', () => {
    mount();
    act(() => {
      getToolsStore().getState().setOff([]);
    });
    expect(trainer.mounts).toBe(2);
  });
});
