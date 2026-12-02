import {
  parseCounted,
  parseDefineGroup,
  parseDefineInt,
  parseDefineIntList,
  parseDefineNumber,
  parseDefineStringList,
  parseEnum,
  parseRangeAfter,
} from './native-parsers.ts';
import type { ToneConstants, ToneRatio } from './native-types.ts';

const INTERVAL_TABLES = [
  'KB_TONE_INTERVAL_NUMERATORS',
  'KB_TONE_INTERVAL_DENOMINATORS',
] as const;

function intervalRatios(header: string): ToneRatio[] {
  const [numerators = [], denominators = []] = INTERVAL_TABLES.map((name) =>
    parseCounted(header, 'KB_TONE_INTERVALS', parseDefineIntList(header, name)),
  );
  return numerators.map((numerator, i) => ({
    numerator,
    denominator: denominators[i] ?? 0,
  }));
}

export function collectTone(header: string): ToneConstants {
  return {
    voice: parseCounted(
      header,
      'KB_TONE_VOICES',
      parseDefineGroup(header, 'KB_TONE_VOICE_'),
    ),
    voicing: parseCounted(
      header,
      'KB_TONE_VOICINGS',
      parseEnum(header, 'kb_tone_voicing'),
    ),
    timbre: parseCounted(
      header,
      'KB_TONE_TIMBRES',
      parseEnum(header, 'kb_tone_timbre'),
    ),
    timbreNames: parseCounted(
      header,
      'KB_TONE_TIMBRES',
      parseDefineStringList(header, 'KB_TONE_TIMBRE_NAMES'),
    ),
    intervalRatios: intervalRatios(header),
    defaultNote: parseDefineInt(header, 'KB_TONE_DEFAULT_NOTE'),
    defaultLevel: parseDefineNumber(header, 'KB_TONE_DEFAULT_LEVEL'),
    noSetting: parseDefineNumber(header, 'KB_TONE_NO_SETTING'),
    queueCalls: parseDefineInt(header, 'KB_TONE_QUEUE_CALLS'),
    note: parseRangeAfter(header, 'Root as a MIDI note,'),
    level: parseRangeAfter(header, 'Linear level, clamped to'),
    maxFineCents: parseDefineInt(header, 'KB_TONE_MAX_CENTS'),
    maxDetuneCents: parseDefineInt(header, 'KB_TONE_MAX_DETUNE_CENTS'),
    detuneCentsPerSecond: parseDefineInt(
      header,
      'KB_TONE_DETUNE_CENTS_PER_SECOND',
    ),
    maxNoteMs: parseDefineInt(header, 'KB_TONE_MAX_NOTE_MS'),
  };
}
