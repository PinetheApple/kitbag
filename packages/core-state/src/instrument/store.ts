import {
  getKitbagCommands,
  KB_RESULT,
  KB_TONE_INTERVAL_RATIOS,
  KB_TONE_VOICE,
  KB_TONE_VOICING,
  readToneSounding,
  type KitbagCommandsSpec,
} from '@kitbag/core-native';
import { createStore, type StoreApi } from 'zustand/vanilla';

import {
  busyRetryDelay,
  createCommandQueue,
  sendWithBusyRetry,
  type Wait,
} from '../tuner/commands.ts';
import {
  DEFAULT_INSTRUMENT,
  instrumentAsset,
  instrumentForTimbre,
  instrumentOf,
  isSampled,
} from './catalogue.ts';

export type InstrumentCommands = Pick<
  KitbagCommandsSpec,
  | 'toneLoadInstrument'
  | 'toneSetTimbre'
  | 'toneSetNote'
  | 'toneSetInterval'
  | 'toneSetVoicing'
  | 'tonePlay'
>;

export const AUDITION_MS = 1000;

const VOICES = Object.values(KB_TONE_VOICE);
const NOTE_VOICE = KB_TONE_VOICE.KB_TONE_VOICE_NOTE;
const UNISON = KB_TONE_INTERVAL_RATIOS.findIndex(
  ({ numerator, denominator }) => numerator === denominator,
);

export interface InstrumentState {
  readonly instrument: number;
  readonly pushError: number | 'rejected' | null;
}

export interface InstrumentActions {
  readonly set: (timbre: number) => Promise<void>;
  readonly push: () => Promise<void>;
  readonly audition: (rootMidi: number) => void;
}

export type InstrumentStore = InstrumentState & InstrumentActions;

export interface InstrumentStoreDeps {
  readonly commands?: () => InstrumentCommands;
  readonly sounding?: () => boolean;
  readonly wait?: Wait;
}

const anyVoiceSounding = () => VOICES.some((voice) => readToneSounding(voice));

function firstFailure(results: readonly number[]): number | null {
  return results.find((result) => result !== KB_RESULT.KB_OK) ?? null;
}

export function createInstrumentStore(
  deps: InstrumentStoreDeps = {},
): StoreApi<InstrumentStore> {
  const commands = deps.commands ?? getKitbagCommands;
  const sounding = deps.sounding ?? anyVoiceSounding;
  const wait = deps.wait ?? busyRetryDelay;
  const queue = createCommandQueue();
  const loaded = new Set<number>();

  const load = async (id: number) => {
    if (!isSampled(id) || loaded.has(id)) return;
    const result = await commands()
      .toneLoadInstrument(id, instrumentAsset(instrumentOf(id)))
      .catch(() => null);
    if (result === KB_RESULT.KB_OK) loaded.add(id);
  };

  return createStore<InstrumentStore>((set, get) => {
    const push = () =>
      queue.run(async () => {
        const id = get().instrument;
        try {
          await load(id);
          const results: number[] = [];
          for (const voice of VOICES) {
            results.push(
              await sendWithBusyRetry(
                () => commands().toneSetTimbre(voice, id),
                wait,
              ),
            );
          }
          set({ pushError: firstFailure(results) });
        } catch {
          set({ pushError: 'rejected' });
        }
      });

    const play = async (rootMidi: number) => {
      const native = commands();
      await native.toneSetNote(NOTE_VOICE, rootMidi);
      await native.toneSetInterval(NOTE_VOICE, UNISON);
      await native.toneSetVoicing(
        NOTE_VOICE,
        KB_TONE_VOICING.KB_TONE_VOICING_ROOT,
      );
      await native.tonePlay(NOTE_VOICE, AUDITION_MS);
    };

    return {
      instrument: DEFAULT_INSTRUMENT,
      pushError: null,
      set: (timbre) => {
        const picked = instrumentForTimbre(timbre);
        if (picked === undefined) return Promise.resolve();
        set({ instrument: picked.id });
        return push();
      },
      push,
      audition: (rootMidi) => {
        if (sounding()) return;
        queue.run(() => play(rootMidi)).catch(() => undefined);
      },
    };
  });
}

export const instrumentStore = createInstrumentStore();
