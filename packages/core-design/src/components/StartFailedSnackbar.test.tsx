// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

import { START_FAILED_MESSAGE, TRY_AGAIN_LABEL } from '../startFailedText.ts';
import { ThemeProvider } from '../ThemeProvider.tsx';

const timer = vi.hoisted(() => ({ started: vi.fn(() => () => undefined) }));

vi.mock('../snackbarTimer.ts', () => ({ startSnackbarTimer: timer.started }));

const { StartFailedSnackbar } = await import('./StartFailedSnackbar.tsx');

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const FAILED_AT = 5_040;
const BOTTOM = 96;

function draw(failedAt: number | null) {
  const onTryAgain = vi.fn();
  const onDismiss = vi.fn();
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(
      <ThemeProvider mode="dark">
        <StartFailedSnackbar
          failedAt={failedAt}
          bottom={BOTTOM}
          onTryAgain={onTryAgain}
          onDismiss={onDismiss}
        />
      </ThemeProvider>,
    );
  });
  if (tree === undefined) throw new Error('not mounted');
  return { tree, onTryAgain, onDismiss };
}

function texts(tree: ReactTestRenderer): string[] {
  return tree.root
    .findAll((node) => typeof node.props.children === 'string')
    .map((node) => node.props.children as string);
}

describe('the start-failed snackbar', () => {
  it('says the audio could not start and offers Try again', () => {
    const { tree } = draw(FAILED_AT);
    expect(texts(tree)).toEqual(
      expect.arrayContaining([START_FAILED_MESSAGE, TRY_AGAIN_LABEL]),
    );
  });

  it('shows nothing when no start failed', () => {
    const { tree } = draw(null);
    expect(texts(tree)).toEqual([]);
  });

  it('stays until dismissed rather than timing out', () => {
    timer.started.mockClear();
    draw(FAILED_AT);
    expect(timer.started).not.toHaveBeenCalled();
  });

  it('repeats the Play on Try again', () => {
    const { tree, onTryAgain } = draw(FAILED_AT);
    const action = tree.root.find(
      (node) =>
        node.props.accessibilityLabel === TRY_AGAIN_LABEL &&
        typeof node.props.onPress === 'function',
    );
    act(() => {
      (action.props.onPress as () => void)();
    });
    expect(onTryAgain).toHaveBeenCalledOnce();
  });

  it('is dismissed when the screen is left', () => {
    const { tree, onDismiss } = draw(FAILED_AT);
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => {
      tree.unmount();
    });
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
