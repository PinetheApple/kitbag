import {
  KB_TONE_PICKER_TIMBRES,
  KB_TONE_TIMBRE,
  KB_TONE_TIMBRE_ASSETS,
  KB_TONE_TIMBRE_HOLDS_QUIETLY,
  KB_TONE_TIMBRE_NAMES,
  KB_TONE_TIMBRE_SAMPLED,
  KB_TONE_TIMBRE_SUCCESSORS,
  type KB_TONE_TIMBRE as Timbre,
} from '@kitbag/core-native';
import type { ToneInstrument } from '@kitbag/core-plugin-api';

export const DEFAULT_INSTRUMENT: Timbre = KB_TONE_TIMBRE.KB_TONE_TIMBRE_PIANO;

function isTimbre(value: number): value is Timbre {
  return (
    Number.isInteger(value) && value >= 0 && value < KB_TONE_TIMBRE_NAMES.length
  );
}

const describe = (id: Timbre): ToneInstrument => ({
  id,
  name: KB_TONE_TIMBRE_NAMES[id],
  fadesToHold: KB_TONE_TIMBRE_HOLDS_QUIETLY[id],
});
const DEFAULT_ENTRY = describe(DEFAULT_INSTRUMENT);

export const INSTRUMENTS: readonly ToneInstrument[] =
  KB_TONE_PICKER_TIMBRES.map((id) =>
    id === DEFAULT_INSTRUMENT ? DEFAULT_ENTRY : describe(id),
  );

export function instrumentForTimbre(
  timbre: number,
): ToneInstrument | undefined {
  if (!isTimbre(timbre)) return undefined;
  const successor = KB_TONE_TIMBRE_SUCCESSORS[timbre];
  return INSTRUMENTS.find((instrument) => instrument.id === successor);
}

export function instrumentOf(id: number): ToneInstrument {
  return instrumentForTimbre(id) ?? DEFAULT_ENTRY;
}

export function isSampled(id: number): boolean {
  return isTimbre(id) && KB_TONE_TIMBRE_SAMPLED[id];
}

export function instrumentAsset(instrument: ToneInstrument): string {
  return isTimbre(instrument.id) ? KB_TONE_TIMBRE_ASSETS[instrument.id] : '';
}
