import { KITBAG_HOST_OBJECT_KEY } from '@kitbag/core-native';
import { act } from 'react';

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

export function runEngineFrame(playing: number, rendered = 0): void {
  engine.mixer_playing = playing;
  engine.frames_rendered = rendered;
  act(runFrame);
}
