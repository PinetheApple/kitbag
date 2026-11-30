// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

import { snackbar } from '@kitbag/core-design';

const DOCK_HEIGHT = 88;

const home = vi.hoisted(() => ({
  failure: { failedAt: 5_040, retry: vi.fn(), dismiss: vi.fn() },
  focused: true,
  drops: [] as [boolean, () => void][],
}));

vi.mock('@kitbag/core-design', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  StartFailedSnackbar: 'StartFailedSnackbar',
  useDropWhileAway: (focused: boolean, dismiss: () => void) => {
    home.drops.push([focused, dismiss]);
  },
}));
vi.mock('@kitbag/core-state', () => ({
  useMiniPlayerStartFailure: () => home.failure,
}));
vi.mock('expo-router', () => ({ useIsFocused: () => home.focused }));
vi.mock('./DockedMiniPlayer.tsx', () => ({
  DockedMiniPlayer: 'DockedMiniPlayer',
}));

const { HomeDock } = await import('./HomeDock.tsx');

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function docked(): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(<HomeDock bottomInset={0} onOpenQueue={vi.fn()} />);
  });
  if (tree === undefined) throw new Error('not mounted');
  const dock = tree.root.findByType('DockedMiniPlayer' as never).parent;
  act(() => {
    (dock?.props.onLayout as (event: unknown) => void)({
      nativeEvent: { layout: { height: DOCK_HEIGHT } },
    });
  });
  return tree;
}

describe('a mini-player Play on Home the engine refused', () => {
  it('shows the failure above the measured mini-player', () => {
    const tree = docked();
    expect(
      tree.root.findByType('StartFailedSnackbar' as never).props,
    ).toMatchObject({
      failure: home.failure,
      bottom: DOCK_HEIGHT + snackbar.aboveDock,
    });
  });

  it('drops failures while Home is covered', () => {
    home.drops.length = 0;
    docked();
    expect(home.drops.at(-1)).toEqual([true, home.failure.dismiss]);
  });
});
