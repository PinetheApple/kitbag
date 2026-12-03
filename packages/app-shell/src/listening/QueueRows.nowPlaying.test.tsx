// react-test-renderer is deprecated, but it alone runs effects with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import type { SetlistSpot } from '@kitbag/core-state';
import { act, createElement, type ReactNode } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  COUNT_END,
  COUNTED,
  COUNTING,
  engine,
  installEngine,
  PLAYING,
  removeEngine,
  runEngineFrame,
  STOPPED,
  textOf,
} from './shownPlaying.test-helper.ts';

type Props = Record<string, unknown> & { readonly children?: ReactNode };

const SONG_ID = 4;
const NEXT_SONG_ID = SONG_ID + 1;
const SET_ID = 7;
const SONG_FACTS = '3:10 · 120 BPM';
const NEXT_SONG_FACTS = '2:45 · 96 BPM';
const STEM_FACTS = '4:02 · Gm';
const SPOT: SetlistSpot = { setlistName: 'Sunday', number: 2, of: 5 };

interface Player {
  readonly status: string;
  readonly songId?: number | null;
  readonly setId?: number | null;
  readonly countEndFrame: number | null;
  readonly title: string;
  readonly advancedTo?: number | null;
}

const IDLE: Player = { status: 'idle', countEndFrame: null, title: '' };

const now = vi.hoisted(() => ({
  song: {} as Player,
  stem: {} as Player,
  spot: null as SetlistSpot | null,
}));

vi.mock('@kitbag/core-design', async (original) => {
  const { createElement: h } = await import('react');
  return {
    ...(await original<Record<string, unknown>>()),
    Badge: () => null,
    SectionHeader: () => null,
    RowText: (props: Props) => h('b', null, props.subtitle as string),
    createThemedStyles: () => () => ({}),
    usePlainRowStyles: () => ({}),
  };
});

vi.mock('@kitbag/core-state', async (original) => {
  const { shownSongFrom } = await import('./shownPlaying.test-helper.ts');
  return {
    ...(await original<Record<string, unknown>>()),
    useShownSong: () => shownSongFrom(now.song, now.stem),
    useSongPlayer: (select: (state: Player) => unknown) => select(now.song),
    useLiveSongPlayer: (select: (state: Player) => unknown) => select(now.song),
    useLiveStemPlayer: (select: (state: Player) => unknown) => select(now.stem),
    useLibrarySongs: () => ({}),
    useStemSongs: () => new Map(),
    useSetlistSpot: () => now.spot,
    queuedSongFacts: (queued: { readonly id: number }) =>
      queued.id === NEXT_SONG_ID ? NEXT_SONG_FACTS : SONG_FACTS,
    stemFacts: () => STEM_FACTS,
  };
});

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const { NowPlaying } = await import('./QueueRows.tsx');

let renderer: ReactTestRenderer | undefined;

function shownText(): string {
  return textOf(renderer?.toJSON() ?? null);
}

function song(countEndFrame: number | null = null, id = SONG_ID): void {
  now.song = { status: 'ready', songId: id, countEndFrame, title: 'Song' };
  now.stem = IDLE;
}

function stems(countEndFrame: number | null = null): void {
  now.song = IDLE;
  now.stem = { status: 'ready', setId: SET_ID, countEndFrame, title: 'Stems' };
}

function advancingStems(): void {
  now.song = IDLE;
  now.stem = {
    status: 'loading',
    setId: SET_ID,
    countEndFrame: null,
    title: 'Stems',
    advancedTo: SET_ID,
  };
}

function mount(): string {
  act(() => {
    renderer = create(createElement(NowPlaying));
  });
  return shownText();
}

function rerender(): string {
  act(() => {
    renderer?.update(createElement(NowPlaying));
  });
  return shownText();
}

function frame(playing: number, rendered = 0): string {
  runEngineFrame(playing, rendered);
  return shownText();
}

beforeEach(() => {
  installEngine();
  now.spot = null;
});

afterEach(() => {
  act(() => renderer?.unmount());
  renderer = undefined;
  removeEngine();
});

describe('the now-playing row of a paused track', () => {
  it('says Paused for a single song', () => {
    song();
    mount();
    expect(frame(STOPPED)).toBe(`Paused · ${SONG_FACTS}`);
  });

  it('says Paused for a stem song', () => {
    stems();
    mount();
    expect(frame(STOPPED)).toBe(`Paused · ${STEM_FACTS}`);
  });

  it('keeps the setlist spot for a paused stem song', () => {
    stems();
    now.spot = SPOT;
    mount();
    expect(frame(STOPPED)).toBe('Paused · Sunday · 2 of 5');
  });

  it('says Playing again on resume', () => {
    song();
    mount();
    frame(STOPPED);
    expect(frame(PLAYING)).toBe(`Playing · ${SONG_FACTS}`);
  });
});

describe('the now-playing row of a playing track', () => {
  it('says Playing for a single song', () => {
    song();
    mount();
    expect(frame(PLAYING)).toBe(`Playing · ${SONG_FACTS}`);
  });

  it('says Playing for a stem song in a setlist', () => {
    stems();
    now.spot = SPOT;
    mount();
    expect(frame(PLAYING)).toBe('Playing · Sunday · 2 of 5');
  });

  it('says Paused once a playing stem song pauses', () => {
    stems();
    mount();
    frame(PLAYING);
    expect(frame(STOPPED)).toBe(`Paused · ${STEM_FACTS}`);
  });
});

describe('the now-playing row during a count-in', () => {
  it('says Playing until the count ends, for a single song', () => {
    song(COUNT_END);
    mount();
    expect(frame(STOPPED, COUNTING)).toBe(`Playing · ${SONG_FACTS}`);
    expect(frame(STOPPED, COUNTED)).toBe(`Paused · ${SONG_FACTS}`);
  });

  it('says Playing until the count ends, for a stem song', () => {
    stems(COUNT_END);
    mount();
    expect(frame(STOPPED, COUNTING)).toBe(`Playing · ${STEM_FACTS}`);
    expect(frame(STOPPED, COUNTED)).toBe(`Paused · ${STEM_FACTS}`);
  });
});

describe('the now-playing row during a setlist advance', () => {
  it('says Playing while the next stem song loads', () => {
    advancingStems();
    mount();
    expect(frame(STOPPED)).toBe(`Playing · ${STEM_FACTS}`);
  });
});

describe('the now-playing row before the first frame', () => {
  it('says Paused at mount with no Playing frame', () => {
    stems();
    expect(mount()).toBe(`Paused · ${STEM_FACTS}`);
    expect(frame(STOPPED)).toBe(`Paused · ${STEM_FACTS}`);
  });

  it('says Playing at mount for a playing song', () => {
    engine.mixer_playing = PLAYING;
    song();
    expect(mount()).toBe(`Playing · ${SONG_FACTS}`);
  });

  it('says Playing at mount for a song counting in', () => {
    engine.frames_rendered = COUNTING;
    song(COUNT_END);
    expect(mount()).toBe(`Playing · ${SONG_FACTS}`);
  });
});

describe('the now-playing row across a track change', () => {
  it('follows the next song when a paused song gives way to a playing one', () => {
    song();
    mount();
    expect(frame(STOPPED)).toBe(`Paused · ${SONG_FACTS}`);
    song(null, NEXT_SONG_ID);
    rerender();
    expect(frame(PLAYING)).toBe(`Playing · ${NEXT_SONG_FACTS}`);
  });

  it('follows a stem song that takes over from a paused song', () => {
    song();
    mount();
    expect(frame(STOPPED)).toBe(`Paused · ${SONG_FACTS}`);
    engine.mixer_playing = PLAYING;
    stems();
    expect(rerender()).toBe(`Playing · ${STEM_FACTS}`);
    expect(frame(PLAYING)).toBe(`Playing · ${STEM_FACTS}`);
  });
});
