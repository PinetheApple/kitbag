// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import {
  KB_EVAL_VERIFIED_TOOL_KEY,
  type ToolCatalogue,
} from '@kitbag/core-native';
import { act, createElement, type ComponentType } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CompiledTools } from '@/compiledTools';
import {
  catalogueTool,
  installedManifest,
} from '@/settings/catalogueTool.test-helper';

const router = vi.hoisted(() => {
  const params: Record<string, string> = {};
  return { params, dismissTo: vi.fn<(href: string) => void>() };
});
const native = vi.hoisted(() => ({
  verifyInstalled: vi.fn(() => Promise.resolve()),
  endToolLoading: vi.fn<(id: string) => void>(),
}));
const evalTool = vi.hoisted(() => vi.fn<(id: string) => unknown>());

vi.mock('expo-router', () => ({
  useLocalSearchParams: () => router.params,
  useRouter: () => ({ dismissTo: router.dismissTo }),
  useFocusEffect: (effect: () => void) => {
    effect();
  },
}));

vi.mock('react-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  TurboModuleRegistry: { getEnforcing: () => native },
}));

vi.mock('./ToolFailureScreen.tsx', async () => {
  const { createElement: h } = await import('react');
  return {
    ToolFailureScreen: (props: Record<string, unknown>) =>
      h('ToolFailureScreen', props),
  };
});

const ID = 'chords';
const ROOT = `/t/${ID}`;
const HOST = { engine: {}, store: {} };

function catalogue(): ToolCatalogue {
  return {
    hostVersionName: null,
    indexProblem: null,
    highWaterProblem: null,
    tools: [
      catalogueTool(ID, {
        installedVersion: '1.0.0',
        installedManifest: installedManifest({ routes: [ROOT] }),
      }),
    ],
  };
}

let state: typeof import('@kitbag/core-state');
let Route: ComponentType;
let renderer: ReactTestRenderer | undefined;

async function open(): Promise<void> {
  router.params = { tool: ID };
  const { CompiledToolsContext } = await import('./compiledToolsContext.ts');
  const tools = {
    hostOf: () => HOST,
    registered: [],
  } as unknown as CompiledTools;
  await act(async () => {
    renderer = create(
      createElement(
        CompiledToolsContext.Provider,
        { value: tools },
        createElement(Route),
      ),
    );
    await Promise.resolve();
  });
}

function close(): void {
  act(() => {
    renderer?.unmount();
  });
  renderer = undefined;
}

beforeEach(async () => {
  vi.resetModules();
  router.dismissTo.mockClear();
  native.verifyInstalled.mockClear();
  evalTool.mockReset().mockImplementation(() => {
    throw new Error('bundle crashed');
  });
  Reflect.set(globalThis, KB_EVAL_VERIFIED_TOOL_KEY, evalTool);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  state = await import('@kitbag/core-state');
  state.getToolInstallStore().setState({ catalogue: catalogue() });
  state.getToolsStore().setState({ off: [] });
  ({ default: Route } = await import('@/app/t/[tool]/index'));
});

afterEach(() => {
  close();
  Reflect.deleteProperty(globalThis, KB_EVAL_VERIFIED_TOOL_KEY);
  vi.restoreAllMocks();
});

describe('a tool that crashes while loading', () => {
  it('is stopped for the session, so a second open goes Home without loading', async () => {
    await open();
    close();
    router.dismissTo.mockClear();

    await open();

    expect(state.getToolBreakerStore().getState().stopped).toEqual([ID]);
    expect(router.dismissTo).toHaveBeenCalledWith('/');
    expect(native.verifyInstalled).toHaveBeenCalledOnce();
    expect(evalTool).toHaveBeenCalledOnce();
  });
});
