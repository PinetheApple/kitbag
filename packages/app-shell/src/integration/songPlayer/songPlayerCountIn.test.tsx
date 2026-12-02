// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { KITBAG_HOST_OBJECT_KEY } from '@kitbag/core-native';
import { act } from 'react';
import type { ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { runFrame } from '@kitbag/core-state/src/testing/reanimatedDriver.ts';
import {
  mount,
  screen,
} from '@kitbag/tool-library/src/screen/SongPlayerScreen.mount.test-helper.ts';
import {
  display,
  resetScreenState,
} from '@kitbag/tool-library/src/screen/SongPlayerScreen.mocks.test-helper.ts';
import { useMixerFrame } from '@/listening/useMixerFrame';

vi.mock('@kitbag/tool-library/src/screen/EndedSetlistSnackbar.tsx', () => ({
  EndedSetlistSnackbar: () => null,
}));
vi.mock('@kitbag/tool-library/src/screen/SongClickChips.tsx', async () =>
  (
    await import('@kitbag/tool-library/src/screen/SongPlayerScreen.mocks.test-helper.ts')
  ).clickChipsMock(),
);
vi.mock('@kitbag/core-design', async (original) =>
  (
    await import('@kitbag/tool-library/src/screen/SongPlayerScreen.mocks.test-helper.ts')
  ).coreDesignMock(original),
);
vi.mock('@kitbag/core-state', async (original) => {
  const { formatClock, onMixerSeek, onSongStarting } =
    await original<typeof import('@kitbag/core-state')>();
  return {
    ...(await (
      await import('@kitbag/tool-library/src/screen/SongPlayerScreen.mocks.test-helper.ts')
    ).coreStateMock(original)),
    formatClock,
    onMixerSeek,
    onSongStarting,
  };
});

const COUNT_END = 96_000;
const BEFORE_COUNT_END = COUNT_END / 2;
const PLAYING = 1;
const NOT_PLAYING = 0;
const COUNTING_IN = 1;
const NOT_COUNTING_IN = 0;

let live: ReactTestRenderer | undefined;

function setHost(framesRendered: number, countingIn: number) {
  (globalThis as unknown as Record<string, unknown>)[KITBAG_HOST_OBJECT_KEY] = {
    mixer_position: 0,
    mixer_playing: NOT_PLAYING,
    frames_rendered: framesRendered,
    counting_in: countingIn,
  };
}

function frame() {
  act(() => {
    runFrame();
  });
}

function routes() {
  return { usePlayhead: useMixerFrame };
}

function playingOf(tree: ReactTestRenderer): { value: number } {
  return tree.root.findByType('PlayerTransport' as never).props.playing as {
    value: number;
  };
}

function mountScreen(): ReactTestRenderer {
  live = mount(true, routes());
  return live;
}

beforeEach(resetScreenState);

afterEach(() => {
  act(() => {
    live?.unmount();
  });
  live = undefined;
  Reflect.deleteProperty(globalThis, KITBAG_HOST_OBJECT_KEY);
});

describe('the single-song player through a count-in', () => {
  it('shows pause until the count ends', () => {
    display.countEndFrame = COUNT_END;
    setHost(0, COUNTING_IN);
    const playing = playingOf(mountScreen());
    frame();
    expect(playing.value).toBe(PLAYING);
    setHost(COUNT_END, NOT_COUNTING_IN);
    frame();
    expect(playing.value).toBe(NOT_PLAYING);
  });

  it('shows play once the count is paused before it ends', () => {
    display.countEndFrame = COUNT_END;
    setHost(0, COUNTING_IN);
    const tree = mountScreen();
    frame();
    display.countEndFrame = null;
    setHost(BEFORE_COUNT_END, NOT_COUNTING_IN);
    act(() => {
      tree.update(screen(true, routes()));
    });
    frame();
    expect(playingOf(tree).value).toBe(NOT_PLAYING);
  });
});
