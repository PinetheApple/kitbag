// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import {
  KB_TOOL_LIFECYCLE,
  KB_TOOL_REJECTION,
  TOOL_LOAD_CODE,
  type ToolCatalogue,
  type ToolCatalogueTool,
  type ToolLoadResult,
} from '@kitbag/core-native';
import type { PluginScreen, ToolPlugin } from '@kitbag/core-plugin-api';
import { act, createElement, type ComponentType, type ReactNode } from 'react';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CompiledTools } from '@/compiledTools';
import {
  catalogueTool,
  installedManifest,
} from '@/settings/catalogueTool.test-helper';

type Props = Record<string, unknown> & { readonly children?: ReactNode };

const router = vi.hoisted(() => {
  const params: Record<string, string> = {};
  return {
    params,
    history: true,
    dismissTo: vi.fn<(href: string) => void>(),
    back: vi.fn<() => void>(),
    replace: vi.fn<(href: string) => void>(),
    push: vi.fn<(href: unknown) => void>(),
  };
});
const loader = vi.hoisted(() => ({
  loadTool: vi.fn<(id: string) => Promise<unknown>>(),
  endToolLoading: vi.fn<(id: string) => void>(),
}));

vi.mock('expo-router', () => ({
  useLocalSearchParams: () => router.params,
  useRouter: () => ({
    dismissTo: router.dismissTo,
    back: router.back,
    replace: router.replace,
    push: router.push,
    canGoBack: () => router.history,
  }),
  useFocusEffect: (effect: () => void) => {
    effect();
  },
}));

vi.mock('@kitbag/core-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  loadTool: loader.loadTool,
  endToolLoading: loader.endToolLoading,
}));

vi.mock('@kitbag/core-design', async (original) => {
  const { createElement: h } = await import('react');
  const host = (name: string) => (props: Props) => h(name, props);
  return {
    ...(await original<Record<string, unknown>>()),
    Badge: host('Badge'),
    Button: host('Button'),
    Card: host('Card'),
    EditGroup: host('EditGroup'),
    EditRow: host('EditRow'),
    EditValue: host('EditValue'),
    RowIcon: host('RowIcon'),
    SectionHeader: host('SectionHeader'),
    createThemedStyles: () => () => ({}),
  };
});

vi.mock('@/settings/SettingsFrame', async () => {
  const { createElement: h } = await import('react');
  return {
    SettingsFrame: (props: Props) =>
      h(
        'SettingsFrame',
        { title: props.title, onBack: props.onBack },
        props.children,
        props.overlay as ReactNode,
      ),
  };
});

const ID = 'chords';
const NAME = 'Chords';
const ROOT = `/t/${ID}`;
const VERSION = '1.0.2';
const HOST_VERSION = '0.32.0';
const SCREEN = 'ChordsScreen';
const TOOL_PAGE = { pathname: '/settings/tools/[id]', params: { id: ID } };

let renders = 0;

function Broken(): never {
  renders += 1;
  throw new Error('render failed');
}

function Working() {
  renders += 1;
  return createElement(SCREEN);
}

function plugin(screen: PluginScreen): ToolPlugin {
  return {
    id: ID,
    name: NAME,
    icon: 'sound',
    routes: [{ path: ROOT, screen }],
  };
}

function catalogue(overrides: Partial<ToolCatalogueTool> = {}): ToolCatalogue {
  return {
    hostVersionName: HOST_VERSION,
    indexProblem: null,
    highWaterProblem: null,
    tools: [
      catalogueTool(ID, {
        installedVersion: VERSION,
        installedManifest: installedManifest({ name: NAME, routes: [ROOT] }),
        ...overrides,
      }),
    ],
  };
}

let state: typeof import('@kitbag/core-state');
let Route: ComponentType;
let renderer: ReactTestRenderer | undefined;

async function open(
  registered: readonly ToolPlugin[] = [],
): Promise<ReactTestInstance> {
  router.params = { tool: ID };
  const { CompiledToolsContext } = await import('./compiledToolsContext.ts');
  const host = { engine: {}, store: {} };
  const tools = { hostOf: () => host, registered } as unknown as CompiledTools;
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
  return renderer.root;
}

function leave(): void {
  act(() => {
    renderer?.unmount();
  });
  renderer = undefined;
}

function isHost(node: ReactTestInstance, name: string): boolean {
  return (node.type as unknown) === name;
}

function card(root: ReactTestInstance): { tone: unknown; title: unknown } {
  const found = root.find((node) => isHost(node, 'Card'));
  return { tone: found.props.emphasis, title: found.props.statusLabel };
}

function buttons(root: ReactTestInstance): unknown[] {
  return root
    .findAll((node) => isHost(node, 'Button'))
    .map((node) => node.props.label as unknown);
}

function press(root: ReactTestInstance, label: string): void {
  const button = root.find(
    (node) => isHost(node, 'Button') && node.props.label === label,
  );
  act(() => {
    (button.props.onPress as () => void)();
  });
}

function loads(result: ToolLoadResult): void {
  loader.loadTool.mockResolvedValue(result);
}

async function failsVerify(code: string): Promise<void> {
  const { ToolLoadError, TOOL_LOAD_STAGE } =
    await import('@kitbag/core-native');
  loads({
    ok: false,
    error: new ToolLoadError(ID, TOOL_LOAD_STAGE.verify, code),
  });
}

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  renders = 0;
  router.history = true;
  loads({ ok: true, plugin: plugin(Broken) });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  state = await import('@kitbag/core-state');
  state.getToolInstallStore().setState({ catalogue: catalogue() });
  state.getToolsStore().setState({ off: [] });
  ({ default: Route } = await import('@/app/t/[tool]/index'));
});

afterEach(() => {
  leave();
  vi.restoreAllMocks();
});

describe('a downloaded tool that throws while drawing', () => {
  it('shows that it stopped working, with Back and Turn off', async () => {
    const root = await open();

    expect(card(root)).toEqual({
      tone: 'danger',
      title: 'Chords stopped working',
    });
    expect(buttons(root)).toEqual(['Back', 'Turn off Chords']);
    expect(router.dismissTo).not.toHaveBeenCalled();
  });

  it('ends the loading mark without counting the load as settled', async () => {
    state.getToolBreakerStore().setState({ diedLoading: [ID] });
    await open();

    expect(loader.endToolLoading).toHaveBeenCalledExactlyOnceWith(ID);
    expect(state.getToolBreakerStore().getState().diedLoading).toEqual([ID]);
  });

  it('is stopped for the session once its screen is left', async () => {
    await open();
    expect(state.getToolBreakerStore().getState().stopped).toEqual([]);
    leave();
    expect(state.getToolBreakerStore().getState().stopped).toEqual([ID]);
    const before = renders;

    await open();

    expect(router.dismissTo).toHaveBeenCalledWith('/');
    expect(renders).toBe(before);
  });

  it('turns the tool off and goes back', async () => {
    const root = await open();
    press(root, 'Turn off Chords');
    expect(router.back).toHaveBeenCalledOnce();
    expect(state.getToolsStore().getState().off).toEqual([]);
    expect(router.dismissTo).not.toHaveBeenCalled();

    leave();

    expect(state.getToolsStore().getState().off).toEqual([ID]);
  });

  it('goes back without turning the tool off', async () => {
    const root = await open();
    press(root, 'Back');
    leave();

    expect(router.back).toHaveBeenCalledOnce();
    expect(state.getToolsStore().getState().off).toEqual([]);
  });

  it('goes Home when there is nothing to go back to', async () => {
    router.history = false;
    const root = await open();
    press(root, 'Back');

    expect(router.replace).toHaveBeenCalledExactlyOnceWith('/');
  });

  it('settles a screen that draws, and resets the breaker', async () => {
    loads({ ok: true, plugin: plugin(Working) });
    state.getToolBreakerStore().setState({ diedLoading: [ID] });
    await open();

    expect(renderer?.toJSON()).toMatchObject({ type: SCREEN });
    expect(loader.endToolLoading).toHaveBeenCalledExactlyOnceWith(ID);
    expect(state.getToolBreakerStore().getState().diedLoading).toEqual([]);
  });
});

describe('a compiled-in tool that throws while drawing', () => {
  it('names itself, not its id, with no catalogue entry', async () => {
    state.getToolInstallStore().setState({ catalogue: null });
    const root = await open([plugin(Broken)]);

    expect(card(root).title).toBe('Chords stopped working');
    expect(buttons(root)).toEqual(['Back', 'Turn off Chords']);
  });
});

describe('a downloaded tool that cannot be loaded', () => {
  it.each([
    [
      KB_TOOL_REJECTION.signature,
      'danger',
      'Chords failed its check',
      ['Back', 'Turn off Chords'],
    ],
    [
      KB_TOOL_REJECTION.withdrawn,
      'danger',
      'Chords 1.0.2 was withdrawn',
      ['Open tool page', 'Back'],
    ],
    [
      KB_TOOL_REJECTION.incompatible,
      'warning',
      'Needs an update to run',
      ['Open tool page', 'Back'],
    ],
    [
      KB_TOOL_REJECTION.paused,
      'warning',
      'Paused by Kitbag',
      ['Open tool page', 'Back'],
    ],
  ])('shows why for %s', async (code, tone, title, labels) => {
    await failsVerify(code);
    const root = await open();

    expect(card(root)).toEqual({ tone, title });
    expect(buttons(root)).toEqual(labels);
    expect(router.dismissTo).not.toHaveBeenCalled();
    expect(state.getToolBreakerStore().getState().stopped).toEqual([]);
  });

  it('names the Kitbag release a tool needs an update for', async () => {
    await failsVerify(KB_TOOL_REJECTION.incompatible);
    await open();

    expect(JSON.stringify(renderer?.toJSON())).toContain(
      'Kitbag 0.32.0 changed what tools run on, so this Chords can’t open until you update it.',
    );
  });

  it.each([
    [
      'needs an update',
      {
        installedProblem: KB_TOOL_REJECTION.incompatible,
        lifecycle: KB_TOOL_LIFECYCLE.needsUpdate,
      },
      'Needs an update to run',
    ],
    [
      'was signed with a withdrawn key and has a replacement',
      {
        installedProblem: KB_TOOL_REJECTION.untrustedKey,
        lifecycle: KB_TOOL_LIFECYCLE.withdrawn,
        replacementAvailable: true,
      },
      'Chords 1.0.2 was withdrawn',
    ],
    [
      'was signed with a withdrawn key and has no replacement',
      {
        installedProblem: KB_TOOL_REJECTION.untrustedKey,
        lifecycle: KB_TOOL_LIFECYCLE.withdrawn,
        replacementAvailable: false,
      },
      'Withdrawn',
    ],
    [
      'is withdrawn with a replacement',
      { lifecycle: KB_TOOL_LIFECYCLE.withdrawn, replacementAvailable: true },
      'Chords 1.0.2 was withdrawn',
    ],
    [
      'is paused by Kitbag',
      { lifecycle: KB_TOOL_LIFECYCLE.pausedByKitbag },
      'Paused by Kitbag',
    ],
  ])(
    'shows a tool the catalogue says %s without loading it',
    async (_, overrides, title) => {
      state.getToolInstallStore().setState({ catalogue: catalogue(overrides) });
      const root = await open();

      expect(card(root).title).toBe(title);
      expect(buttons(root)).toEqual(['Open tool page', 'Back']);
      expect(loader.loadTool).not.toHaveBeenCalled();
    },
  );

  it('shows a key that is untrusted but not withdrawn as a failed check', async () => {
    state.getToolInstallStore().setState({
      catalogue: catalogue({
        installedProblem: KB_TOOL_REJECTION.untrustedKey,
      }),
    });
    const root = await open();

    expect(card(root).title).toBe('Chords failed its check');
    expect(buttons(root)).toEqual(['Back', 'Turn off Chords']);
  });

  it('names the tool whose data is kept when it stopped working', async () => {
    await open();

    expect(JSON.stringify(renderer?.toJSON())).toContain(
      'The rest of Kitbag still works, and Chords’s data is kept.',
    );
  });

  it.each([
    KB_TOOL_REJECTION.io,
    KB_TOOL_REJECTION.handoff,
    KB_TOOL_REJECTION.internal,
    TOOL_LOAD_CODE.unverified,
    'E_TOOL_NOT_YET_NAMED',
  ])('goes Home for a load that failed with %s', async (code) => {
    await failsVerify(code);
    await open();

    expect(renderer?.toJSON()).toBeNull();
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it.each([KB_TOOL_REJECTION.notInstalled, KB_TOOL_REJECTION.stopped])(
    'goes Home for %s',
    async (code) => {
      await failsVerify(code);
      await open();

      expect(renderer?.toJSON()).toBeNull();
      expect(router.dismissTo).toHaveBeenCalledWith('/');
    },
  );

  it('opens the tool page', async () => {
    await failsVerify(KB_TOOL_REJECTION.withdrawn);
    const root = await open();
    press(root, 'Open tool page');

    expect(router.push).toHaveBeenCalledExactlyOnceWith(TOOL_PAGE);
  });

  it('turns a tool that failed its check off and goes back', async () => {
    await failsVerify(KB_TOOL_REJECTION.signature);
    const root = await open();
    press(root, 'Turn off Chords');
    leave();

    expect(router.back).toHaveBeenCalledOnce();
    expect(state.getToolsStore().getState().off).toEqual([ID]);
    expect(state.getToolBreakerStore().getState().stopped).toEqual([]);
  });
});
