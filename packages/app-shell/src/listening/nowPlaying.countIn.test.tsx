// react-test-renderer is deprecated, but it alone runs effects with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useShownPlaying } from './nowPlaying.ts';
import {
  COUNT_END,
  installEngine,
  removeEngine,
  runEngineFrame,
  STOPPED,
} from './shownPlaying.test-helper.ts';

const ONE_FRAME_BEFORE_END = COUNT_END - 1;

const song = vi.hoisted(() => ({ countEndFrame: null as number | null }));

vi.mock('@kitbag/core-design', async () => {
  const { usePlayingEdge } =
    await import('../../../core-design/src/components/usePlayingEdge.ts');
  return { usePlayingEdge };
});

vi.mock('@kitbag/core-state', () => ({
  stemAdvancing: () => false,
  useShownSongId: () => null,
  useShownStemSetId: () => null,
  useLiveSongPlayer: (select: (state: unknown) => unknown) => select(song),
  useLiveStemPlayer: (select: (state: unknown) => unknown) =>
    select({ countEndFrame: null }),
}));

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const shown = { playing: false };
let renderer: ReactTestRenderer | undefined;

function Probe() {
  shown.playing = useShownPlaying('song');
  return null;
}

function startedAt(rendered: number): boolean {
  runEngineFrame(STOPPED, rendered);
  return shown.playing;
}

beforeEach(() => {
  installEngine();
  song.countEndFrame = COUNT_END;
  act(() => {
    renderer = create(createElement(Probe));
  });
});

afterEach(() => {
  act(() => renderer?.unmount());
  renderer = undefined;
  removeEngine();
});

describe('the shown row while its song counts in', () => {
  it('reads started one frame before the count end', () => {
    expect(startedAt(ONE_FRAME_BEFORE_END)).toBe(true);
  });

  it('reads not started on the count-end frame', () => {
    startedAt(ONE_FRAME_BEFORE_END);
    expect(startedAt(COUNT_END)).toBe(false);
  });
});
