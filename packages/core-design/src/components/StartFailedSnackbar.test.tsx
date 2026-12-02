// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, type ReactElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

import { TRY_AGAIN_LABEL } from '../actionLabels.ts';
import { START_FAILED_MESSAGE } from '../startFailedText.ts';
import { ThemeProvider } from '../ThemeProvider.tsx';

const timer = vi.hoisted(() => ({ started: vi.fn(() => () => undefined) }));

vi.mock('../snackbarTimer.ts', () => ({ startSnackbarTimer: timer.started }));

const { StartFailedSnackbar, useDropWhileAway } =
  await import('./StartFailedSnackbar.tsx');

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const FAILED_AT = 5_040;
const BOTTOM = 96;

function failure(failedAt: number | null) {
  return { failedAt, retry: vi.fn(), dismiss: vi.fn() };
}

function mount(element: ReactElement) {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(<ThemeProvider mode="dark">{element}</ThemeProvider>);
  });
  if (tree === undefined) throw new Error('not mounted');
  return tree;
}

function draw(failedAt: number | null) {
  const shown = failure(failedAt);
  const tree = mount(<StartFailedSnackbar failure={shown} bottom={BOTTOM} />);
  return { tree, ...shown };
}

function texts(tree: ReactTestRenderer): string[] {
  return tree.root
    .findAll((node) => typeof node.props.children === 'string')
    .map((node) => node.props.children as string);
}

function Screen({
  focused,
  dismiss,
}: {
  readonly focused: boolean;
  readonly dismiss: () => void;
}) {
  useDropWhileAway(focused, dismiss);
  return null;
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
    const { tree, retry } = draw(FAILED_AT);
    const action = tree.root.find(
      (node) =>
        node.props.accessibilityLabel === TRY_AGAIN_LABEL &&
        typeof node.props.onPress === 'function',
    );
    act(() => {
      (action.props.onPress as () => void)();
    });
    expect(retry).toHaveBeenCalledOnce();
  });

  it('is dismissed when the screen is left', () => {
    const { tree, dismiss } = draw(FAILED_AT);
    expect(dismiss).not.toHaveBeenCalled();
    act(() => {
      tree.unmount();
    });
    expect(dismiss).toHaveBeenCalledOnce();
  });
});

describe('a screen with focus', () => {
  it('drops a failure recorded elsewhere when it opens', () => {
    const dismiss = vi.fn();
    mount(<Screen focused dismiss={dismiss} />);
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it('drops the failure when another screen covers it', () => {
    const dismiss = vi.fn();
    const tree = mount(<Screen focused dismiss={dismiss} />);
    act(() => {
      tree.update(
        <ThemeProvider mode="dark">
          <Screen focused={false} dismiss={dismiss} />
        </ThemeProvider>,
      );
    });
    expect(dismiss).toHaveBeenCalledTimes(2);
  });

  it('keeps a failure recorded while it is covered for no one', () => {
    const dismiss = vi.fn();
    mount(<Screen focused={false} dismiss={dismiss} />);
    expect(dismiss).not.toHaveBeenCalled();
  });
});
