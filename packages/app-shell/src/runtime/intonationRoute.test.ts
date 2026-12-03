/* eslint-disable @typescript-eslint/no-deprecated */
import { act, createElement, useState, type ComponentType } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TOOL_PAGE_ROUTE, TOOL_PARAM } from '../settings/settingsRoutes.ts';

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
const tools = vi.hoisted(() => ({ droneOn: false }));

vi.mock('expo-router', () => ({
  useRouter: () => router,
  useFocusEffect: () => undefined,
}));
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
vi.mock('@kitbag/core-state', () => ({
  useLastTool: () => () => undefined,
}));
vi.mock('@/home/registry', () => ({
  TOOL_ID: { intonation: 'intonation', drone: 'drone' },
  BUILT_TOOL_IDS: ['drone'],
}));
vi.mock('@/home/ToolGate', () => ({
  gated: (_id: string, route: ComponentType) => route,
}));
vi.mock('@/home/toolsOn', () => ({
  useToolOn: () => (id: string) => id === 'drone' && tools.droneOn,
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

function mount(): ReactTestRenderer {
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = create(createElement(IntonationRoute));
  });
  if (renderer === undefined) throw new Error('route did not mount');
  return renderer;
}

beforeEach(() => {
  vi.clearAllMocks();
  trainer.props = [];
  trainer.mounts = 0;
  tools.droneOn = false;
});

describe('Intonation trainer route', () => {
  it('offers to turn the built-in Drone on from its tool page', () => {
    mount();
    const props = trainer.props.at(-1);
    expect(props?.droneAbsence).toBe('switchedOff');
    act(() => {
      props?.onDroneAction?.();
    });
    expect(router.push).toHaveBeenCalledExactlyOnceWith({
      pathname: TOOL_PAGE_ROUTE,
      params: { [TOOL_PARAM]: 'drone' },
    });
  });

  it('opens the trainer afresh once the Drone is switched on', () => {
    const renderer = mount();
    tools.droneOn = true;
    act(() => {
      renderer.update(createElement(IntonationRoute));
    });
    expect(trainer.mounts).toBe(2);
  });
});
