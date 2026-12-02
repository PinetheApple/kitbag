// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { KITBAG_HOST_OBJECT_KEY } from '@kitbag/core-native';
import { act } from 'react';
import type { ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { runFrame } from '@kitbag/core-state/src/testing/reanimatedDriver.ts';
import { mount } from '@kitbag/tool-library/src/screen/SongPlayerScreen.mount.test-helper.ts';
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
const NOT_PLAYING = 0;

let live: ReactTestRenderer | undefined;

function setHost(framesRendered: number) {
  (globalThis as unknown as Record<string, unknown>)[KITBAG_HOST_OBJECT_KEY] = {
    mixer_position: 0,
    mixer_playing: NOT_PLAYING,
    frames_rendered: framesRendered,
    counting_in: 0,
  };
}

function frame() {
  act(() => {
    runFrame();
  });
}

function playButton(): { value: number } {
  live = mount(true, { usePlayhead: useMixerFrame });
  return live.root.findByType('PlayerTransport' as never).props.playing as {
    value: number;
  };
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
    setHost(0);
    const playing = playButton();
    frame();
    expect(playing.value).toBe(1);
    setHost(COUNT_END);
    frame();
    expect(playing.value).toBe(0);
  });
});
