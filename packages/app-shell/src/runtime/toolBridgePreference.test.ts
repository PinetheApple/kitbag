import { NO_BRIDGE_CARDS } from '@kitbag/core-state';
import { describe, expect, it } from 'vitest';

import type { StoredPreference } from './storedPreference.ts';
import {
  BRIDGE_CARDS_KEY,
  parseBridgeCards,
  toolBridgedKey,
  toolBridgePersistence,
} from './toolBridgePreference.ts';

function memory() {
  const values = new Map<string, string>();
  const stored = (key: string): StoredPreference => ({
    read: () => values.get(key),
    write: (value) => {
      values.set(key, value);
    },
  });
  return { values, persistence: toolBridgePersistence(stored) };
}

describe('toolBridgePersistence', () => {
  it('keeps one done marker per tool', () => {
    const { values, persistence } = memory();

    persistence.markDone('tuner');

    expect(persistence.isDone('tuner')).toBe(true);
    expect(persistence.isDone('library')).toBe(false);
    expect([...values.keys()]).toEqual([toolBridgedKey('tuner')]);
  });

  it('reads back the cards it saved', () => {
    const { values, persistence } = memory();
    const cards = { notice: ['tuner'], fallback: ['library'], dismissed: [] };

    persistence.saveCards(cards);

    expect(values.has(BRIDGE_CARDS_KEY)).toBe(true);
    expect(persistence.loadCards()).toEqual(cards);
  });

  it.each([
    ['nothing stored', undefined],
    ['text that is not JSON', 'notice'],
    ['JSON of the wrong shape', '[1]'],
  ])('reads no cards from %s', (_, raw) => {
    expect(parseBridgeCards(raw)).toEqual(NO_BRIDGE_CARDS);
  });

  it('drops entries that are not tool ids', () => {
    expect(parseBridgeCards('{"notice":["tuner",3],"fallback":null}')).toEqual({
      ...NO_BRIDGE_CARDS,
      notice: ['tuner'],
    });
  });
});
