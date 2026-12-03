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
  TOOL_ID: { intonation: 'intonation', drone: 'drone' },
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
  compiledTools: { intonation: { screens: { trainer: Trainer } } },
}));

const IntonationRoute = (await import('../app/intonation.tsx')).default;

let mounted: ReactTestRenderer | undefined;

function mount(): void {
  act(() => {
    mounted = create(createElement(IntonationRoute));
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

describe('Intonation trainer route', () => {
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
