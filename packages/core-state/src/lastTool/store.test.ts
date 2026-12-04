import { describe, expect, it, vi } from 'vitest';

import {
  createLastToolStore,
  type LastToolPersistence,
  type LastToolTile,
} from './store.ts';

const DRONE_ID = 'drone';
const DRONE_TILE: LastToolTile = {
  name: 'Drone',
  icon: 'sound',
  route: '/t/drone',
  summary: 'Reference tones under your playing',
};

function fakePersistence(initial?: string, tile?: LastToolTile) {
  const save = vi.fn<(toolId: string) => void>();
  const saveTile = vi.fn<(toolId: string, tile: LastToolTile) => void>();
  const persistence: LastToolPersistence = {
    load: () => initial,
    save,
    loadTile: () => tile,
    saveTile,
  };
  return { persistence, save, saveTile };
}

describe('last-used tool', () => {
  it('starts with nothing to continue when storage is empty', () => {
    const { persistence } = fakePersistence();
    expect(createLastToolStore(persistence).getState().toolId).toBeUndefined();
  });

  it('restores the tool storage remembered', () => {
    const { persistence } = fakePersistence('metronome');
    expect(createLastToolStore(persistence).getState().toolId).toBe(
      'metronome',
    );
  });

  it('records and saves the tool just opened', () => {
    const { persistence, save } = fakePersistence();
    const store = createLastToolStore(persistence);
    store.getState().markUsed('metronome');
    expect(store.getState().toolId).toBe('metronome');
    expect(save).toHaveBeenCalledWith('metronome');
  });

  it('skips the write when the same tool is reopened', () => {
    const { persistence, save } = fakePersistence('metronome');
    createLastToolStore(persistence).getState().markUsed('metronome');
    expect(save).not.toHaveBeenCalled();
  });

  it('records and saves the tile of a tool opened with one', () => {
    const { persistence, saveTile } = fakePersistence();
    const store = createLastToolStore(persistence);
    store.getState().markUsed(DRONE_ID, DRONE_TILE);
    expect(store.getState().tile).toEqual(DRONE_TILE);
    expect(saveTile).toHaveBeenCalledExactlyOnceWith(DRONE_ID, DRONE_TILE);
  });

  it('restores the remembered tile, and drops it when a tool without one opens', () => {
    const { persistence, saveTile } = fakePersistence(DRONE_ID, DRONE_TILE);
    const store = createLastToolStore(persistence);
    expect(store.getState().tile).toEqual(DRONE_TILE);

    store.getState().markUsed(DRONE_ID, { ...DRONE_TILE });
    expect(saveTile).not.toHaveBeenCalled();

    store.getState().markUsed('metronome');
    expect(store.getState().tile).toBeUndefined();
  });
});
