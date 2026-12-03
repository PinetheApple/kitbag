import {
  getKitbagCommands,
  KB_RESULT,
  KB_TONE_DEFAULT_LEVEL,
  KB_TONE_DEFAULT_NOTE,
  KB_TONE_DETUNE_CENTS_BOUNDS,
  KB_TONE_FINE_CENTS_BOUNDS,
  KB_TONE_INTERVAL_RATIOS,
  KB_TONE_LEVEL_BOUNDS,
  KB_TONE_MAX_NOTE_MS,
  KB_TONE_NO_SETTING,
  KB_TONE_NOTE_BOUNDS,
  KB_TONE_TIMBRE,
  KB_TONE_TIMBRE_NAMES,
  KB_TONE_VOICE,
  KB_TONE_VOICING,
  readToneField,
  readToneSounding,
  writeToneDetune,
  type KB_TONE_VOICE as ToneVoiceId,
} from '@kitbag/core-native';
import type {
  ToneConstants,
  ToneField,
  ToneInterval,
  ToneValueCommand,
  ToneVoice,
  ToolTone,
  ToolToneInstrument,
} from '@kitbag/core-plugin-api';
import {
  INSTRUMENTS,
  instrumentForTimbre,
  instrumentOf,
  instrumentStore,
  useInstrument,
} from '@kitbag/core-state';
import { SEMITONES_PER_OCTAVE } from '@kitbag/core-theory';

const CENTS_PER_OCTAVE = 1200;
const CENTS_PER_SEMITONE = CENTS_PER_OCTAVE / SEMITONES_PER_OCTAVE;

function readSounding(voice: ToneVoice): boolean {
  'worklet';
  return readToneSounding(voice as ToneVoiceId);
}

function readField(field: ToneField, voice: ToneVoice): number {
  'worklet';
  return readToneField(field, voice as ToneVoiceId) ?? KB_TONE_NO_SETTING;
}

function writeDetune(voice: ToneVoice, cents: number): void {
  'worklet';
  writeToneDetune(voice as ToneVoiceId, cents);
}

function pureInterval(
  ratio: { numerator: number; denominator: number },
  semitones: number,
): ToneInterval {
  const { numerator, denominator } = ratio;
  return {
    numerator,
    denominator,
    centsFromEqual:
      CENTS_PER_OCTAVE * Math.log2(numerator / denominator) -
      CENTS_PER_SEMITONE * semitones,
  };
}

const constants: ToneConstants = {
  voices: {
    drone: KB_TONE_VOICE.KB_TONE_VOICE_DRONE,
    note: KB_TONE_VOICE.KB_TONE_VOICE_NOTE,
  },
  voicings: {
    root: KB_TONE_VOICING.KB_TONE_VOICING_ROOT,
    rootFifth: KB_TONE_VOICING.KB_TONE_VOICING_ROOT_FIFTH,
    major: KB_TONE_VOICING.KB_TONE_VOICING_MAJOR,
    minor: KB_TONE_VOICING.KB_TONE_VOICING_MINOR,
    diminished: KB_TONE_VOICING.KB_TONE_VOICING_DIMINISHED,
  },
  timbres: Object.values(KB_TONE_TIMBRE).map((id) => ({
    id,
    name: KB_TONE_TIMBRE_NAMES[id],
  })),
  instruments: INSTRUMENTS,
  noteBounds: KB_TONE_NOTE_BOUNDS,
  levelBounds: KB_TONE_LEVEL_BOUNDS,
  fineCentsBounds: KB_TONE_FINE_CENTS_BOUNDS,
  detuneCentsBounds: KB_TONE_DETUNE_CENTS_BOUNDS,
  intervalCount: KB_TONE_INTERVAL_RATIOS.length,
  intervals: KB_TONE_INTERVAL_RATIOS.map(pureInterval),
  defaultNote: KB_TONE_DEFAULT_NOTE,
  defaultLevel: KB_TONE_DEFAULT_LEVEL,
  maxNoteMs: KB_TONE_MAX_NOTE_MS,
  noSetting: KB_TONE_NO_SETTING,
  ok: KB_RESULT.KB_OK,
};

const instrument: ToolToneInstrument = {
  use: () => useInstrument((state) => instrumentOf(state.instrument)),
  get: () => instrumentOf(instrumentStore.getState().instrument),
  set: (id) => {
    void instrumentStore.getState().set(id);
  },
  audition: (rootMidi) => {
    instrumentStore.getState().audition(rootMidi);
  },
};

const setSharedTimbre: ToneValueCommand = async (_voice, timbre) => {
  if (instrumentForTimbre(timbre) === undefined)
    return KB_RESULT.KB_ERROR_INVALID_ARGUMENT;
  const store = instrumentStore.getState();
  await store.set(timbre);
  const { pushError } = instrumentStore.getState();
  if (pushError === 'rejected')
    throw new Error('The engine refused the timbre');
  return pushError ?? KB_RESULT.KB_OK;
};

export const tone: ToolTone = {
  start: (voice) => getKitbagCommands().toneStart(voice),
  play: (voice, lengthMs) => getKitbagCommands().tonePlay(voice, lengthMs),
  stop: (voice) => getKitbagCommands().toneStop(voice),
  setNote: (voice, midiNote) =>
    getKitbagCommands().toneSetNote(voice, midiNote),
  setInterval: (voice, interval) =>
    getKitbagCommands().toneSetInterval(voice, interval),
  setVoicing: (voice, voicing) =>
    getKitbagCommands().toneSetVoicing(voice, voicing),
  setTimbre: setSharedTimbre,
  setFineCents: (voice, cents) =>
    getKitbagCommands().toneSetFineCents(voice, cents),
  setLevel: (voice, level) => getKitbagCommands().toneSetLevel(voice, level),
  instrument,
  reads: { sounding: readSounding, field: readField },
  writeDetune,
  constants,
};
