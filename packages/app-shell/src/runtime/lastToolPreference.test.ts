import type { Preferences } from '@kitbag/core-db';
import { describe, expect, it, vi } from 'vitest';

import {
  lastToolPreference,
  toolSubtextPreference,
} from './lastToolPreference.ts';

function memoryPreferences(): Preferences {
  const data = new Map<string, string>();
  return {
    get: (key) => data.get(key),
    set: (key, value) => {
      data.set(key, value);
      return Promise.resolve();
    },
  };
}

describe("downloaded tools' Home subtexts on the database", () => {
  it('survive a reload', () => {
    const preferences = memoryPreferences();
    const subtexts = { chords: 'C major · 80% last time' };
    toolSubtextPreference(() => preferences).save(subtexts);
    expect(toolSubtextPreference(() => preferences).load()).toEqual(subtexts);
  });

  it('keep only the text entries of a damaged store', async () => {
    const preferences = memoryPreferences();
    await preferences.set('tool_home_subtexts', '{"chords":"C major","bad":3}');
    expect(toolSubtextPreference(() => preferences).load()).toEqual({
      chords: 'C major',
    });
  });
});

describe('last-used tool on the database', () => {
  it('survives a reload', () => {
    const preferences = memoryPreferences();
    lastToolPreference(() => preferences).save('tuner');
    expect(lastToolPreference(() => preferences).load()).toBe('tuner');
  });

  it('remembers the tile of the tool it was saved for, and no other', () => {
    const preferences = memoryPreferences();
    const tile = { name: 'Drone', icon: 'sound', route: '/t/drone' };
    lastToolPreference(() => preferences).saveTile('drone', tile);
    const reloaded = lastToolPreference(() => preferences);
    expect(reloaded.loadTile('drone')).toMatchObject(tile);
    expect(reloaded.loadTile('chords')).toBeUndefined();
  });

  it('has no tile when the stored one cannot be read', async () => {
    const preferences = memoryPreferences();
    await preferences.set('last_tool_tile', '{"toolId":"drone"');
    expect(
      lastToolPreference(() => preferences).loadTile('drone'),
    ).toBeUndefined();
  });

  it('has nothing to continue, and does not throw, when the database will not open', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const persistence = lastToolPreference(() => {
      throw new Error('cannot open');
    });
    expect(persistence.load()).toBeUndefined();
    expect(() => {
      persistence.save('tuner');
    }).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('reports a write that fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failing: Preferences = {
      get: () => undefined,
      set: () => Promise.reject(new Error('disk full')),
    };
    lastToolPreference(() => failing).save('tuner');
    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledTimes(1);
    });
    warn.mockRestore();
  });
});
