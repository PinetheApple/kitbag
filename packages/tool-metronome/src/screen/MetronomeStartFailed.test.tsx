// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

import { ABOVE_TRANSPORT } from './snackbarPlacement.ts';

const BOTTOM_INSET = 24;

const metronome = vi.hoisted(() => ({
  failure: { failedAt: 5_040, retry: vi.fn(), dismiss: vi.fn() },
}));

vi.mock('@kitbag/core-design', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  StartFailedSnackbar: 'StartFailedSnackbar',
}));

vi.mock('@kitbag/core-state', () => ({
  useMetronomeStartFailure: () => metronome.failure,
}));

const { MetronomeStartFailed } = await import('./MetronomeStartFailed.tsx');

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe('a metronome Play the engine refused', () => {
  it('shows the failure above the transport', () => {
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = create(<MetronomeStartFailed bottomInset={BOTTOM_INSET} />);
    });
    expect(
      tree?.root.findByType('StartFailedSnackbar' as never).props,
    ).toMatchObject({
      failure: metronome.failure,
      bottom: BOTTOM_INSET + ABOVE_TRANSPORT,
    });
  });
});
