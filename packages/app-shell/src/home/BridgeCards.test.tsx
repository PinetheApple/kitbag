// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { DISMISS_LABEL, OK_LABEL } from '@kitbag/core-design';
import { KB_TOOL_DOWNLOADS } from '@kitbag/core-native';
import type { AbsentTool, BridgeCards } from '@kitbag/core-state';
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  catalogue,
  catalogueTool,
} from '../settings/catalogueTool.test-helper.ts';
import { CHOOSE_LABEL } from './bridgeText.ts';

const RECORDER = catalogueTool('recorder', {
  name: 'Recorder',
  sizeBytes: 2_000_000,
});

function noCards(): BridgeCards {
  return { notice: [], fallback: [], dismissed: [] };
}

const state = vi.hoisted(() => ({
  cards: noCards(),
  absent: [] as AbsentTool[],
  downloads: null as string | null,
  acknowledgeNotice: vi.fn(),
  dismissFallback: vi.fn(),
  install: vi.fn(),
}));

vi.mock('@kitbag/core-state', async (original) => {
  const actual = await original<Record<string, unknown>>();
  return {
    ...actual,
    useToolBridge: <T,>(select: (bridge: unknown) => T) =>
      select({
        cards: state.cards,
        acknowledgeNotice: state.acknowledgeNotice,
        dismissFallback: state.dismissFallback,
      }),
    useToolInstall: <T,>(select: (installs: unknown) => T) =>
      select({
        catalogue: catalogue(RECORDER),
        downloads: state.downloads,
        install: state.install,
      }),
  };
});
vi.mock('./useHomeTools.ts', () => ({ useAbsentTools: () => state.absent }));

const { HomeBridgeCards } = await import('./BridgeCards.tsx');

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const onOptIn = vi.fn();
const onChoose = vi.fn();

function shown(): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(<HomeBridgeCards onOptIn={onOptIn} onChoose={onChoose} />);
  });
  if (tree === undefined) throw new Error('not mounted');
  return tree;
}

function texts(tree: ReactTestRenderer): string[] {
  return tree.root
    .findAll((node) => typeof node.props.children === 'string')
    .map((node) => node.props.children as string);
}

function press(tree: ReactTestRenderer, label: string) {
  const [button] = tree.root.findAll(
    (node) =>
      node.props.accessibilityRole === 'button' &&
      node.props.accessibilityLabel === label,
  );
  if (button === undefined) throw new Error(`no ${label} button`);
  act(() => {
    (button.props.onPress as () => void)();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  state.cards = { notice: [], fallback: [], dismissed: [] };
  state.absent = [];
  state.downloads = null;
});

describe('HomeBridgeCards', () => {
  it('shows nothing with no cards queued', () => {
    expect(shown().toJSON()).toBeNull();
  });

  it('names the bridged tools in the notice and OK dismisses it', () => {
    state.cards = { ...state.cards, notice: ['recorder'] };
    const tree = shown();

    expect(texts(tree)).toContain(
      'Recorder was installed from this update, with nothing downloaded. Manage it in Settings, Tools.',
    );
    press(tree, OK_LABEL);
    expect(state.acknowledgeNotice).toHaveBeenCalledOnce();
  });

  it('offers Install all, Choose and Dismiss for a failed tool still absent', () => {
    state.cards = { ...state.cards, fallback: ['recorder'] };
    state.absent = [{ tool: RECORDER, data: { bytes: 10, items: 2 } }];
    const tree = shown();

    expect(texts(tree)).toContain('1 tool needs installing');
    press(tree, 'Install · 2.0 MB');
    expect(onOptIn).toHaveBeenCalledOnce();
    press(tree, CHOOSE_LABEL);
    expect(onChoose).toHaveBeenCalledOnce();
    press(tree, DISMISS_LABEL);
    expect(state.dismissFallback).toHaveBeenCalledOnce();
  });

  it('installs the failed tools when downloads are on', () => {
    state.downloads = KB_TOOL_DOWNLOADS.on;
    state.install.mockResolvedValue('started');
    state.cards = { ...state.cards, fallback: ['recorder'] };
    state.absent = [{ tool: RECORDER, data: { bytes: 0, items: 0 } }];

    press(shown(), 'Install · 2.0 MB');

    expect(state.install).toHaveBeenCalledWith('recorder');
    expect(onOptIn).not.toHaveBeenCalled();
  });

  it('drops the fallback card once its tools are installed', () => {
    state.cards = { ...state.cards, fallback: ['recorder'] };
    expect(shown().toJSON()).toBeNull();
  });
});
