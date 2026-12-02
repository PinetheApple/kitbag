import {
  fail,
  parseDefineInt,
  parseDefineNumber,
  parseEnum,
  parseRangeAfter,
} from './native-parsers.ts';
import type { EnumMember, ToneConstants, ToneRatio } from './native-types.ts';

function defineList(header: string, name: string): string[] {
  const match = new RegExp(`#define\\s+${name}\\s+\\{([^}]*)\\}`).exec(header);
  if (match === null) fail(`#define ${name} {...}`);
  return (match[1] ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function parseDefineIntList(header: string, name: string): number[] {
  const entries = defineList(header, name);
  if (entries.length === 0 || !entries.every((e) => /^-?\d+$/.test(e))) {
    fail(`the integers of ${name}`);
  }
  return entries.map(Number);
}

export function parseDefineStringList(header: string, name: string): string[] {
  const entries = defineList(header, name);
  const strings = entries.map((e) => /^"([^"]*)"$/.exec(e)?.[1]);
  if (strings.length === 0 || strings.some((s) => s === undefined)) {
    fail(`the strings of ${name}`);
  }
  return strings as string[];
}

export function parseDefineGroup(header: string, prefix: string): EnumMember[] {
  const pattern = new RegExp(
    `#define\\s+(${prefix}[A-Z0-9_]+)\\s+(-?\\d+)\\b`,
    'g',
  );
  const members = [...header.matchAll(pattern)].map((m) => ({
    name: m[1] ?? '',
    value: Number(m[2]),
  }));
  if (members.length === 0) fail(`#define ${prefix}*`);
  return members;
}

function counted<T>(header: string, countName: string, items: T[]): T[] {
  const count = parseDefineInt(header, countName);
  if (items.length !== count) {
    fail(
      `${String(count)} entries to match ${countName}, found ${String(items.length)}`,
    );
  }
  return items;
}

function intervalRatios(header: string): ToneRatio[] {
  const numerators = parseDefineIntList(header, 'KB_TONE_INTERVAL_NUMERATORS');
  const denominators = parseDefineIntList(
    header,
    'KB_TONE_INTERVAL_DENOMINATORS',
  );
  counted(header, 'KB_TONE_INTERVALS', denominators);
  return counted(
    header,
    'KB_TONE_INTERVALS',
    numerators.map((numerator, i) => ({
      numerator,
      denominator: denominators[i] ?? 0,
    })),
  );
}

export function collectTone(header: string): ToneConstants {
  return {
    voice: counted(
      header,
      'KB_TONE_VOICES',
      parseDefineGroup(header, 'KB_TONE_VOICE_'),
    ),
    voicing: counted(
      header,
      'KB_TONE_VOICINGS',
      parseEnum(header, 'kb_tone_voicing'),
    ),
    timbre: counted(
      header,
      'KB_TONE_TIMBRES',
      parseEnum(header, 'kb_tone_timbre'),
    ),
    timbreNames: counted(
      header,
      'KB_TONE_TIMBRES',
      parseDefineStringList(header, 'KB_TONE_TIMBRE_NAMES'),
    ),
    intervalRatios: intervalRatios(header),
    defaultNote: parseDefineInt(header, 'KB_TONE_DEFAULT_NOTE'),
    defaultLevel: parseDefineNumber(header, 'KB_TONE_DEFAULT_LEVEL'),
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
