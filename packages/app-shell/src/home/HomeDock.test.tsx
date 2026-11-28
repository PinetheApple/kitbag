// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, type ReactElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { snackbar } from '@kitbag/core-design';

const FAILED_AT = 5_040;
const DOCK_HEIGHT = 88;

const home = vi.hoisted(() => ({
  failure: {
    failedAt: null as number | null,
    retry: vi.fn(),
    dismiss: vi.fn(),
  },
  focus: null as (() => (() => void) | undefined) | null,
}));

vi.mock('@kitbag/core-design', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  StartFailedSnackbar: 'StartFailedSnackbar',
}));
vi.mock('@kitbag/tool-library', () => ({
  useMiniPlayerStartFailed: () => home.failure,
}));
vi.mock('@kitbag/tool-stems', () => ({
  useDockHeight: () => ({ dockHeight: 88, onDockLayout: vi.fn() }),
}));
vi.mock('expo-router', () => ({
  useFocusEffect: (effect: () => (() => void) | undefined) => {
    home.focus = effect;
  },
}));
vi.mock('../miniPlayer/DockedMiniPlayer.tsx', () => ({
  DockedMiniPlayer: 'DockedMiniPlayer',
}));

const { HomeDock } = await import('./HomeDock.tsx');

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function shown(element: ReactElement) {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(element);
  });
  if (tree === undefined) throw new Error('not mounted');
  return tree.root.findByType('StartFailedSnackbar' as never).props as Record<
    string,
    unknown
  >;
}

const dock = { bottomInset: 0, onOpenQueue: vi.fn() };

beforeEach(() => {
  home.failure.failedAt = FAILED_AT;
});

describe('a mini-player Play on Home the engine refused', () => {
  it('shows the failure above the mini-player, Try again repeating the Play', () => {
    expect(shown(<HomeDock {...dock} />)).toMatchObject({
      failedAt: FAILED_AT,
      bottom: DOCK_HEIGHT + snackbar.aboveDock,
      onTryAgain: home.failure.retry,
      onDismiss: home.failure.dismiss,
    });
  });

  it('drops a failure from another screen on arriving and on leaving', () => {
    shown(<HomeDock {...dock} />);
    home.failure.dismiss.mockClear();
    const leave = home.focus?.();
    expect(home.failure.dismiss).toHaveBeenCalledOnce();
    leave?.();
    expect(home.failure.dismiss).toHaveBeenCalledTimes(2);
  });
});
