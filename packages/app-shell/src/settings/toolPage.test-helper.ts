// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import type { ToolData } from '@kitbag/core-db';
import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_INSTALL_STAGE,
  KB_TOOL_REJECTION,
  type NativeToolInstaller,
  type ToolCatalogue,
  type ToolCatalogueTool,
  type ToolInstallUpdate,
} from '@kitbag/core-native';
import { configureToolInstall, getToolInstallStore } from '@kitbag/core-state';
import { act, createElement, type ReactNode } from 'react';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { afterEach, beforeEach, vi } from 'vitest';

import { catalogueTool } from './catalogueTool.test-helper.ts';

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
      h(
        'SettingsFrame',
        { title: props.title },
        props.children,
        props.overlay as ReactNode,
      ),
  };
});
vi.mock('@kitbag/core-design', async (original) => {
  const { createElement: h } = await import('react');
  const host = (name: string) => (props: Props) => h(name, props);
  return {
    ...(await original<Record<string, unknown>>()),
    Badge: host('Badge'),
    Button: host('Button'),
    Card: host('Card'),
    EditCheckRow: host('EditCheckRow'),
    EditGroup: host('EditGroup'),
    EditRow: host('EditRow'),
    EditSwitchRow: host('EditSwitchRow'),
    EditValue: host('EditValue'),
    Icon: host('Icon'),
    LinearProgress: host('LinearProgress'),
    RowIcon: host('RowIcon'),
    RowText: host('RowText'),
    SectionHeader: host('SectionHeader'),
    SheetHint: host('SheetHint'),
    Sheet: (props: Props) =>
      props.visible === true ? h('Sheet', props, props.children) : null,
    NoticeSnackbar: (props: {
      readonly notice: { readonly shown: { readonly message: string } | null };
    }) =>
      props.notice.shown === null
        ? null
        : h('NoticeSnackbar', { message: props.notice.shown.message }),
    createThemedStyles: () => () => ({}),
    useTheme: () => ({ accentInk: 'accent' }),
  };
});

const { ToolPageScreen } = await import('./ToolPageScreen.tsx');

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

export const ID = 'recorder';
const TOTAL = 1_600_000;
export const STAGE = KB_TOOL_INSTALL_STAGE;

export const TOOL = catalogueTool(ID, {
  name: 'Practice recorder',
  icon: 'mic',
  summary: 'Record yourself playing with the click.',
  version: '0.9.0',
  sizeBytes: TOTAL,
});
export const INSTALLED: ToolCatalogueTool = {
  ...TOOL,
  installedVersion: '0.9.0',
  installedBytes: 4_100_000,
};

export const BROKEN: ToolCatalogueTool = {
  ...TOOL,
  installedBytes: 4_100_000,
  installedProblem: KB_TOOL_REJECTION.signature,
};

function catalogue(
  tool: ToolCatalogueTool,
  others: readonly ToolCatalogueTool[],
): ToolCatalogue {
  return {
    hostVersionName: '0.31.0',
    indexProblem: null,
    highWaterProblem: null,
    tools: [tool, ...others],
  };
}

let listener: ((update: ToolInstallUpdate) => void) | undefined;
export const list = vi.fn<ToolData['list']>();
export const clear = vi.fn<ToolData['clear']>();
export const native = {
  downloads: vi.fn<NativeToolInstaller['downloads']>(),
  setDownloads: vi.fn<NativeToolInstaller['setDownloads']>(),
  catalogue: vi.fn<NativeToolInstaller['catalogue']>(),
  install: vi.fn<NativeToolInstaller['install']>(),
  cancel: vi.fn<NativeToolInstaller['cancel']>(),
  remove: vi.fn<NativeToolInstaller['remove']>(),
  onUpdate: (next: (update: ToolInstallUpdate) => void) => {
    listener = next;
    return () => undefined;
  },
} satisfies NativeToolInstaller;

configureToolInstall({
  native,
  toolData: { forTool: () => ({ list, clear }) as unknown as ToolData },
});

export const onOptIn = vi.fn<(toolId: string) => void>();
export const onRemoved = vi.fn<(toolId: string) => void>();
export const onOpen = vi.fn<(route: string) => void>();
let mounted: ReactTestRenderer | undefined;

export function emit(
  stage: ToolInstallUpdate['stage'],
  fields: Partial<ToolInstallUpdate> = {},
) {
  act(() => {
    listener?.({
      toolId: ID,
      stage,
      receivedBytes: 0,
      totalBytes: TOTAL,
      attempt: 1,
      failure: null,
      detail: null,
      neededBytes: 0,
      freeBytes: 0,
      ...fields,
    });
  });
}

export async function mount(
  tool: ToolCatalogueTool,
  others: readonly ToolCatalogueTool[] = [],
): Promise<ReactTestInstance> {
  native.catalogue.mockResolvedValue(catalogue(tool, others));
  await act(async () => {
    mounted = create(
      createElement(ToolPageScreen, {
        toolId: ID,
        onBack: () => undefined,
        onOptIn,
        onRemoved,
        onOpen,
      }),
    );
    await Promise.resolve();
  });
  if (mounted === undefined) throw new Error('not mounted');
  return mounted.root;
}

export function isHost(node: ReactTestInstance, name: string): boolean {
  return (node.type as unknown) === name;
}

export function button(
  root: ReactTestInstance,
  label: string,
): ReactTestInstance {
  return root.find(
    (node) =>
      isHost(node, 'Button') &&
      typeof node.props.label === 'string' &&
      node.props.label.startsWith(label),
  );
}

export function hasButton(root: ReactTestInstance, label: string): boolean {
  return (
    root.findAll((node) => isHost(node, 'Button') && node.props.label === label)
      .length > 0
  );
}

export async function press(node: ReactTestInstance): Promise<void> {
  await act(async () => {
    (node.props.onPress as () => void)();
    await Promise.resolve();
  });
}

export function rowLabels(root: ReactTestInstance): unknown[] {
  return root
    .findAll((n) => isHost(n, 'EditRow') || isHost(n, 'SectionHeader'))
    .map((n) => n.props.label as unknown);
}

export function rowValue(root: ReactTestInstance, label: string): unknown {
  return root
    .find((n) => isHost(n, 'EditRow') && n.props.label === label)
    .find((n) => isHost(n, 'EditValue')).props.children;
}

export function infoRows(root: ReactTestInstance): unknown[] {
  return root
    .findAll((n) => isHost(n, 'RowText'))
    .map((n) => [n.props.title as unknown, n.props.subtitle as unknown]);
}

export function badges(root: ReactTestInstance): unknown[] {
  return root
    .findAll((n) => isHost(n, 'Badge'))
    .map((n) => n.props.label as unknown);
}

export function rendered(): string {
  return JSON.stringify(mounted?.toJSON());
}

beforeEach(() => {
  vi.clearAllMocks();
  native.downloads.mockResolvedValue(KB_TOOL_DOWNLOADS.on);
  native.setDownloads.mockResolvedValue(undefined);
  native.install.mockResolvedValue(true);
  native.remove.mockResolvedValue(undefined);
  list.mockResolvedValue([]);
  clear.mockResolvedValue(undefined);
});

afterEach(() => {
  act(() => {
    mounted?.unmount();
  });
  getToolInstallStore().setState({ jobs: {}, catalogue: null, data: {} });
});
