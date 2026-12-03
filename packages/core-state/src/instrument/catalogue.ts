import {
  KB_TONE_TIMBRE,
  KB_TONE_TIMBRE_NAMES,
  type KB_TONE_TIMBRE as Timbre,
} from '@kitbag/core-native';
import type { ToneInstrument } from '@kitbag/core-plugin-api';

const {
  KB_TONE_TIMBRE_SINE: SINE,
  KB_TONE_TIMBRE_SOFT: SOFT,
  KB_TONE_TIMBRE_REED: REED,
  KB_TONE_TIMBRE_ORGAN: ORGAN,
  KB_TONE_TIMBRE_PIANO: PIANO,
  KB_TONE_TIMBRE_PAD: PAD,
  KB_TONE_TIMBRE_GUITAR: GUITAR,
  KB_TONE_TIMBRE_STRINGS: STRINGS,
} = KB_TONE_TIMBRE;

const PICKER_ORDER: readonly Timbre[] = [PIANO, PAD, GUITAR, STRINGS, SINE];
const FADES_TO_HOLD: readonly number[] = [PIANO, GUITAR];
const SAMPLED: readonly number[] = [PIANO, GUITAR, STRINGS];
const RETIRED_TIMBRES: ReadonlyMap<number, Timbre> = new Map([
  [SOFT, PAD],
  [ORGAN, PAD],
  [REED, STRINGS],
]);

export const DEFAULT_INSTRUMENT: Timbre = PIANO;

const describe = (id: Timbre): ToneInstrument => ({
  id,
  name: KB_TONE_TIMBRE_NAMES[id],
  fadesToHold: FADES_TO_HOLD.includes(id),
});
const DEFAULT_ENTRY = describe(DEFAULT_INSTRUMENT);

export const INSTRUMENTS: readonly ToneInstrument[] = PICKER_ORDER.map((id) =>
  id === DEFAULT_INSTRUMENT ? DEFAULT_ENTRY : describe(id),
);

export function instrumentForTimbre(
  timbre: number,
): ToneInstrument | undefined {
  const id = RETIRED_TIMBRES.get(timbre) ?? timbre;
  return INSTRUMENTS.find((instrument) => instrument.id === id);
}

export function instrumentOf(id: number): ToneInstrument {
  return instrumentForTimbre(id) ?? DEFAULT_ENTRY;
}

export function isSampled(id: number): boolean {
  return SAMPLED.includes(id);
}

export function instrumentAsset(instrument: ToneInstrument): string {
  return instrument.name.toLowerCase();
}
