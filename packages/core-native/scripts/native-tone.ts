import {
  parseCounted,
  parseDefineGroup,
  parseDefineInt,
  parseDefineIntList,
  parseDefineNumber,
  parseDefineEnumList,
  parseDefineFlagList,
  parseDefineStringList,
  parseEnum,
  parseRangeAfter,
} from './native-parsers.ts';
import type { EnumMember, ToneConstants, ToneRatio } from './native-types.ts';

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

type TimbreTables = Pick<
  ToneConstants,
  | 'timbreNames'
  | 'timbreSampled'
  | 'timbreAssets'
  | 'timbreHoldsQuietly'
  | 'timbreSuccessors'
  | 'pickerTimbres'
>;

function timbreTables(
  header: string,
  timbre: readonly EnumMember[],
): TimbreTables {
  const counted = <T>(items: T[]) =>
    parseCounted(header, 'KB_TONE_TIMBRES', items);
  return {
    timbreNames: counted(parseDefineStringList(header, 'KB_TONE_TIMBRE_NAMES')),
    timbreSampled: counted(
      parseDefineFlagList(header, 'KB_TONE_TIMBRE_SAMPLED'),
    ),
    timbreAssets: counted(
      parseDefineStringList(header, 'KB_TONE_TIMBRE_ASSETS'),
    ),
    timbreHoldsQuietly: counted(
      parseDefineFlagList(header, 'KB_TONE_TIMBRE_HOLDS_QUIETLY'),
    ),
    timbreSuccessors: counted(
      parseDefineEnumList(header, 'KB_TONE_TIMBRE_SUCCESSORS', timbre),
    ),
    pickerTimbres: parseDefineEnumList(
      header,
      'KB_TONE_PICKER_TIMBRES',
      timbre,
    ),
  };
}

export function collectTone(header: string): ToneConstants {
  const timbre = parseCounted(
    header,
    'KB_TONE_TIMBRES',
    parseEnum(header, 'kb_tone_timbre'),
  );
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
    timbre,
    ...timbreTables(header, timbre),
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
