import {
  KB_RESULT,
  KB_TONE_DEFAULT_LEVEL,
  KB_TONE_DEFAULT_NOTE,
  KB_TONE_DETUNE_CENTS_BOUNDS,
  KB_TONE_INTERVAL_RATIOS,
  KB_TONE_NO_SETTING,
  KB_TONE_TIMBRE,
  KB_TONE_VOICE,
  KB_TONE_VOICING,
  KB_TUNER_A4_HZ,
  KB_TUNER_NO_NOTE,
  KITBAG_HOST_OBJECT_KEY,
  setHapticsEnabled,
} from '@kitbag/core-native';
import {
  a4Store,
  configureTunerRuntime,
  instrumentStore,
  type TunerCommands,
} from '@kitbag/core-state';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { toolHost } from './toolHost.ts';

const commands = vi.hoisted(() => ({
  calls: [] as unknown[][],
  result: 0,
  script: [] as number[],
  refuse: [] as string[],
}));

const haptics = vi.hoisted(() => ({
  effects: {
    Confirm: 'confirm',
    Reject: 'reject',
    Segment_Tick: 'segment-tick',
  },
  perform: vi.fn<(effect: string) => Promise<void>>(() => Promise.resolve()),
}));

vi.mock('expo-haptics', () => ({
  AndroidHaptics: haptics.effects,
  performAndroidHapticsAsync: haptics.perform,
}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));

vi.mock('@kitbag/core-native', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@kitbag/core-native')>()),
  getKitbagCommands: () =>
    new Proxy(
      {},
      {
        get:
          (_, name) =>
          (...args: unknown[]) => {
            commands.calls.push([name, ...args]);
            if (commands.refuse.includes(String(name)))
              return Promise.reject(new Error(`${String(name)} refused`));
            return Promise.resolve(commands.script.shift() ?? commands.result);
          },
      },
    ),
}));

const mic: { answer: 'granted' | 'denied' | 'blocked'; throws: boolean } = {
  answer: 'granted',
  throws: false,
};

configureTunerRuntime({
  commands: {} as TunerCommands,
  micPermission: {
    check: () => Promise.resolve('granted'),
    request: () =>
      mic.throws
        ? Promise.reject(new Error('no activity'))
        : Promise.resolve(mic.answer),
  },
  appActivity: { current: () => 'active', subscribe: () => () => undefined },
});

const TRANSPORT = { bar_phase: 0.75, current_beat: 2, current_bpm: 101 };
const NOTE = KB_TONE_VOICE.KB_TONE_VOICE_NOTE;
const DRONE = KB_TONE_VOICE.KB_TONE_VOICE_DRONE;
const ROOT = 50;
const FIFTH = 7;
const MAJOR_THIRD = 4;
const UNISON = 0;
const FIFTH_CENTS_FROM_EQUAL = 1.955;
const MAJOR_THIRD_CENTS_FROM_EQUAL = -13.686;
const CENTS_DIGITS = 3;
const LEVEL = 0.25;
const LENGTH_MS = 800;
const DETUNE_CENTS = -20;
const BAROQUE_A4 = 415;
const TARGET_MIDI = 57;
const STRINGS = KB_TONE_TIMBRE.KB_TONE_TIMBRE_STRINGS;
const SINE = KB_TONE_TIMBRE.KB_TONE_TIMBRE_SINE;
const NOT_A_TIMBRE = 99;
const { KB_OK, KB_ERROR_BUSY, KB_ERROR_INVALID_ARGUMENT } = KB_RESULT;
const TUNER = {
  tuner_error_cents: 7.5,
  tuner_measured_midi: 55.075,
  tuner_target_midi: 55,
  tuner_can_hear_note: 1,
};

afterEach(() => {
  instrumentStore.setState(instrumentStore.getInitialState(), true);
  commands.refuse.length = 0;
  Reflect.deleteProperty(globalThis, KITBAG_HOST_OBJECT_KEY);
  commands.calls.length = 0;
  commands.script.length = 0;
  mic.answer = 'granted';
  mic.throws = false;
});

describe('toolHost', () => {
  it('wires each engine read to its HostObject property', () => {
    Reflect.set(globalThis, KITBAG_HOST_OBJECT_KEY, TRANSPORT);
    const { reads } = toolHost.engine;
    expect([reads.barPhase(), reads.currentBeat(), reads.currentBpm()]).toEqual(
      [TRANSPORT.bar_phase, TRANSPORT.current_beat, TRANSPORT.current_bpm],
    );
  });
});

describe('toolHost.tone', () => {
  const { tone } = toolHost;

  it('sends each command to its TurboModule method', async () => {
    await Promise.all([
      tone.start(DRONE),
      tone.play(NOTE, LENGTH_MS),
      tone.stop(DRONE),
      tone.setNote(NOTE, ROOT),
      tone.setInterval(NOTE, FIFTH),
      tone.setVoicing(DRONE, KB_TONE_VOICING.KB_TONE_VOICING_MAJOR),
      tone.setFineCents(DRONE, DETUNE_CENTS),
      tone.setLevel(NOTE, LEVEL),
    ]);
    expect(commands.calls).toEqual([
      ['toneStart', DRONE],
      ['tonePlay', NOTE, LENGTH_MS],
      ['toneStop', DRONE],
      ['toneSetNote', NOTE, ROOT],
      ['toneSetInterval', NOTE, FIFTH],
      ['toneSetVoicing', DRONE, KB_TONE_VOICING.KB_TONE_VOICING_MAJOR],
      ['toneSetFineCents', DRONE, DETUNE_CENTS],
      ['toneSetLevel', NOTE, LEVEL],
    ]);
  });

  it('sets the one shared instrument from setTimbre, whatever the voice', async () => {
    await expect(
      tone.setTimbre(DRONE, KB_TONE_TIMBRE.KB_TONE_TIMBRE_REED),
    ).resolves.toBe(KB_OK);
    expect(commands.calls).toEqual([
      ['toneLoadInstrument', STRINGS, 'strings'],
      ['toneSetTimbre', DRONE, STRINGS],
      ['toneSetTimbre', NOTE, STRINGS],
    ]);
    expect(tone.instrument.get().name).toBe('Strings');
  });

  it('rejects setTimbre when the engine call is refused', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    commands.refuse.push('toneSetTimbre');
    await expect(
      tone.setTimbre(NOTE, KB_TONE_TIMBRE.KB_TONE_TIMBRE_SINE),
    ).rejects.toThrow('toneSetTimbre refused');
    warn.mockRestore();
  });

  it('starts every test from a fresh store, so a recording loads again', async () => {
    await tone.setTimbre(DRONE, KB_TONE_TIMBRE.KB_TONE_TIMBRE_REED);
    expect(commands.calls[0]).toEqual([
      'toneLoadInstrument',
      STRINGS,
      'strings',
    ]);
  });

  it('refuses a setTimbre that names no timbre', async () => {
    await expect(tone.setTimbre(NOTE, NOT_A_TIMBRE)).resolves.toBe(
      KB_ERROR_INVALID_ARGUMENT,
    );
    expect(commands.calls).toEqual([]);
  });

  it('hands every tool the same instrument', async () => {
    tone.instrument.set(SINE);
    expect(tone.instrument.get()).toEqual({
      id: SINE,
      name: 'Sine',
      fadesToHold: false,
    });
    await instrumentStore.getState().push();
    expect(commands.calls.at(-1)).toEqual(['toneSetTimbre', NOTE, SINE]);
  });

  it('resolves the engine result', async () => {
    commands.result = KB_RESULT.KB_ERROR_BUSY;
    await expect(tone.setNote(NOTE, ROOT)).resolves.toBe(
      KB_RESULT.KB_ERROR_BUSY,
    );
    commands.result = KB_RESULT.KB_OK;
  });

  it('reads the voice from the HostObject', () => {
    Reflect.set(globalThis, KITBAG_HOST_OBJECT_KEY, {
      tone_sounding_1: 1,
      tone_note_1: ROOT,
    });
    expect(tone.reads.sounding(NOTE)).toBe(true);
    expect(tone.reads.field('note', NOTE)).toBe(ROOT);
  });

  it('reads no setting before the HostObject is installed', () => {
    expect(tone.reads.sounding(DRONE)).toBe(false);
    expect(tone.reads.field('level', DRONE)).toBe(KB_TONE_NO_SETTING);
  });

  it('writes the detune to the HostObject without a command', () => {
    const host: Record<string, number> = {};
    Reflect.set(globalThis, KITBAG_HOST_OBJECT_KEY, host);
    tone.writeDetune(NOTE, DETUNE_CENTS);
    expect(host).toEqual({ tone_detune_cents_1: DETUNE_CENTS });
    expect(commands.calls).toEqual([]);
  });

  it.each([tone.reads.sounding, tone.reads.field, tone.writeDetune])(
    '%o is worklet-marked',
    (fn) => {
      expect(String(fn)).toMatch(/^function \w+\([^)]*\) \{\s*['"]worklet['"]/);
    },
  );

  it('names every engine voice, voicing and timbre', () => {
    const { constants } = tone;
    expect(Object.values(constants.voices).sort()).toEqual(
      Object.values(KB_TONE_VOICE).sort(),
    );
    expect(Object.values(constants.voicings).sort()).toEqual(
      Object.values(KB_TONE_VOICING).sort(),
    );
    expect(constants.timbres).toEqual([
      { id: 0, name: 'Sine' },
      { id: 1, name: 'Soft' },
      { id: 2, name: 'Reed' },
      { id: 3, name: 'Organ' },
      { id: 4, name: 'Piano' },
      { id: 5, name: 'Pad' },
      { id: 6, name: 'Guitar' },
      { id: 7, name: 'Strings' },
    ]);
    expect(constants.instruments.map(({ name }) => name)).toEqual([
      'Piano',
      'Pad',
      'Guitar',
      'Strings',
      'Sine',
    ]);
  });

  it('gives the engine bounds and sentinels', () => {
    expect(tone.constants).toMatchObject({
      voices: { drone: DRONE, note: NOTE },
      detuneCentsBounds: KB_TONE_DETUNE_CENTS_BOUNDS,
      intervalCount: KB_TONE_INTERVAL_RATIOS.length,
      defaultNote: KB_TONE_DEFAULT_NOTE,
      defaultLevel: KB_TONE_DEFAULT_LEVEL,
      noSetting: KB_TONE_NO_SETTING,
      ok: KB_RESULT.KB_OK,
    });
  });

  it('gives each interval its pure ratio and offset from equal temperament', () => {
    const { intervals } = tone.constants;
    expect(
      intervals.map(({ numerator, denominator }) => ({
        numerator,
        denominator,
      })),
    ).toEqual(KB_TONE_INTERVAL_RATIOS);
    expect(intervals[UNISON]?.centsFromEqual).toBe(0);
    expect(intervals[FIFTH]?.centsFromEqual).toBeCloseTo(
      FIFTH_CENTS_FROM_EQUAL,
      CENTS_DIGITS,
    );
    expect(intervals[MAJOR_THIRD]?.centsFromEqual).toBeCloseTo(
      MAJOR_THIRD_CENTS_FROM_EQUAL,
      CENTS_DIGITS,
    );
  });
});

describe('toolHost.haptics', () => {
  afterEach(() => {
    haptics.perform.mockClear();
    setHapticsEnabled(true);
  });

  it('plays the confirm and reject effects', () => {
    toolHost.haptics.confirm();
    toolHost.haptics.reject();
    expect(haptics.perform.mock.calls).toEqual([
      [haptics.effects.Confirm],
      [haptics.effects.Reject],
    ]);
  });

  it('plays nothing while haptics are switched off', () => {
    setHapticsEnabled(false);
    toolHost.haptics.confirm();
    toolHost.haptics.reject();
    expect(haptics.perform).not.toHaveBeenCalled();
  });
});

describe('toolHost.tuner', () => {
  const { tuner } = toolHost;

  it('reads the held note from the HostObject', () => {
    Reflect.set(globalThis, KITBAG_HOST_OBJECT_KEY, TUNER);
    const { reads } = tuner;
    expect([
      reads.cents(),
      reads.measuredNote(),
      reads.targetNote(),
      reads.canHear(),
    ]).toEqual([
      TUNER.tuner_error_cents,
      TUNER.tuner_measured_midi,
      TUNER.tuner_target_midi,
      true,
    ]);
  });

  it('starts, stops and listens chromatically through the TurboModule', async () => {
    await expect(tuner.start()).resolves.toBe(KB_OK);
    await tuner.setChromatic();
    await tuner.stop();
    expect(commands.calls).toEqual([
      ['tunerStart'],
      ['tunerSetChromatic'],
      ['tunerStop'],
    ]);
  });

  it.each(['denied', 'blocked'] as const)(
    'refuses to start when the microphone is %s',
    async (answer) => {
      mic.answer = answer;
      await expect(tuner.start()).resolves.toBe(tuner.micDenied);
      expect(commands.calls).toEqual([]);
    },
  );

  it('refuses to start when the permission request fails', async () => {
    mic.throws = true;
    await expect(tuner.start()).resolves.toBe(tuner.micDenied);
    expect(commands.calls).toEqual([]);
  });

  it('targets one note with the one-note target', async () => {
    await expect(tuner.setTargetNote(TARGET_MIDI)).resolves.toBe(KB_OK);
    expect(commands.calls).toEqual([['tunerSetTargetNote', TARGET_MIDI]]);
  });

  it('retries a busy setter and keeps later commands behind it', async () => {
    commands.script.push(KB_ERROR_BUSY);
    await Promise.all([tuner.setTargetNote(TARGET_MIDI), tuner.setChromatic()]);
    expect(commands.calls).toEqual([
      ['tunerSetTargetNote', TARGET_MIDI],
      ['tunerSetTargetNote', TARGET_MIDI],
      ['tunerSetChromatic'],
    ]);
  });

  it('returns the code of a refused target note', async () => {
    commands.script.push(KB_ERROR_INVALID_ARGUMENT);
    await expect(tuner.setTargetNote(TARGET_MIDI)).resolves.toBe(
      KB_ERROR_INVALID_ARGUMENT,
    );
    expect(commands.calls).toEqual([['tunerSetTargetNote', TARGET_MIDI]]);
  });

  it('names the no-note sentinel the target read returns', () => {
    expect(tuner.noNote).toBe(KB_TUNER_NO_NOTE);
    expect(tuner.reads.targetNote()).toBe(tuner.noNote);
  });
});

describe('toolHost.a4', () => {
  const { a4 } = toolHost;

  afterEach(() => {
    a4Store.setState({ a4Hz: null });
  });

  it('reads the default A4 until one is set', () => {
    expect(a4.getHz()).toBe(KB_TUNER_A4_HZ.default);
    expect(a4.range).toEqual(KB_TUNER_A4_HZ);
  });

  it('sets the shared A4', () => {
    a4.setHz(BAROQUE_A4);
    expect(a4.getHz()).toBe(BAROQUE_A4);
    expect(a4Store.getState().a4Hz).toBe(BAROQUE_A4);
  });
});
