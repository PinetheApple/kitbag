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

export function defaultInstrument(): Timbre {
  return KB_TONE_TIMBRE.KB_TONE_TIMBRE_PIANO;
}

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

interface Catalogue {
  readonly fallback: ToneInstrument;
  readonly list: readonly ToneInstrument[];
}

let built: Catalogue | undefined;

function catalogue(): Catalogue {
  if (built === undefined) {
    const fallback = describe(defaultInstrument());
    const list = KB_TONE_PICKER_TIMBRES.map((id) =>
      id === fallback.id ? fallback : describe(id),
    );
    built = { fallback, list };
  }
  return built;
}

export function instruments(): readonly ToneInstrument[] {
  return catalogue().list;
}

export function instrumentForTimbre(
  timbre: number,
): ToneInstrument | undefined {
  if (!isTimbre(timbre)) return undefined;
  const successor = KB_TONE_TIMBRE_SUCCESSORS[timbre];
  return instruments().find((instrument) => instrument.id === successor);
}

export function instrumentOf(id: number): ToneInstrument {
  return instrumentForTimbre(id) ?? catalogue().fallback;
}

export function isSampled(id: number): boolean {
  return isTimbre(id) && KB_TONE_TIMBRE_SAMPLED[id];
}

export function instrumentAsset(instrument: ToneInstrument): string {
  return isTimbre(instrument.id) ? KB_TONE_TIMBRE_ASSETS[instrument.id] : '';
}
