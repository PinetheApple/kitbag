import type { QueuedSong } from '@kitbag/core-db';
import { KITBAG_HOST_OBJECT_KEY } from '@kitbag/core-native';
import { act } from 'react';

import { shownSongOf } from '../../../core-state/src/playOrder/nowPlaying.ts';
import {
  songShown,
  stemShown,
} from '../../../core-state/src/playOrder/shown.ts';
import type { SongPlayerStore } from '../../../core-state/src/songPlayer/store.ts';
import type { StemPlayerStore } from '../../../core-state/src/stemPlayer/store.ts';
import { runFrame } from '../../../core-state/src/testing/reanimatedDriver.ts';

export const PLAYING = 1;
export const STOPPED = 0;
export const COUNT_END = 48000;
export const COUNTING = COUNT_END / 2;
export const COUNTED = COUNT_END * 2;

export const engine = { mixer_playing: STOPPED, frames_rendered: 0 };
const hostSlot = globalThis as unknown as Record<string, unknown>;

export function textOf(node: unknown): string {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node === null || typeof node !== 'object') return '';
  return textOf((node as { children?: unknown }).children ?? null);
}

export function installEngine(): void {
  engine.mixer_playing = STOPPED;
  engine.frames_rendered = 0;
  hostSlot[KITBAG_HOST_OBJECT_KEY] = engine;
}

export function removeEngine(): void {
  Reflect.deleteProperty(hostSlot, KITBAG_HOST_OBJECT_KEY);
}

interface PlayerFacts {
  readonly status?: string;
  readonly songId?: number | null;
  readonly setId?: number | null;
  readonly advancedTo?: number | null;
}

export function shownSongFrom(
  song: PlayerFacts,
  stem: PlayerFacts,
): QueuedSong | null {
  return shownSongOf(
    stemShown(stem as StemPlayerStore) ? (stem.setId ?? null) : null,
    songShown(song as SongPlayerStore) ? (song.songId ?? null) : null,
  );
}

export function runEngineFrame(playing: number, rendered = 0): void {
  engine.mixer_playing = playing;
  engine.frames_rendered = rendered;
  act(runFrame);
}
