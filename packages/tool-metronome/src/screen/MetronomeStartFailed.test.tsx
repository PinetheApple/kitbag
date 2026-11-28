// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, type ReactElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ABOVE_TRANSPORT } from './snackbarPlacement.ts';

const FAILED_AT = 5_040;
const BOTTOM_INSET = 24;

const metronome = vi.hoisted(() => ({
  startFailedAt: null as number | null,
  start: vi.fn(),
  dismissStartFailed: vi.fn(),
}));

vi.mock('@kitbag/core-design', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  StartFailedSnackbar: 'StartFailedSnackbar',
}));

vi.mock('@kitbag/core-state', () => ({
  useMetronome: (select: (state: typeof metronome) => unknown) =>
    select(metronome),
}));

const { MetronomeStartFailed } = await import('./MetronomeStartFailed.tsx');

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
  metronome.startFailedAt = FAILED_AT;
});

describe('a metronome Play the engine refused', () => {
  it('shows the failure above the transport, Try again starting again', () => {
    const props = shown(<MetronomeStartFailed bottomInset={BOTTOM_INSET} />);
    expect(props).toMatchObject({
      failedAt: FAILED_AT,
      bottom: BOTTOM_INSET + ABOVE_TRANSPORT,
      onTryAgain: metronome.start,
      onDismiss: metronome.dismissStartFailed,
    });
  });

  it('shows nothing once the failure is cleared', () => {
    metronome.startFailedAt = null;
    const props = shown(<MetronomeStartFailed bottomInset={BOTTOM_INSET} />);
    expect(props.failedAt).toBeNull();
  });
});
