import type { Preferences } from '@kitbag/core-db';
import type { LastToolPersistence, LastToolTile } from '@kitbag/core-state';

import { storedPreference, type StoredPreference } from './storedPreference';

const KEY = 'last_tool';
const TILE_KEY = 'last_tool_tile';
const TEXT_FIELDS = ['toolId', 'name', 'icon', 'route'] as const;

interface StoredTile extends LastToolTile {
  readonly toolId: string;
}

const isText = (value: unknown) => typeof value === 'string';

function isStoredTile(value: unknown): value is StoredTile {
  if (typeof value !== 'object' || value === null) return false;
  const summary: unknown = Reflect.get(value, 'summary');
  return (
    TEXT_FIELDS.every((field) => isText(Reflect.get(value, field))) &&
    (summary === undefined || isText(summary))
  );
}

function decodeTile(
  toolId: string,
  stored: string | undefined,
): LastToolTile | undefined {
  if (stored === undefined) return undefined;
  try {
    const value: unknown = JSON.parse(stored);
    return isStoredTile(value) && value.toolId === toolId ? value : undefined;
  } catch {
    return undefined;
  }
}

export function lastToolPersistence(
  id: StoredPreference,
  tile: StoredPreference,
): LastToolPersistence {
  return {
    load: id.read,
    save: id.write,
    loadTile: (toolId) => decodeTile(toolId, tile.read()),
    saveTile: (toolId, value) => {
      tile.write(JSON.stringify({ ...value, toolId }));
    },
  };
}

export function lastToolPreference(
  preferences: () => Preferences,
): LastToolPersistence {
  return lastToolPersistence(
    storedPreference(preferences, KEY, 'last-used tool'),
    storedPreference(preferences, TILE_KEY, 'last-used tool tile'),
  );
}
