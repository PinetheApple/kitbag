// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, type ReactElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { snackbar } from '@kitbag/core-design';

const FAILED_AT = 5_040;

const player = vi.hoisted(() => ({
  startFailedAt: null as number | null,
  retryStart: vi.fn(),
  dismissStartFailed: vi.fn(),
}));

vi.mock('@kitbag/core-design', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  StartFailedSnackbar: 'StartFailedSnackbar',
}));

vi.mock('@kitbag/core-state', () => ({
  useLiveSongPlayer: (select: (state: typeof player) => unknown) =>
    select(player),
}));

const { SongStartFailed } = await import('./SongStartFailed.tsx');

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

beforeEach(() => {
  player.startFailedAt = FAILED_AT;
});

describe('a Play the engine refused', () => {
  it('shows the failure above the dock, Try again repeating the Play', () => {
    expect(shown(<SongStartFailed />)).toMatchObject({
      failedAt: FAILED_AT,
      bottom: snackbar.aboveDock,
      onTryAgain: player.retryStart,
      onDismiss: player.dismissStartFailed,
    });
  });

  it('shows nothing once the failure is cleared', () => {
    player.startFailedAt = null;
    expect(shown(<SongStartFailed />).failedAt).toBeNull();
  });
});
