// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@kitbag/core-design', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  Snackbar: 'Snackbar',
}));

const { SKIP, SKIPPED_STEM_SONG } = await import('@kitbag/core-state');
const { QUEUE_TEXT } = await import('@kitbag/core-design');
const { SkippedSongSnackbar } = await import('./SkippedSongSnackbar.tsx');

const onDone = vi.fn();
const onOpenPlayerTool = vi.fn();

function snackbar(notice: Parameters<typeof SkippedSongSnackbar>[0]['notice']) {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(
      createElement(SkippedSongSnackbar, {
        notice,
        bottomInset: 0,
        onDone,
        onOpenPlayerTool,
      }),
    );
  });
  return tree?.root.find((node) => node.type === ('Snackbar' as never));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('the skip snackbar on the metronome', () => {
  it('names the song stepped over and opens its tool page', () => {
    const bar = snackbar({
      shownAt: 1,
      absent: {
        kind: 'stems',
        skip: {
          reason: SKIP.absent,
          titles: ['Goodness of God'],
          tools: ['Stem songs'],
          kinds: ['stems'],
        },
      },
    });
    expect(bar?.props.message).toBe(
      'Skipped Goodness of God: Stem songs is not installed',
    );
    expect(bar?.props.actionLabel).toBe(QUEUE_TEXT.open);
    act(() => {
      (bar?.props.onAction as () => void)();
    });
    expect(onOpenPlayerTool).toHaveBeenCalledExactlyOnceWith('stems');
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('says a deleted song was skipped, with no action', () => {
    const bar = snackbar({ shownAt: 1, absent: null });
    expect(bar?.props.message).toBe(SKIPPED_STEM_SONG);
    expect(bar?.props.actionLabel).toBeUndefined();
  });
});
