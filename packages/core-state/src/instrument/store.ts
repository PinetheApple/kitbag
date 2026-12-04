import {
  getKitbagCommands,
  KB_RESULT,
  KB_TONE_INTERVAL_RATIOS,
  KB_TONE_VOICE,
  KB_TONE_VOICING,
  readToneSounding,
  type KitbagCommandsSpec,
} from '@kitbag/core-native';
import type { StoreApi } from 'zustand/vanilla';

import { configuredStore } from '../configuredStore.ts';
import { warn } from '../songLibrary/storeSupport.ts';
import {
  busyRetryDelay,
  createCommandQueue,
  sendWithBusyRetry,
  type Wait,
} from '../engineCommands/commands.ts';
import {
  defaultInstrument,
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

const voices = () => Object.values(KB_TONE_VOICE);
const unison = () =>
  KB_TONE_INTERVAL_RATIOS.findIndex(
    ({ numerator, denominator }) => numerator === denominator,
  );

export interface InstrumentState {
  readonly instrument: number;
  readonly loaded: readonly number[];
}

export interface InstrumentActions {
  readonly set: (timbre: number) => Promise<number>;
  readonly push: () => Promise<number>;
  readonly audition: (rootMidi: number) => void;
}

export type InstrumentStore = InstrumentState & InstrumentActions;

export interface InstrumentPersistence {
  readonly load: () => number | undefined;
  readonly save: (instrument: number) => void;
}

export interface InstrumentStoreDeps {
  readonly persistence?: InstrumentPersistence;
  readonly commands?: () => InstrumentCommands;
  readonly sounding?: () => boolean;
  readonly wait?: Wait;
}

const anyVoiceSounding = () =>
  voices().some((voice) => readToneSounding(voice));
const nativeCommands = (): InstrumentCommands => getKitbagCommands();

function firstFailure(results: readonly number[]): number {
  return (
    results.find((result) => result !== KB_RESULT.KB_OK) ?? KB_RESULT.KB_OK
  );
}

const notPersisted: InstrumentPersistence = {
  load: () => undefined,
  save: () => undefined,
};

const shared = configuredStore<InstrumentStoreDeps, InstrumentStore>(
  'Instrument',
  {},
  (deps, { getState: get, setState: set }) => {
    const persistence = deps.persistence ?? notPersisted;
    const commands = deps.commands ?? nativeCommands;
    const sounding = deps.sounding ?? anyVoiceSounding;
    const wait = deps.wait ?? busyRetryDelay;
    const queue = createCommandQueue();
    const load = async (id: number) => {
      if (!isSampled(id) || get().loaded.includes(id)) return;
      const instrument = instrumentOf(id);
      const { name } = instrument;
      try {
        const result = await commands().toneLoadInstrument(
          id,
          instrumentAsset(instrument),
        );
        if (result === KB_RESULT.KB_OK) set({ loaded: [...get().loaded, id] });
        else
          warn(`${name} recordings refused, playing the placeholder`, result);
      } catch (error) {
        warn(`${name} recordings did not load, playing the placeholder`, error);
      }
    };

    const apply = async () => {
      const id = get().instrument;
      await load(id);
      const results: number[] = [];
      for (const voice of voices()) {
        results.push(
          await sendWithBusyRetry(
            () => commands().toneSetTimbre(voice, id),
            wait,
          ),
        );
      }
      return firstFailure(results);
    };

    const push = () =>
      queue.run(apply).catch((error: unknown) => {
        warn('instrument not applied', error);
        throw error;
      });

    const play = async (rootMidi: number) => {
      await load(get().instrument);
      if (sounding()) return;
      const native = commands();
      const note = KB_TONE_VOICE.KB_TONE_VOICE_NOTE;
      await native.toneSetNote(note, rootMidi);
      await native.toneSetInterval(note, unison());
      await native.toneSetVoicing(note, KB_TONE_VOICING.KB_TONE_VOICING_ROOT);
      await native.tonePlay(note, AUDITION_MS);
    };

    const stored = persistence.load();
    const restored =
      stored === undefined ? undefined : instrumentForTimbre(stored);

    return {
      instrument: restored?.id ?? defaultInstrument(),
      loaded: [],
      set: (timbre) => {
        const picked = instrumentForTimbre(timbre);
        if (picked === undefined)
          return Promise.resolve(KB_RESULT.KB_ERROR_INVALID_ARGUMENT);
        if (picked.id !== get().instrument) {
          set({ instrument: picked.id });
          persistence.save(picked.id);
        }
        return push();
      },
      push,
      audition: (rootMidi) => {
        if (sounding()) return;
        queue
          .run(() => play(rootMidi))
          .catch((error: unknown) => {
            warn('instrument audition failed', error);
          });
      },
    };
  },
);

type Store = StoreApi<InstrumentStore>;

export const createInstrumentStore = shared.create;

export const configureInstrumentPersistence = (
  persistence: InstrumentPersistence,
): void => {
  shared.configure({ persistence });
};

export const instrumentStore: Store = {
  getState: () => shared.get().getState(),
  getInitialState: () => shared.get().getInitialState(),
  setState: ((...args: Parameters<Store['setState']>) => {
    shared.get().setState(...args);
  }) as Store['setState'],
  subscribe: (listener) => shared.get().subscribe(listener),
};

export const reloadInstrumentStore = (): Promise<number> => {
  const { loaded } = instrumentStore.getState();
  shared.reload();
  instrumentStore.setState({ loaded });
  return instrumentStore.getState().push();
};
