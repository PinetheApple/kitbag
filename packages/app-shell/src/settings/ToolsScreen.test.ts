// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import type { ToolData } from '@kitbag/core-db';
import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_LIFECYCLE,
  KB_TOOL_REJECTION,
  KB_TOOL_STATUS_CHECK,
  type NativeToolInstaller,
  type ToolStatusReport,
  type ToolCatalogue,
  type ToolCatalogueTool,
} from '@kitbag/core-native';
import {
  configureToolInstall,
  configureToolUpdateCheck,
  getToolBreakerStore,
  getToolInstallStore,
  getToolsStore,
  getToolUpdateCheckStore,
} from '@kitbag/core-state';
import { act, createElement, type ReactElement, type ReactNode } from 'react';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BUILT_TOOLS, IN_THIS_BUILD_TOOLS } from '../home/registry.ts';
import { formatBytes } from './bytes.ts';
import {
  catalogueTool,
  installedManifest,
} from './catalogueTool.test-helper.ts';
import { TOOL_DOWNLOADS_TITLE, TURN_OFF } from './toolDownloadsText.ts';
import {
  BUILT_IN_LABEL,
  DOWNLOADED_LABEL,
  DOWNLOADS_OFF_NOTE,
  FAILED_CHECK,
  IN_THIS_BUILD_HINT,
  IN_THIS_BUILD_LABEL,
  joined,
  NEEDS_UPDATE,
  NEWER_KITBAG_BODY,
  PAUSED_BY_KITBAG,
  STOPPED,
  TO_DOWNLOAD_LABEL,
  UPDATES_LABEL,
  USED_BEFORE_LABEL,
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
    Card: host('Card'),
    EditGroup: host('EditGroup'),
    EditRow: host('EditRow'),
    EditValue: host('EditValue'),
    Icon: host('Icon'),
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

const keptEntries = new Map<string, { key: string; value: string }[]>();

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
    forTool: (toolId: string) =>
      ({
        list: () => Promise.resolve(keptEntries.get(toolId) ?? []),
      }) as unknown as ToolData,
  },
});

const checkStatus = vi.fn<() => Promise<ToolStatusReport>>();

configureToolUpdateCheck({
  downloads: () => native.downloads(),
  checkStatus,
  afterAccepted: () => Promise.resolve(),
});

const GITHUB_BUILD = true;
const FDROID_BUILD = false;
const onOpenOptIn = vi.fn<() => void>();
const onOpenTool = vi.fn<(toolId: string) => void>();
let mounted: ReactTestRenderer | undefined;

async function mount(
  downloads: KB_TOOL_DOWNLOADS,
  downloadsTools = GITHUB_BUILD,
): Promise<ReactTestInstance> {
  native.downloads.mockResolvedValue(downloads);
  await act(async () => {
    mounted = create(
      createElement(ToolsScreen, {
        onBack: () => undefined,
        onOpenTool,
        onOpenOptIn,
        downloadsTools,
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

function currentKitbag(): ToolStatusReport {
  return { outcome: KB_TOOL_STATUS_CHECK.unchanged, newerKitbag: null };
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
  checkStatus.mockResolvedValue(currentKitbag());
});

afterEach(() => {
  act(() => {
    mounted?.unmount();
  });
  getToolInstallStore().setState({ catalogue: null, downloads: null });
  getToolUpdateCheckStore().setState({ newerKitbag: null });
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
          downloadsTools: true,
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
          downloadsTools: true,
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

type SwitchRowProps = Readonly<Record<string, unknown>>;

function sectionLabels(root: ReactTestInstance): unknown[] {
  return root
    .findAll((n) => isHost(n, 'SectionHeader'))
    .map((n) => n.props.label as unknown);
}

function switchRows(root: ReactTestInstance): SwitchRowProps[] {
  return root
    .findAll((n) => isHost(n, 'ListSwitchRow'))
    .map((n) => {
      const props = n.props as SwitchRowProps;
      return {
        title: props.title,
        subtitle: props.subtitle,
        value: props.value,
      };
    });
}

const IN_BUILD_IDS = IN_THIS_BUILD_TOOLS.map((tool) => tool.id);

describe('Settings, Tools on the F-Droid build', () => {
  beforeEach(() => {
    getToolInstallStore().setState({
      downloads: KB_TOOL_DOWNLOADS.on,
      catalogue: catalogueOf(NOT_A_TOOL),
    });
  });

  afterEach(() => {
    getToolsStore().setState({ off: [] });
  });

  it('puts the Metronome under Built in and every other compiled tool under In this build, each with its summary (7f)', async () => {
    getToolsStore().setState({ off: IN_BUILD_IDS });
    const root = await mount(KB_TOOL_DOWNLOADS.on, FDROID_BUILD);
    expect(sectionLabels(root)).toEqual([BUILT_IN_LABEL, IN_THIS_BUILD_LABEL]);
    expect(switchRows(root)).toEqual([
      { title: 'Metronome', subtitle: 'Core', value: true },
      ...IN_THIS_BUILD_TOOLS.map((tool) => ({
        title: tool.name,
        subtitle: tool.summary,
        value: false,
      })),
    ]);
    expect(switchRows(root).find((row) => row.title === 'Tuner')).toEqual({
      title: 'Tuner',
      subtitle: 'Chromatic and instrument tuning',
      value: false,
    });
    expect(rendered()).toContain(IN_THIS_BUILD_HINT);
  });

  it('shows no downloads, sizes or opt-in', async () => {
    const root = await mount(KB_TOOL_DOWNLOADS.on, FDROID_BUILD);
    expect(root.findAll((n) => isHost(n, 'ListRow'))).toHaveLength(0);
    expect(root.findAll((n) => isHost(n, 'EditRow'))).toHaveLength(0);
    expect(rendered()).not.toContain(TO_DOWNLOAD_LABEL);
    expect(rendered()).not.toContain(DOWNLOADED_LABEL);
    expect(rendered()).not.toContain(TOOL_DOWNLOADS_TITLE);
    expect(native.catalogue).not.toHaveBeenCalled();
  });

  it('drops the starts-off hint once a compiled tool is on (7g)', async () => {
    getToolsStore().setState({ off: IN_BUILD_IDS.slice(1) });
    const root = await mount(KB_TOOL_DOWNLOADS.on, FDROID_BUILD);
    expect(rendered()).not.toContain(IN_THIS_BUILD_HINT);
    expect(switchRows(root)[1]?.value).toBe(true);
  });

  it('adds a compiled tool by switching it on', async () => {
    getToolsStore().setState({ off: IN_BUILD_IDS });
    const root = await mount(KB_TOOL_DOWNLOADS.on, FDROID_BUILD);
    const [, tuner] = root.findAll((n) => isHost(n, 'ListSwitchRow'));
    act(() => {
      (tuner?.props.onValueChange as (on: boolean) => void)(true);
    });
    expect(getToolsStore().getState().off).not.toContain(IN_BUILD_IDS[0]);
  });
});

describe('Settings, Tools on the GitHub build', () => {
  it('lists every compiled tool under Built in and no In this build group', async () => {
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    expect(sectionLabels(root)).not.toContain(IN_THIS_BUILD_LABEL);
    expect(switchRows(root).map((row) => row.title)).toEqual(
      BUILT_TOOLS.map((tool) => tool.name),
    );
    expect(downloadsRow(root).props.label).toBe(TOOL_DOWNLOADS_TITLE);
  });
});

describe('Settings, Tools when a newer Kitbag is out (5b)', () => {
  const NEWER_KITBAG = '0.32.0';
  const NEWER_KITBAG_TITLE = 'Kitbag 0.32 is out';

  beforeEach(() => {
    checkStatus.mockResolvedValue({
      outcome: KB_TOOL_STATUS_CHECK.unchanged,
      newerKitbag: NEWER_KITBAG,
    });
  });

  it('checks when Settings, Tools gains focus on the GitHub build, and not on F-Droid', async () => {
    await mount(KB_TOOL_DOWNLOADS.on);
    await settle();
    expect(checkStatus).toHaveBeenCalledOnce();

    act(() => {
      mounted?.unmount();
    });
    checkStatus.mockClear();
    await mount(KB_TOOL_DOWNLOADS.on, FDROID_BUILD);
    await settle();
    expect(checkStatus).not.toHaveBeenCalled();
  });

  it('says so above Built in, naming the release by major and minor', async () => {
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    await settle();
    expect(sectionLabels(root).slice(0, 2)).toEqual([
      UPDATES_LABEL,
      BUILT_IN_LABEL,
    ]);
    expect(rendered()).toContain(NEWER_KITBAG_TITLE);
    expect(rendered()).toContain(NEWER_KITBAG_BODY);
    expect(rendered()).not.toContain(NEWER_KITBAG);
  });

  it('says nothing when this Kitbag is current', async () => {
    checkStatus.mockResolvedValue(currentKitbag());
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    await settle();
    expect(sectionLabels(root)).not.toContain(UPDATES_LABEL);
    expect(rendered()).not.toContain(NEWER_KITBAG_BODY);
  });

  it('says nothing while Tool downloads are off (7c)', async () => {
    const root = await mount(KB_TOOL_DOWNLOADS.off);
    await settle();
    expect(sectionLabels(root)).not.toContain(UPDATES_LABEL);
    expect(rendered()).not.toContain(NEWER_KITBAG_TITLE);
  });

  it('says nothing on the F-Droid build', async () => {
    getToolUpdateCheckStore().setState({ newerKitbag: NEWER_KITBAG });
    const root = await mount(KB_TOOL_DOWNLOADS.on, FDROID_BUILD);
    expect(sectionLabels(root)).not.toContain(UPDATES_LABEL);
    expect(rendered()).not.toContain(NEWER_KITBAG_TITLE);
  });
});

const KEPT_ID = 'kept-tool';
const KEPT_TOOL = catalogueTool(KEPT_ID, { name: 'Kept tool' });

function keptRows(root: ReactTestInstance): ReactTestInstance[] {
  return root.findAll(
    (n) => isHost(n, 'ListRow') && n.props.title === KEPT_TOOL.name,
  );
}

describe('Settings, Tools, You used these before (9d)', () => {
  beforeEach(() => {
    native.catalogue.mockResolvedValue(catalogueOf(KEPT_TOOL, NOT_A_TOOL));
  });

  afterEach(() => {
    getToolsStore().setState({ storedSwitch: () => undefined });
    keptEntries.clear();
  });

  it('lists a tool the user had that is not on the phone, above Built in and not under To download', async () => {
    getToolsStore().setState({
      storedSwitch: (toolId: string) => (toolId === KEPT_ID ? true : undefined),
    });
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    expect(sectionLabels(root).slice(0, 2)).toEqual([
      USED_BEFORE_LABEL,
      BUILT_IN_LABEL,
    ]);
    expect(keptRows(root)).toHaveLength(1);
  });

  it('is hidden when the user had none of the absent tools', async () => {
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    expect(sectionLabels(root)).not.toContain(USED_BEFORE_LABEL);
  });

  it("shows the kept item count and opens the tool's page from its row", async () => {
    keptEntries.set(KEPT_ID, [
      { key: 'a', value: '1' },
      { key: 'b', value: '2' },
    ]);
    const root = await mount(KB_TOOL_DOWNLOADS.on);
    const [row] = keptRows(root);
    if (row === undefined) throw new Error('no row');
    expect(keptRows(root)).toHaveLength(1);
    expect(row.props.subtitle).toBe(
      joined(formatBytes(KEPT_TOOL.sizeBytes), '2 items kept'),
    );
    await press(row);
    expect(onOpenTool).toHaveBeenCalledWith(KEPT_ID);
  });
});
