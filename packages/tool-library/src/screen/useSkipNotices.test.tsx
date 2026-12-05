// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Listener = (
  state: { arrival: { serial: number } | null },
  previous: { arrival: { serial: number } | null },
) => void;

const arrivals = vi.hoisted(() => ({
  listeners: new Set<Listener>(),
  serial: 0,
}));
const skipNoticeOf = vi.hoisted(() => vi.fn());
const repeatsAll = vi.hoisted(() => vi.fn(() => false));

vi.mock('@kitbag/core-state', () => ({
  arrivalStore: {
    subscribe: (listener: Listener) => {
      arrivals.listeners.add(listener);
      return () => arrivals.listeners.delete(listener);
    },
  },
  skipNoticeOf,
  repeatsAll,
}));

const { QUEUE_TEXT } = await import('@kitbag/core-design');
const { useSkipNotices } = await import('./useSkipNotices.ts');

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const show = vi.fn();
const onOpenPlayerTool = vi.fn();
let tree: ReactTestRenderer | undefined;

function Probe({ following }: { readonly following: boolean }) {
  useSkipNotices(following, show, onOpenPlayerTool);
  return null;
}

function mount(following: boolean) {
  act(() => {
    tree = create(createElement(Probe, { following }));
  });
}

function arrive() {
  const previous = { arrival: { serial: arrivals.serial } };
  arrivals.serial++;
  const state = { arrival: { serial: arrivals.serial } };
  for (const listener of arrivals.listeners) listener(state, previous);
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  act(() => {
    tree?.unmount();
  });
});

describe('the song player after songs were skipped', () => {
  it('names an absent song and opens its tool page', () => {
    skipNoticeOf.mockReturnValue({
      message: 'Skipped Way Maker: Stem songs is not installed',
      absentKind: 'stems',
    });
    mount(true);
    arrive();
    const [[content]] = show.mock.calls as [
      [{ message: string; action?: { label: string; onPress: () => void } }],
    ];
    expect(content.message).toBe(
      'Skipped Way Maker: Stem songs is not installed',
    );
    expect(content.action?.label).toBe(QUEUE_TEXT.open);
    content.action?.onPress();
    expect(onOpenPlayerTool).toHaveBeenCalledExactlyOnceWith('stems');
  });

  it('asks whether Repeat all is on when it says why playback stopped', () => {
    skipNoticeOf.mockReturnValue(null);
    repeatsAll.mockReturnValue(true);
    mount(true);
    arrive();
    expect(skipNoticeOf).toHaveBeenCalledWith(expect.anything(), true);
  });

  it('leaves other skips and plain arrivals alone', () => {
    skipNoticeOf.mockReturnValue({ message: 'Skipped', absentKind: null });
    mount(true);
    arrive();
    skipNoticeOf.mockReturnValue(null);
    arrive();
    expect(show).not.toHaveBeenCalled();
  });

  it('says nothing while the song player is not following', () => {
    skipNoticeOf.mockReturnValue({ message: 'Skipped', absentKind: 'stems' });
    mount(false);
    arrive();
    expect(show).not.toHaveBeenCalled();
  });
});
