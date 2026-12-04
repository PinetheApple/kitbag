// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import {
  KB_TOOL_LIFECYCLE,
  type ToolCatalogue,
  type ToolLoadResult,
} from '@kitbag/core-native';
import type { ToolPlugin } from '@kitbag/core-plugin-api';
import { act, createElement, type ComponentType } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CompiledTools } from '@/compiledTools';
import { TOOL_ID } from '@/home/registry';
import {
  catalogueTool,
  installedManifest,
} from '@/settings/catalogueTool.test-helper';

const router = vi.hoisted(() => {
  const params: Record<string, string | string[]> = {};
  return { params, dismissTo: vi.fn<(href: string) => void>() };
});
const loader = vi.hoisted(() => ({
  loadTool:
    vi.fn<
      (id: string, options: { onCrash: (error: unknown) => void }) => unknown
    >(),
  endToolLoading: vi.fn<(id: string) => void>(),
}));

vi.mock('expo-router', () => ({
  useLocalSearchParams: () => router.params,
  useRouter: () => ({ dismissTo: router.dismissTo }),
  useFocusEffect: (effect: () => void) => {
    effect();
  },
  Redirect: (props: Record<string, unknown>) =>
    createElement('Redirect', props),
}));

vi.mock('@kitbag/core-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  loadTool: loader.loadTool,
  endToolLoading: loader.endToolLoading,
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
const SCALE = `${ROOT}/scale/[id]`;
const hydration = vi.hoisted(() => ({
  done: Promise.resolve(true),
}));
const HOST = { engine: {}, store: { hydrated: () => hydration.done } };
const SCREEN = 'ChordsScreen';
const SCALE_SCREEN = 'ScaleScreen';
const VERIFY_CODE = 'E_TOOL_SIGNATURE';
const COMPILED_ID = 'scales';
const COMPILED_ROOT = `/t/${COMPILED_ID}`;
const COMPILED_SCALE = `${COMPILED_ROOT}/scale/[id]`;

function screen(name: string) {
  return function Screen() {
    return createElement(name);
  };
}

const PLUGIN: ToolPlugin = {
  id: ID,
  name: 'Chords',
  icon: 'metronome',
  routes: [
    { path: ROOT, screen: screen(SCREEN) },
    { path: SCALE, screen: screen(SCALE_SCREEN) },
  ],
};

const COMPILED_ROUTES: ToolPlugin['routes'] = [
  { path: COMPILED_ROOT, screen: screen(SCREEN) },
  { path: COMPILED_SCALE, screen: screen(SCALE_SCREEN) },
];

function catalogueWith(
  ...tools: ReturnType<typeof catalogueTool>[]
): ToolCatalogue {
  return {
    hostVersionName: null,
    indexProblem: null,
    highWaterProblem: null,
    tools,
  };
}

function installed(id = ID, routes = [ROOT, SCALE]) {
  return catalogueTool(id, {
    installedVersion: '1.0.0',
    installedManifest: installedManifest({ routes }),
  });
}

let state: typeof import('@kitbag/core-state');
let Route: ComponentType;
let renderer: ReactTestRenderer | undefined;

async function open(
  tool: string,
  path?: string[],
  registered: readonly ToolPlugin[] = [],
): Promise<ReactTestRenderer> {
  router.params = path === undefined ? { tool } : { tool, path };
  const { CompiledToolsContext } = await import('./compiledToolsContext.ts');
  const tools = { hostOf: () => HOST, registered } as unknown as CompiledTools;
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
  if (renderer === undefined) throw new Error('route did not mount');
  return renderer;
}

function shown(): unknown {
  return renderer?.toJSON() ?? null;
}

function loads(result: ToolLoadResult = { ok: true, plugin: PLUGIN }) {
  loader.loadTool.mockResolvedValue(result);
}

beforeEach(async () => {
  vi.resetModules();
  router.dismissTo.mockClear();
  loader.loadTool.mockReset();
  loader.endToolLoading.mockReset();
  loads();
  state = await import('@kitbag/core-state');
  state
    .getToolInstallStore()
    .setState({ catalogue: catalogueWith(installed()) });
  state.getToolsStore().setState({ off: [] });
  ({ default: Route } = await import('@/app/t/[tool]/index'));
});

afterEach(() => {
  act(() => {
    renderer?.unmount();
  });
  renderer = undefined;
  hydration.done = Promise.resolve(true);
});

describe('the downloaded-tool route', () => {
  it("opens the tool's page for a tool the user had that is not installed", async () => {
    state
      .getToolInstallStore()
      .setState({ catalogue: catalogueWith(catalogueTool(ID)), data: {} });
    state.getToolsStore().setState({ storedSwitch: () => true });

    await open(ID);

    expect(shown()).toMatchObject({
      type: 'Redirect',
      props: { href: { pathname: '/settings/tools/[id]', params: { id: ID } } },
    });
    expect(router.dismissTo).not.toHaveBeenCalled();
  });

  it('goes Home for a tool the user never had', async () => {
    state
      .getToolInstallStore()
      .setState({ catalogue: catalogueWith(catalogueTool(ID)), data: {} });

    await open(ID);

    expect(router.dismissTo).toHaveBeenCalled();
  });

  it('loads the tool through the host module list and mounts its root screen', async () => {
    await open(ID);

    expect(shown()).toMatchObject({ type: SCREEN });
    const { hostModule } = await import('./hostModules.ts');
    expect(loader.loadTool).toHaveBeenCalledExactlyOnceWith(ID, {
      host: HOST,
      modules: hostModule,
      onCrash: expect.any(Function) as unknown,
    });
    expect(router.dismissTo).not.toHaveBeenCalled();
  });

  it('mounts the screen whose [param] route matches the path', async () => {
    await open(ID, ['scale', 'c-major']);
    expect(shown()).toMatchObject({ type: SCALE_SCREEN });
  });

  it('loads again on a later open after verification failed', async () => {
    const { ToolLoadError, TOOL_LOAD_STAGE } =
      await import('@kitbag/core-native');
    loads({
      ok: false,
      error: new ToolLoadError(ID, TOOL_LOAD_STAGE.verify, VERIFY_CODE),
    });
    await open(ID);
    expect(shown()).toMatchObject({ type: 'ToolFailureScreen' });
    act(() => {
      renderer?.unmount();
    });
    loads();

    await open(ID, ['scale', 'd-minor']);

    expect(shown()).toMatchObject({ type: SCALE_SCREEN });
    expect(loader.loadTool).toHaveBeenCalledTimes(2);
  });

  it('renders nothing while the tool loads', async () => {
    loader.loadTool.mockReturnValue(new Promise(() => undefined));
    await open(ID);
    expect(shown()).toBeNull();
    expect(router.dismissTo).not.toHaveBeenCalled();
  });

  it('does not mount or load a switched-off tool, and goes Home', async () => {
    state.getToolsStore().setState({ off: [ID] });
    await open(ID);

    expect(shown()).toBeNull();
    expect(loader.loadTool).not.toHaveBeenCalled();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('sends a switched-off tool Home before the catalogue is read', async () => {
    const refresh = vi.fn(() => new Promise<boolean>(() => undefined));
    state.getToolInstallStore().setState({ catalogue: null, refresh });
    state.getToolsStore().setState({ off: [ID] });
    await open(ID);

    expect(loader.loadTool).not.toHaveBeenCalled();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it.each([
    ['a tool that is not installed', 'not-a-tool', undefined],
    ['a compiled-in tool', TOOL_ID.tuner, undefined],
  ])('sends %s Home without loading it', async (_, tool, path) => {
    await open(tool, path);

    expect(loader.loadTool).not.toHaveBeenCalled();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('sends an unknown path Home', async () => {
    await open(ID, ['chord', 'c']);
    expect(shown()).toBeNull();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it("sends Home when the plugin declares a route its manifest doesn't", async () => {
    state
      .getToolInstallStore()
      .setState({ catalogue: catalogueWith(installed(ID, [ROOT])) });
    await open(ID);

    expect(shown()).toBeNull();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('sends a failed load Home', async () => {
    const { ToolLoadError, TOOL_LOAD_CODE, TOOL_LOAD_STAGE } =
      await import('@kitbag/core-native');
    loads({
      ok: false,
      error: new ToolLoadError(
        ID,
        TOOL_LOAD_STAGE.register,
        TOOL_LOAD_CODE.notRegistered,
      ),
    });
    await open(ID);

    expect(shown()).toBeNull();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it.each([
    ['routes that are not an array', { path: ROOT, screen: screen(SCREEN) }],
    ['a path that is not a string', [{ path: 1, screen: screen(SCREEN) }]],
    ['a screen that is not a function', [{ path: ROOT, screen: SCREEN }]],
  ])('sends a plugin with %s Home', async (_, routes) => {
    loads({ ok: true, plugin: { ...PLUGIN, routes } as unknown as ToolPlugin });
    await open(ID);

    expect(shown()).toBeNull();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it("keeps the tool's Home subtext only once its stores have hydrated", async () => {
    const SUMMARY = 'Name notes and chords by degree';
    const LAST_SESSION = 'A major · 0% last time';
    const store = state.createToolStore({ text: SUMMARY });
    let hydrate: (read: boolean) => void = () => undefined;
    hydration.done = new Promise<boolean>((resolve) => {
      hydrate = resolve;
    });
    state.getToolSubtextStore().getState().remember(ID, LAST_SESSION);
    loads({
      ok: true,
      plugin: { ...PLUGIN, useHomeSubtext: () => store((s) => s.text) },
    });
    await open(ID);
    const cached = () => state.getToolSubtextStore().getState().subtexts[ID];
    expect(cached()).toBe(LAST_SESSION);

    await act(async () => {
      store.setState({ text: LAST_SESSION.replace('0%', '50%') });
      hydrate(true);
      await hydration.done;
    });
    expect(cached()).toBe(LAST_SESSION.replace('0%', '50%'));
  });

  it('keeps the earlier subtext when a store of the tool could not be read', async () => {
    hydration.done = Promise.resolve(false);
    state.getToolSubtextStore().getState().remember(ID, 'A major');
    loads({ ok: true, plugin: { ...PLUGIN, useHomeSubtext: () => 'Summary' } });
    await open(ID);

    expect(state.getToolSubtextStore().getState().subtexts).toEqual({
      [ID]: 'A major',
    });
  });

  it('forgets the kept subtext when the hydrated tool contributes none', async () => {
    state.getToolSubtextStore().getState().remember(ID, 'A major');
    loads({ ok: true, plugin: { ...PLUGIN, useHomeSubtext: () => undefined } });
    await open(ID);

    expect(state.getToolSubtextStore().getState().subtexts).toEqual({});
  });

  it("keeps the tool's Home subtext for Home while its screen is mounted", async () => {
    const subtext = 'C major · 80% last time';
    loads({ ok: true, plugin: { ...PLUGIN, useHomeSubtext: () => subtext } });
    await open(ID);

    expect(state.getToolSubtextStore().getState().subtexts).toEqual({
      [ID]: subtext,
    });
  });

  it('ends the loading mark once the screen has mounted', async () => {
    await open(ID);

    expect(loader.endToolLoading).toHaveBeenCalledWith(ID);
  });

  it('marks the tool used once its screen has mounted, for Continue', async () => {
    await open(ID);

    expect(state.getLastToolStore().getState().toolId).toBe(ID);
  });

  it('remembers its name, icon and route for a Continue before the list is read', async () => {
    await open(ID);

    expect(state.getLastToolStore().getState().tile).toEqual({
      name: 'Practice recorder',
      icon: 'mic',
      route: '/t/recorder',
    });
  });

  it('does not make a metronome extra, which has no Home tile, the tool to continue', async () => {
    const extra = catalogueTool(ID, {
      installedVersion: '1.0.0',
      installedManifest: installedManifest({
        routes: [ROOT, SCALE],
        homeTile: null,
      }),
    });
    state.getToolInstallStore().setState({ catalogue: catalogueWith(extra) });
    await open(ID);

    expect(shown()).toMatchObject({ type: SCREEN });
    expect(state.getLastToolStore().getState().toolId).toBeUndefined();
  });

  it('does not mark a tool used when its route sends Home', async () => {
    await open(ID, ['chord', 'c']);

    expect(state.getLastToolStore().getState().toolId).toBeUndefined();
  });

  it('ends the loading mark when nothing is shown', async () => {
    await open(ID, ['chord', 'c']);

    expect(loader.endToolLoading).toHaveBeenCalledWith(ID);
  });

  it('ends the loading mark after a failed load', async () => {
    const { ToolLoadError, TOOL_LOAD_CODE, TOOL_LOAD_STAGE } =
      await import('@kitbag/core-native');
    loads({
      ok: false,
      error: new ToolLoadError(
        ID,
        TOOL_LOAD_STAGE.register,
        TOOL_LOAD_CODE.notRegistered,
      ),
    });
    await open(ID);

    expect(loader.endToolLoading).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('ends the loading mark of a load that lands after the route has gone', async () => {
    let land: (result: ToolLoadResult) => void = () => undefined;
    loader.loadTool.mockReturnValue(
      new Promise((resolve) => {
        land = resolve;
      }),
    );
    await open(ID);
    act(() => {
      renderer?.unmount();
    });

    await act(async () => {
      land({ ok: true, plugin: PLUGIN });
      await Promise.resolve();
    });

    expect(loader.endToolLoading).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('stops a tool on its first crash while loading', async () => {
    const { ToolLoadError, TOOL_LOAD_STAGE } =
      await import('@kitbag/core-native');
    loader.loadTool.mockReturnValue(new Promise(() => undefined));
    await open(ID);
    const options = loader.loadTool.mock.calls[0]?.[1];
    const quiet = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    act(() => {
      options?.onCrash(
        new ToolLoadError(ID, TOOL_LOAD_STAGE.eval, VERIFY_CODE),
      );
    });

    quiet.mockRestore();
    expect(state.getToolBreakerStore().getState().stopped).toEqual([ID]);
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('does not load a tool the breaker stopped, and goes Home', async () => {
    state.getToolBreakerStore().getState().loadCrashed(ID);
    await open(ID);

    expect(shown()).toBeNull();
    expect(loader.loadTool).not.toHaveBeenCalled();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('does not load a tool its lifecycle stopped, and goes Home', async () => {
    state.getToolInstallStore().setState({
      catalogue: catalogueWith({
        ...installed(),
        lifecycle: KB_TOOL_LIFECYCLE.stopped,
      }),
    });
    await open(ID);

    expect(shown()).toBeNull();
    expect(loader.loadTool).not.toHaveBeenCalled();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('reads the catalogue when it has not been read, and goes Home if it cannot', async () => {
    const refresh = vi.fn(() => Promise.resolve(false));
    state.getToolInstallStore().setState({ catalogue: null, refresh });
    await open(ID);

    expect(refresh).toHaveBeenCalledOnce();
    expect(loader.loadTool).not.toHaveBeenCalled();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });
});

describe('a compiled-in tool on its own /t/ route', () => {
  const COMPILED = { ...PLUGIN, id: COMPILED_ID, routes: COMPILED_ROUTES };
  const neverRead = vi.fn(() => new Promise<boolean>(() => undefined));

  beforeEach(() => {
    neverRead.mockClear();
    state
      .getToolInstallStore()
      .setState({ catalogue: null, refresh: neverRead });
  });

  it('mounts its root screen without reading the catalogue or loading', async () => {
    await open(COMPILED_ID, undefined, [COMPILED]);

    expect(shown()).toMatchObject({ type: SCREEN });
    expect(neverRead).not.toHaveBeenCalled();
    expect(loader.loadTool).not.toHaveBeenCalled();
    expect(router.dismissTo).not.toHaveBeenCalled();
  });

  it('mounts the screen whose [param] route matches the path', async () => {
    await open(COMPILED_ID, ['scale', 'c-major'], [COMPILED]);
    expect(shown()).toMatchObject({ type: SCALE_SCREEN });
  });

  it('marks it used for Continue', async () => {
    await open(COMPILED_ID, undefined, [COMPILED]);
    expect(state.getLastToolStore().getState().toolId).toBe(COMPILED_ID);
  });

  it('sends an unknown path Home without marking it used', async () => {
    await open(COMPILED_ID, ['chord', 'c'], [COMPILED]);

    expect(shown()).toBeNull();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
    expect(state.getLastToolStore().getState().toolId).toBeUndefined();
  });

  it('sends it Home without mounting it while it is switched off', async () => {
    state.getToolsStore().setState({ off: [COMPILED_ID] });
    await open(COMPILED_ID, undefined, [COMPILED]);

    expect(shown()).toBeNull();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
    expect(state.getLastToolStore().getState().toolId).toBeUndefined();
  });

  it('serves the compiled copy over an installed one of the same id', async () => {
    state
      .getToolInstallStore()
      .setState({ catalogue: catalogueWith(installed(COMPILED_ID)) });
    await open(COMPILED_ID, undefined, [COMPILED]);

    expect(shown()).toMatchObject({ type: SCREEN });
    expect(loader.loadTool).not.toHaveBeenCalled();
  });
});
