import {
  KB_RESULT,
  KB_TONE_TIMBRE,
  KB_TONE_VOICE,
  KB_TONE_VOICING,
} from '@kitbag/core-native';
import { describe, expect, it, vi } from 'vitest';

import { settle } from '../tuner/store.test-helper.ts';
import {
  AUDITION_MS,
  createInstrumentStore,
  type InstrumentCommands,
} from './store.ts';

const { KB_TONE_TIMBRE_PIANO: PIANO, KB_TONE_TIMBRE_GUITAR: GUITAR } =
  KB_TONE_TIMBRE;
const {
  KB_TONE_TIMBRE_SINE: SINE,
  KB_TONE_TIMBRE_REED: REED,
  KB_TONE_TIMBRE_STRINGS: STRINGS,
} = KB_TONE_TIMBRE;
const DRONE = KB_TONE_VOICE.KB_TONE_VOICE_DRONE;
const NOTE = KB_TONE_VOICE.KB_TONE_VOICE_NOTE;
const { KB_OK, KB_ERROR_BUSY, KB_ERROR_INVALID_ARGUMENT } = KB_RESULT;
const A3 = 57;
const NOT_A_TIMBRE = 99;
const ROOT_VOICING = KB_TONE_VOICING.KB_TONE_VOICING_ROOT;
const UNISON = 0;

type Call = readonly unknown[];

function setup(
  opts: { loadResult?: number | 'reject'; sounding?: boolean } = {},
) {
  const calls: Call[] = [];
  let loadResult = opts.loadResult ?? KB_OK;
  const answer =
    (name: string) =>
    (...args: unknown[]): Promise<number> => {
      calls.push([name, ...args]);
      return Promise.resolve(KB_OK);
    };
  const commands: InstrumentCommands = {
    toneLoadInstrument: (timbre, instrument) => {
      calls.push(['toneLoadInstrument', timbre, instrument]);
      return loadResult === 'reject'
        ? Promise.reject(new Error('unpack failed'))
        : Promise.resolve(loadResult);
    },
    toneSetTimbre: answer('toneSetTimbre'),
    toneSetNote: answer('toneSetNote'),
    toneSetInterval: answer('toneSetInterval'),
    toneSetVoicing: answer('toneSetVoicing'),
    tonePlay: answer('tonePlay'),
  };
  const store = createInstrumentStore({
    commands: () => commands,
    sounding: () => opts.sounding ?? false,
    wait: () => Promise.resolve(),
  });
  return {
    store,
    calls,
    failLoads: (result: number | 'reject') => {
      loadResult = result;
    },
  };
}

const timbreOnBoth = (id: number): Call[] => [
  ['toneSetTimbre', DRONE, id],
  ['toneSetTimbre', NOTE, id],
];

describe('the shared instrument', () => {
  it('is Piano on a fresh install', () => {
    expect(setup().store.getState().instrument).toBe(PIANO);
  });

  it('loads Piano, then puts it on both voices at startup', async () => {
    const { store, calls } = setup();
    await store.getState().push();
    expect(calls).toEqual([
      ['toneLoadInstrument', PIANO, 'piano'],
      ...timbreOnBoth(PIANO),
    ]);
  });

  it('round-trips a pick: the next reader sees it and both voices play it', async () => {
    const { store, calls } = setup();
    await store.getState().set(GUITAR);
    expect(store.getState().instrument).toBe(GUITAR);
    expect(calls).toEqual([
      ['toneLoadInstrument', GUITAR, 'guitar'],
      ...timbreOnBoth(GUITAR),
    ]);
  });

  it('loads nothing for a synthesised instrument', async () => {
    const { store, calls } = setup();
    await store.getState().set(SINE);
    expect(calls).toEqual(timbreOnBoth(SINE));
  });

  it('loads each recording once', async () => {
    const { store, calls } = setup();
    await store.getState().set(GUITAR);
    calls.length = 0;
    await store.getState().set(SINE);
    await store.getState().set(GUITAR);
    expect(calls.filter(([name]) => name === 'toneLoadInstrument')).toEqual([]);
  });

  it('maps a retired timbre on the way in', async () => {
    const { store } = setup();
    await store.getState().set(REED);
    expect(store.getState().instrument).toBe(STRINGS);
  });

  it('ignores a value that is no timbre', async () => {
    const { store, calls } = setup();
    await store.getState().set(NOT_A_TIMBRE);
    expect(store.getState().instrument).toBe(PIANO);
    expect(calls).toEqual([]);
  });

  it('records a voice the engine stays busy on', async () => {
    const busy = vi.fn(() => Promise.resolve(KB_ERROR_BUSY));
    const busyStore = createInstrumentStore({
      commands: () => ({
        toneLoadInstrument: () => Promise.resolve(KB_OK),
        toneSetTimbre: busy,
        toneSetNote: busy,
        toneSetInterval: busy,
        toneSetVoicing: busy,
        tonePlay: busy,
      }),
      sounding: () => false,
      wait: () => Promise.resolve(),
    });
    await busyStore.getState().set(SINE);
    expect(busyStore.getState().pushError).toBe(KB_ERROR_BUSY);
  });
});

describe('a failed load', () => {
  it.each([KB_ERROR_INVALID_ARGUMENT, 'reject'] as const)(
    'keeps the pick on the placeholder and retries next time (%s)',
    async (failure) => {
      const { store, calls, failLoads } = setup({ loadResult: failure });
      await expect(store.getState().set(GUITAR)).resolves.toBeUndefined();
      expect(store.getState().instrument).toBe(GUITAR);
      expect(store.getState().pushError).toBeNull();
      expect(calls).toEqual([
        ['toneLoadInstrument', GUITAR, 'guitar'],
        ...timbreOnBoth(GUITAR),
      ]);
      failLoads(KB_OK);
      calls.length = 0;
      await store.getState().set(GUITAR);
      expect(calls[0]).toEqual(['toneLoadInstrument', GUITAR, 'guitar']);
    },
  );

  it('survives a module that is not there at all', async () => {
    const store = createInstrumentStore({
      commands: () => {
        throw new Error('no native module');
      },
      sounding: () => false,
    });
    await expect(store.getState().push()).resolves.toBeUndefined();
    expect(store.getState().pushError).toBe('rejected');
  });
});

describe('audition', () => {
  it('plays the root once on the note voice, after the pick reaches the engine', async () => {
    const { store, calls } = setup();
    void store.getState().set(STRINGS);
    store.getState().audition(A3);
    await settle();
    expect(calls).toEqual([
      ['toneLoadInstrument', STRINGS, 'strings'],
      ...timbreOnBoth(STRINGS),
      ['toneSetNote', NOTE, A3],
      ['toneSetInterval', NOTE, UNISON],
      ['toneSetVoicing', NOTE, ROOT_VOICING],
      ['tonePlay', NOTE, AUDITION_MS],
    ]);
  });

  it('stays quiet while something sounds', async () => {
    const { store, calls } = setup({ sounding: true });
    store.getState().audition(A3);
    await settle();
    expect(calls).toEqual([]);
  });
});
