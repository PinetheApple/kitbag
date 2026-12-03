// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import type { ToolData } from '@kitbag/core-db';
import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_LIFECYCLE,
  KB_TOOL_REJECTION,
  type NativeToolInstaller,
  type ToolCatalogue,
  type ToolCatalogueTool,
} from '@kitbag/core-native';
import {
  configureToolInstall,
  getToolBreakerStore,
  getToolInstallStore,
} from '@kitbag/core-state';
import { act, createElement, type ReactElement, type ReactNode } from 'react';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  catalogueTool,
  installedManifest,
} from './catalogueTool.test-helper.ts';
import { TOOL_DOWNLOADS_TITLE, TURN_OFF } from './toolDownloadsText.ts';
import {
  DOWNLOADED_LABEL,
  DOWNLOADS_OFF_NOTE,
  FAILED_CHECK,
  NEEDS_UPDATE,
  PAUSED_BY_KITBAG,
  STOPPED,
  TO_DOWNLOAD_LABEL,
  WITHDRAWN,
} from './toolsText.ts';

type Props = Record<string, unknown> & { readonly children?: ReactNode };

vi.mock('react-native', () => ({ View: 'View', Text: 'Text' }));
vi.mock('expo-router', async () => {
  const { useEffect } = await import('react');
  return {
    useFocusEffect: (effect: () => void) => {
      useEffect(effect, [effect]);
    },
  };
});
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
vi.mock('./SettingsFrame.tsx', async () => {
  const { createElement: h } = await import('react');
  return {
    SettingsFrame: (props: Props) =>
      h('SettingsFrame', null, props.children, props.overlay as ReactNode),
  };
});
vi.mock('@kitbag/core-design', async (original) => {
  const { createElement: h } = await import('react');
  const host = (name: string) => (props: Props) => h(name, props);
  return {
    ...(await original<Record<string, unknown>>()),
    Button: host('Button'),
    EditGroup: host('EditGroup'),
    EditRow: host('EditRow'),
    EditValue: host('EditValue'),
    ListRow: host('ListRow'),
    ListSwitchRow: host('ListSwitchRow'),
    SectionHeader: host('SectionHeader'),
    Switch: host('Switch'),
    Sheet: (props: Props) =>
      props.visible === true ? h('Sheet', props, props.children) : null,
    NoticeSnackbar: (props: {
      readonly notice: { readonly shown: { readonly message: string } | null };
    }) =>
      props.notice.shown === null
        ? null
        : h('NoticeSnackbar', { message: props.notice.shown.message }),
    createThemedStyles: () => () => ({}),
  };
});

const { ToolsScreen } = await import('./ToolsScreen.tsx');

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const NOT_A_TOOL = catalogueTool('not-a-tool', {
  name: 'Not a tool',
  icon: 'mic',
  summary: 'Record with the click, play it back',
  version: '0.9.0',
  sizeBytes: 1_600_000,
});

const native = {
  downloads: vi.fn<NativeToolInstaller['downloads']>(),
  setDownloads: vi.fn<NativeToolInstaller['setDownloads']>(),
  catalogue: vi.fn<NativeToolInstaller['catalogue']>(),
  install: vi.fn<NativeToolInstaller['install']>(),
  cancel: vi.fn<NativeToolInstaller['cancel']>(),
  remove: vi.fn<NativeToolInstaller['remove']>(),
  onUpdate: () => () => undefined,
} satisfies NativeToolInstaller;

configureToolInstall({
  native,
  toolData: {
    forTool: () => ({ list: () => Promise.resolve([]) }) as unknown as ToolData,
  },
});

const onOpenOptIn = vi.fn<() => void>();
let mounted: ReactTestRenderer | undefined;

async function mount(downloads: KB_TOOL_DOWNLOADS): Promise<ReactTestInstance> {
  native.downloads.mockResolvedValue(downloads);
  await act(async () => {
    mounted = create(
      createElement(ToolsScreen, {
        onBack: () => undefined,
        onOpenTool: () => undefined,
        onOpenOptIn,
      }),
    );
    await Promise.resolve();
  });
  if (mounted === undefined) throw new Error('not mounted');
  return mounted.root;
}

function isHost(node: ReactTestInstance, name: string): boolean {
  return (node.type as unknown) === name;
}

type SwitchElement = ReactElement<{
  readonly value: boolean;
  readonly onValueChange: (on: boolean) => void;
}>;

function rowsWithSwitch(root: ReactTestInstance): boolean[] {
  return root
    .findAll((n) => isHost(n, 'ListRow'))
    .map((n) => n.props.trailing !== undefined);
}

function rendered(): string {
  return JSON.stringify(mounted?.toJSON());
}

function downloadsRow(root: ReactTestInstance): ReactTestInstance {
  return root.find(
    (n) => isHost(n, 'EditRow') && n.props.label === TOOL_DOWNLOADS_TITLE,
  );
}

async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

function catalogueOf(...tools: ToolCatalogueTool[]): ToolCatalogue {
  return {
    hostVersionName: '0.31.0',
    indexProblem: null,
    highWaterProblem: null,
    tools,
  };
}

async function press(node: ReactTestInstance): Promise<void> {
  await act(async () => {
    (node.props.onPress as () => void)();
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  native.catalogue.mockResolvedValue({
    hostVersionName: '0.31.0',
    indexProblem: null,
    highWaterProblem: null,
    tools: [NOT_A_TOOL],
  });
  native.setDownloads.mockResolvedValue(undefined);
});

afterEach(() => {
  act(() => {
    mounted?.unmount();
  });
  getToolInstallStore().setState({ catalogue: null, downloads: null });
});

describe('Settings, Tools', () => {
  it('says so when downloads cannot be turned off', async () => {
    native.setDownloads.mockRejectedValue(new Error('E_TOOL_IO'));
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    await press(downloadsRow(root));
    await press(
      root.find((n) => isHost(n, 'Button') && n.props.label === TURN_OFF),
    );
    expect(rendered()).toContain('Could not change tool downloads.');
  });

  it('lists what can be downloaded with no Downloads group before anyone asked (0c)', async () => {
    const root = await mount(KB_TOOL_DOWNLOADS.unasked);
    expect(rendered()).toContain(TO_DOWNLOAD_LABEL);
    expect(root.findAll((n) => isHost(n, 'ListRow'))).toHaveLength(1);
    expect(
      root.findAll(
        (n) => isHost(n, 'EditRow') && n.props.label === TOOL_DOWNLOADS_TITLE,
      ),
    ).toHaveLength(0);
  });

  it('keeps the list with a note while downloads are off, and opens the opt-in to turn them on (7c)', async () => {
    const root = await mount(KB_TOOL_DOWNLOADS.off);
    expect(rendered()).toContain(DOWNLOADS_OFF_NOTE);
    expect(root.findAll((n) => isHost(n, 'ListRow'))).toHaveLength(1);
    await press(downloadsRow(root));
    expect(onOpenOptIn).toHaveBeenCalledOnce();
    expect(native.setDownloads).not.toHaveBeenCalled();
  });

  it('says a removed tool kept its data (6d)', async () => {
    native.downloads.mockResolvedValue(KB_TOOL_DOWNLOADS.on);
    getToolInstallStore().setState({
      catalogue: {
        hostVersionName: '0.31.0',
        indexProblem: null,
        highWaterProblem: null,
        tools: [NOT_A_TOOL],
      },
      data: { 'not-a-tool': { bytes: 38_000_000, items: 12 } },
    });
    await act(async () => {
      mounted = create(
        createElement(ToolsScreen, {
          onBack: () => undefined,
          onOpenTool: () => undefined,
          onOpenOptIn,
          removedToolId: 'not-a-tool',
        }),
      );
      await Promise.resolve();
    });
    const snack =
      mounted?.root.findAll((n) => isHost(n, 'NoticeSnackbar')) ?? [];
    expect(snack.map((n) => n.props.message as unknown)).toEqual([
      'Not a tool removed. Its data is kept.',
    ]);
  });

  it('gives a working downloaded tool a switch', async () => {
    native.catalogue.mockResolvedValue({
      hostVersionName: '0.31.0',
      indexProblem: null,
      highWaterProblem: null,
      tools: [{ ...NOT_A_TOOL, installedVersion: '0.9.0' }],
    });
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    expect(rowsWithSwitch(root)).toEqual([true]);
  });

  it('shows a tool the breaker stopped as off, and switching it on clears the stop', async () => {
    native.catalogue.mockResolvedValue({
      hostVersionName: '0.31.0',
      indexProblem: null,
      highWaterProblem: null,
      tools: [{ ...NOT_A_TOOL, installedVersion: '0.9.0' }],
    });
    getToolBreakerStore().setState({ stopped: [NOT_A_TOOL.toolId] });
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    const row = () => root.find((n) => isHost(n, 'ListRow'));
    const toolSwitch = () => row().props.trailing as SwitchElement;
    expect(toolSwitch().props.value).toBe(false);
    expect(row().props.subtitle).toContain(STOPPED);

    act(() => {
      toolSwitch().props.onValueChange(true);
    });

    expect(getToolBreakerStore().getState().stopped).toEqual([]);
    expect(toolSwitch().props.value).toBe(true);
    expect(row().props.subtitle).not.toContain(STOPPED);
  });

  it('shows a stopped tool as Stopped with its switch off, and switching it on reads the catalogue again so the label clears', async () => {
    const installedTool = {
      ...NOT_A_TOOL,
      installedVersion: '0.9.0',
      installedBytes: 2_600_000,
    };
    native.catalogue.mockResolvedValue(
      catalogueOf({ ...installedTool, lifecycle: KB_TOOL_LIFECYCLE.stopped }),
    );
    getToolBreakerStore().setState({ stopped: [NOT_A_TOOL.toolId] });
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    await settle();
    const row = () => root.find((n) => isHost(n, 'ListRow'));
    const toolSwitch = () => row().props.trailing as SwitchElement;
    expect(row().props.subtitle).toBe(`${STOPPED} · 2.6 MB`);
    expect(toolSwitch().props.value).toBe(false);
    native.catalogue.mockClear();
    native.catalogue.mockResolvedValue(catalogueOf(installedTool));

    act(() => {
      toolSwitch().props.onValueChange(true);
    });
    await settle();

    expect(getToolBreakerStore().getState().stopped).toEqual([]);
    expect(native.catalogue).toHaveBeenCalledOnce();
    expect(row().props.subtitle).toBe('0.9.0 · 2.6 MB');
    expect(toolSwitch().props.value).toBe(true);
  });

  it('says a build withdrawn by a revoked key with no replacement is withdrawn, as its failure screen does', async () => {
    native.catalogue.mockResolvedValue(
      catalogueOf({
        ...NOT_A_TOOL,
        installedVersion: '0.9.0',
        installedBytes: 2_600_000,
        installedProblem: KB_TOOL_REJECTION.revoked,
        lifecycle: KB_TOOL_LIFECYCLE.withdrawn,
        replacementAvailable: false,
      }),
    );
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    const row = root.find((n) => isHost(n, 'ListRow'));
    expect(row.props.subtitle).toBe(`${WITHDRAWN} · 2.6 MB`);
    expect(row.props.subtitle).not.toContain(FAILED_CHECK);
  });

  it('names a removed tool the index never listed by its id', async () => {
    native.downloads.mockResolvedValue(KB_TOOL_DOWNLOADS.on);
    getToolInstallStore().setState({
      catalogue: {
        hostVersionName: '0.31.0',
        indexProblem: null,
        highWaterProblem: null,
        tools: [NOT_A_TOOL],
      },
      data: {},
    });
    await act(async () => {
      mounted = create(
        createElement(ToolsScreen, {
          onBack: () => undefined,
          onOpenTool: () => undefined,
          onOpenOptIn,
          removedToolId: 'chords',
        }),
      );
      await Promise.resolve();
    });
    const snack =
      mounted?.root.findAll((n) => isHost(n, 'NoticeSnackbar')) ?? [];
    expect(snack.map((n) => n.props.message as unknown)).toEqual([
      'chords removed.',
    ]);
  });

  it('lists a broken install under Downloaded with no switch, not under To download', async () => {
    native.catalogue.mockResolvedValue({
      hostVersionName: '0.31.0',
      indexProblem: null,
      highWaterProblem: null,
      tools: [
        { ...NOT_A_TOOL, installedBytes: 2_600_000, installedProblem: 'zip' },
      ],
    });
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    const labels = root
      .findAll((n) => isHost(n, 'SectionHeader'))
      .map((n) => n.props.label as unknown);
    expect(labels).toContain(DOWNLOADED_LABEL);
    expect(labels).not.toContain(TO_DOWNLOAD_LABEL);
    expect(rowsWithSwitch(root)).toEqual([false]);
    expect(rendered()).toContain(FAILED_CHECK);
  });

  it('lists an install that no longer fits under Downloaded, named from its manifest, with no switch', async () => {
    native.catalogue.mockResolvedValue({
      hostVersionName: '0.31.0',
      indexProblem: null,
      highWaterProblem: null,
      tools: [
        {
          ...catalogueTool('not-a-tool', { name: null, version: null }),
          installedVersion: '1.0.2',
          installedBytes: 2_600_000,
          installedProblem: KB_TOOL_REJECTION.incompatible,
          lifecycle: KB_TOOL_LIFECYCLE.needsUpdate,
          installedManifest: installedManifest({ name: 'Not a tool' }),
        },
      ],
    });
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    const labels = root
      .findAll((n) => isHost(n, 'SectionHeader'))
      .map((n) => n.props.label as unknown);
    expect(labels).toContain(DOWNLOADED_LABEL);
    expect(labels).not.toContain(TO_DOWNLOAD_LABEL);
    expect(rowsWithSwitch(root)).toEqual([false]);
    const row = root.find((n) => isHost(n, 'ListRow'));
    expect(row.props.title).toBe('Not a tool');
    expect(row.props.subtitle).toBe(`${NEEDS_UPDATE} · 2.6 MB`);
  });

  it('lists a tool Kitbag paused under Downloaded with its state and no switch', async () => {
    native.catalogue.mockResolvedValue({
      hostVersionName: '0.31.0',
      indexProblem: null,
      highWaterProblem: null,
      tools: [
        {
          ...NOT_A_TOOL,
          installedVersion: '0.9.0',
          installedBytes: 2_600_000,
          lifecycle: KB_TOOL_LIFECYCLE.pausedByKitbag,
        },
      ],
    });
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    const labels = root
      .findAll((n) => isHost(n, 'SectionHeader'))
      .map((n) => n.props.label as unknown);
    expect(labels).toContain(DOWNLOADED_LABEL);
    expect(labels).not.toContain(TO_DOWNLOAD_LABEL);
    expect(rowsWithSwitch(root)).toEqual([false]);
    const row = root.find((n) => isHost(n, 'ListRow'));
    expect(row.props.subtitle).toBe(`${PAUSED_BY_KITBAG} · 2.6 MB`);
  });

  it('asks before turning downloads off (2b)', async () => {
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    await press(downloadsRow(root));
    expect(native.setDownloads).not.toHaveBeenCalled();
    await press(
      root.find((n) => isHost(n, 'Button') && n.props.label === TURN_OFF),
    );
    expect(native.setDownloads).toHaveBeenCalledExactlyOnceWith(
      KB_TOOL_DOWNLOADS.off,
    );
  });
});
