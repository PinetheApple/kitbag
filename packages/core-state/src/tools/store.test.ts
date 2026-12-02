import { describe, expect, it, vi } from 'vitest';

import { createToolSwitchesStore, type ToolsPersistence } from './store.ts';

function fakePersistence(initial: readonly string[] = []) {
  const save = vi.fn<ToolsPersistence['save']>();
  const persistence: ToolsPersistence = {
    load: () => initial,
    loadFor: () => [],
    save,
  };
  return { persistence, save };
}

describe('tools store', () => {
  it('has every tool on before anything is switched off', () => {
    expect(createToolSwitchesStore().getState().off).toEqual([]);
  });

  it('restores the tools storage remembered as off', () => {
    const { persistence } = fakePersistence(['tuner']);
    expect(createToolSwitchesStore(persistence).getState().off).toEqual([
      'tuner',
    ]);
  });

  it('records and saves the tools now off', () => {
    const { persistence, save } = fakePersistence();
    const store = createToolSwitchesStore(persistence);
    store.getState().setOff(['stems']);
    expect(store.getState().off).toEqual(['stems']);
    expect(save).toHaveBeenCalledWith(['stems']);
  });

  it('survives a restart through the same storage', () => {
    let stored: readonly string[] = [];
    const persistence: ToolsPersistence = {
      load: () => stored,
      loadFor: () => [],
      save: (off) => {
        stored = off;
      },
    };
    createToolSwitchesStore(persistence).getState().setOff(['library']);
    expect(createToolSwitchesStore(persistence).getState().off).toEqual([
      'library',
    ]);
  });

  it('reads the switches of downloaded tools once their ids are known', () => {
    const loadFor = vi.fn<ToolsPersistence['loadFor']>((ids) =>
      ids.filter((id) => id === 'drone'),
    );
    const store = createToolSwitchesStore({
      load: () => ['tuner'],
      loadFor,
      save: vi.fn(),
    });
    store.getState().loadSwitches(['drone', 'chords']);
    expect(store.getState().off).toEqual(['tuner', 'drone']);
    store.getState().loadSwitches(['drone']);
    expect(loadFor).toHaveBeenCalledOnce();
  });

  it('leaves a switch already set in this session alone', () => {
    const store = createToolSwitchesStore({
      load: () => [],
      loadFor: (ids) => ids,
      save: vi.fn(),
    });
    store.getState().setOff(['drone']);
    store.getState().loadSwitches(['drone']);
    expect(store.getState().off).toEqual(['drone']);
  });

  it('leaves a switch turned on in this session on over a stored off', () => {
    const store = createToolSwitchesStore({
      load: () => [],
      loadFor: (ids) => ids,
      save: vi.fn(),
    });
    store.getState().setOff(['drone']);
    store.getState().setOff([]);
    store.getState().loadSwitches(['drone']);
    expect(store.getState().off).toEqual([]);
  });
});
