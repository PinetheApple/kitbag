// react-test-renderer is deprecated, but it mounts the hook with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@kitbag/core-state', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  useLibrarySongs: () => ({ stems: new Map(), songs: new Map() }),
}));

const { ARRIVAL, arrivalStore, SKIP } = await import('@kitbag/core-state');
const { useArrivalFollow } = await import('./advanceFollow.ts');

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SET_ID = 9;
const routes = {
  onOpenStemSet: vi.fn(),
  onOpenSong: vi.fn(),
  onOpenMetronome: vi.fn(),
  onNotice: vi.fn(),
};
const show = vi.fn();
const onOpenPlayerTool = vi.fn();
let tree: ReactTestRenderer | undefined;

function Probe() {
  useArrivalFollow({
    following: true,
    setId: SET_ID,
    routes,
    show,
    onOpenPlayerTool,
  });
  return null;
}

afterEach(() => {
  act(() => {
    tree?.unmount();
  });
  arrivalStore.setState({ arrival: null });
});

describe('the stem player after it skipped an absent song', () => {
  it('shows a snackbar whose OPEN opens that tool page', () => {
    act(() => {
      tree = create(createElement(Probe));
    });
    act(() => {
      arrivalStore.setState({
        arrival: {
          kind: ARRIVAL.playing,
          serial: 1,
          song: { kind: 'stems', id: SET_ID },
          place: null,
          skipped: {
            reason: SKIP.absent,
            titles: ['Promises'],
            tools: ['Songs'],
            kinds: ['song'],
          },
          inApp: false,
        },
      });
    });
    const [[content]] = show.mock.calls as [
      [{ message: string; action?: { onPress: () => void } }],
    ];
    expect(content.message).toBe('Skipped Promises: Songs is not installed');
    content.action?.onPress();
    expect(onOpenPlayerTool).toHaveBeenCalledExactlyOnceWith('song');
  });
});
