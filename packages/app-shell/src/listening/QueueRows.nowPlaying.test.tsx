// react-test-renderer is deprecated, but it alone runs effects with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { KITBAG_HOST_OBJECT_KEY } from '@kitbag/core-native';
import type { SetlistSpot } from '@kitbag/core-state';
import { act, createElement, type ReactNode } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { runFrame } from '@kitbag/core-state/src/testing/reanimatedDriver.ts';

type Props = Record<string, unknown> & { readonly children?: ReactNode };

const SONG_ID = 4;
const SET_ID = 7;
const COUNT_END = 48000;
const COUNTING = COUNT_END / 2;
const COUNTED = COUNT_END * 2;
const SONG_FACTS = '3:10 · 120 BPM';
const STEM_FACTS = '4:02 · Gm';
const SPOT: SetlistSpot = { setlistName: 'Sunday', number: 2, of: 5 };

interface Player {
  readonly songId: number | null;
  readonly setId: number | null;
  readonly countEndFrame: number | null;
  readonly title: string;
}

const now = vi.hoisted(() => ({
  player: {} as Player,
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

vi.mock('@kitbag/core-state', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  useShownSongId: () => now.player.songId,
  useShownStemSetId: () => now.player.setId,
  useSongPlayer: (select: (state: Player) => unknown) => select(now.player),
  useLiveSongPlayer: (select: (state: Player) => unknown) => select(now.player),
  useLiveStemPlayer: (select: (state: Player) => unknown) => select(now.player),
  useLibrarySongs: () => ({}),
  useStemSongs: () => new Map(),
  useSetlistSpot: () => now.spot,
  queuedSongFacts: () => SONG_FACTS,
  stemFacts: () => STEM_FACTS,
}));

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const { NowPlaying } = await import('./QueueRows.tsx');

const PLAYING = 1;
const STOPPED = 0;

const engine = { mixer_playing: STOPPED, frames_rendered: 0 };
const hostSlot = globalThis as unknown as Record<string, unknown>;
let renderer: ReactTestRenderer | undefined;

function textOf(node: unknown): string {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node === null || typeof node !== 'object') return '';
  return textOf((node as { children?: unknown }).children ?? null);
}

function shownText(): string {
  return textOf(renderer?.toJSON() ?? null);
}

function song(countEndFrame: number | null = null): void {
  now.player = { songId: SONG_ID, setId: null, countEndFrame, title: 'Song' };
}

function stems(countEndFrame: number | null = null): void {
  now.player = { songId: null, setId: SET_ID, countEndFrame, title: 'Stems' };
}

function mount(): string {
  act(() => {
    renderer = create(createElement(NowPlaying));
  });
  return shownText();
}

function frame(playing: number, rendered = 0): string {
  engine.mixer_playing = playing;
  engine.frames_rendered = rendered;
  act(runFrame);
  return shownText();
}

beforeEach(() => {
  engine.mixer_playing = STOPPED;
  engine.frames_rendered = 0;
  hostSlot[KITBAG_HOST_OBJECT_KEY] = engine;
  now.spot = null;
});

afterEach(() => {
  act(() => renderer?.unmount());
  renderer = undefined;
  Reflect.deleteProperty(hostSlot, KITBAG_HOST_OBJECT_KEY);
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
