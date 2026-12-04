import type { ToolHost } from '@kitbag/core-plugin-api';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const world = vi.hoisted(() => ({
  locked: undefined as string | undefined,
  subtext: undefined as string | undefined,
}));

vi.mock('./screen/PlayAlongMiniPlayer.tsx', () => ({
  PlayAlongMiniPlayer: () => null,
  usePlayAlongMiniShown: () => false,
  useLockedSubtext: () => world.locked,
}));
vi.mock('./screen/PlayAlongScreen.tsx', () => ({
  PlayAlongScreen: () => null,
}));

const { register } = await import('./register.ts');
const { UNLOCKED_SUBTEXT } = await import('./logic/homeSubtext.ts');

const HOST = { engine: {}, store: {} } as unknown as ToolHost<unknown>;
const { useHomeSubtext } = register(HOST);

function Subtext() {
  world.subtext = useHomeSubtext();
  return null;
}

function subtextOf(locked: string | undefined): string | undefined {
  world.locked = locked;
  renderToStaticMarkup(createElement(Subtext));
  return world.subtext;
}

describe('the Play along Home subtext', () => {
  it('says what Play along does when nothing is locked', () => {
    expect(subtextOf(undefined)).toBe(UNLOCKED_SUBTEXT);
  });

  it('names the lock while one holds', () => {
    expect(subtextOf('Locked · Spotify')).toBe('Locked · Spotify');
  });
});
