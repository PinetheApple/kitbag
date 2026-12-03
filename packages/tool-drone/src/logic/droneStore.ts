import type {
  PersistedToolStore,
  ToneConstants,
  ToolHost,
  ToolStore,
} from '@kitbag/core-plugin-api';

import { createCommandQueue, type CommandQueue } from './commandQueue.ts';
import { clampTo, octaveStepped, withPitchClass } from './pitch.ts';
import type { DroneVoicing } from './voicings.ts';

const FINE_CENTS_STEP = 1;
const DEFAULT_VOICING: DroneVoicing = 'rootFifth';
const SETTINGS_KEY = 'settings';

export type DroneHost = Pick<ToolHost, 'store' | 'tone' | 'a4'>;

export interface DroneState {
  readonly note: number;
  readonly voicing: DroneVoicing;
  readonly timbre: number;
  readonly fineCents: number;
  readonly level: number;
}

export interface DronePower {
  readonly on: boolean;
}

export interface DroneCommands {
  readonly play: () => void;
  readonly stop: () => void;
  readonly toggle: () => void;
  readonly setRoot: (pitchClass: number) => void;
  readonly stepOctave: (step: number) => void;
  readonly setVoicing: (voicing: DroneVoicing) => void;
  readonly setTimbre: (timbre: number) => void;
  readonly stepFineCents: (step: number) => void;
  readonly setLevel: (level: number) => void;
  readonly setA4: (hz: number) => void;
}

export interface Drone {
  readonly store: PersistedToolStore<DroneState>;
  readonly power: ToolStore<DronePower>;
  readonly actions: DroneCommands;
}

type PowerCommands = Pick<DroneCommands, 'play' | 'stop' | 'toggle'>;
type SettingCommands = Omit<DroneCommands, keyof PowerCommands | 'setA4'>;

type DroneField = keyof DroneState;

type DroneSenders = {
  readonly [Field in DroneField]: (value: DroneState[Field]) => void;
};

interface DroneParts {
  readonly host: DroneHost;
  readonly store: PersistedToolStore<DroneState>;
  readonly power: ToolStore<DronePower>;
  readonly queue: CommandQueue;
}

const DRONE_FIELDS = [
  'note',
  'voicing',
  'timbre',
  'fineCents',
  'level',
] as const satisfies readonly DroneField[];

function defaultState(constants: ToneConstants): DroneState {
  const firstTimbre = constants.timbres[0];
  if (firstTimbre === undefined) throw new Error('The engine has no timbre');
  return {
    note: constants.defaultNote,
    voicing: DEFAULT_VOICING,
    timbre: firstTimbre.id,
    fineCents: 0,
    level: constants.defaultLevel,
  };
}

function unisonOf(constants: ToneConstants): number {
  const unison = constants.intervals.findIndex(
    ({ numerator, denominator }) => numerator === denominator,
  );
  if (unison < 0) throw new Error('The engine has no unison');
  return unison;
}

function validState(
  state: DroneState,
  constants: ToneConstants,
  defaults: DroneState,
): DroneState {
  const knownVoicing = Object.keys(constants.voicings).includes(state.voicing);
  const knownTimbre = constants.timbres.some(({ id }) => id === state.timbre);
  return {
    note: clampTo(state.note, constants.noteBounds),
    voicing: knownVoicing ? state.voicing : defaults.voicing,
    timbre: knownTimbre ? state.timbre : defaults.timbre,
    fineCents: clampTo(state.fineCents, constants.fineCentsBounds),
    level: clampTo(state.level, constants.levelBounds),
  };
}

function changedFields(next: DroneState, previous: DroneState): DroneField[] {
  return DRONE_FIELDS.filter(
    (field) => !Object.is(next[field], previous[field]),
  );
}

function droneSenders({ host, queue }: DroneParts): DroneSenders {
  const { tone } = host;
  const { constants } = tone;
  const voice = constants.voices.drone;
  return {
    note: (note) => {
      queue.send('note', () => tone.setNote(voice, note));
    },
    voicing: (voicing) => {
      queue.send('voicing', () =>
        tone.setVoicing(voice, constants.voicings[voicing]),
      );
    },
    timbre: (timbre) => {
      queue.send('timbre', () => tone.setTimbre(voice, timbre));
    },
    fineCents: (cents) => {
      queue.send('fineCents', () => tone.setFineCents(voice, cents));
    },
    level: (level) => {
      queue.send('level', () => tone.setLevel(voice, level));
    },
  };
}

function sendField<Field extends DroneField>(
  send: DroneSenders,
  field: Field,
  state: DroneState,
): void {
  send[field](state[field]);
}

function syncEngine(parts: DroneParts, defaults: DroneState): () => void {
  const { host, store, power } = parts;
  const send = droneSenders(parts);
  let synced = store.getState();
  const sendFields = (state: DroneState, fields: readonly DroneField[]) => {
    for (const field of fields) sendField(send, field, state);
    synced = state;
  };
  store.subscribe((next) => {
    const valid = validState(next, host.tone.constants, defaults);
    if (changedFields(valid, next).length > 0) store.setState(valid);
    else if (power.getState().on) sendFields(next, changedFields(next, synced));
  });
  return () => {
    sendFields(store.getState(), DRONE_FIELDS);
  };
}

function powerCommands(
  { host, power, queue }: DroneParts,
  sendSettings: () => void,
): PowerCommands {
  const { tone } = host;
  const { constants } = tone;
  const voice = constants.voices.drone;
  const unison = unisonOf(constants);
  const play = () => {
    power.setState({ on: true });
    queue.send('interval', () => tone.setInterval(voice, unison));
    sendSettings();
    queue.sendInOrder('start', async () => {
      const started = await tone.start(voice).catch(() => null);
      if (started !== constants.ok) power.setState({ on: false });
    });
  };
  const stop = () => {
    power.setState({ on: false });
    queue.sendInOrder('stop', () => tone.stop(voice));
  };
  const toggle = () => {
    if (power.getState().on) stop();
    else play();
  };
  return { play, stop, toggle };
}

function settingCommands({ host, store }: DroneParts): SettingCommands {
  const { constants } = host.tone;
  const current = () => store.getState();
  const setNote = (note: number | null) => {
    if (note !== null) store.setState({ note });
  };
  return {
    setRoot: (pitchClass) => {
      setNote(withPitchClass(current().note, pitchClass, constants.noteBounds));
    },
    stepOctave: (step) => {
      setNote(octaveStepped(current().note, step, constants.noteBounds));
    },
    setVoicing: (voicing) => {
      store.setState({ voicing });
    },
    setTimbre: (timbre) => {
      if (constants.timbres.some(({ id }) => id === timbre))
        store.setState({ timbre });
    },
    stepFineCents: (step) => {
      const fineCents = current().fineCents + step * FINE_CENTS_STEP;
      store.setState({
        fineCents: clampTo(fineCents, constants.fineCentsBounds),
      });
    },
    setLevel: (level) => {
      store.setState({ level: clampTo(level, constants.levelBounds) });
    },
  };
}

export function createDrone(host: DroneHost): Drone {
  const { a4 } = host;
  const defaults = defaultState(host.tone.constants);
  const store = host.store.createToolStore(defaults, {
    persist: { key: SETTINGS_KEY },
  });
  const power = host.store.createToolStore<DronePower>({ on: false });
  const parts: DroneParts = { host, store, power, queue: createCommandQueue() };
  const actions: DroneCommands = {
    ...powerCommands(parts, syncEngine(parts, defaults)),
    ...settingCommands(parts),
    setA4: (hz) => {
      a4.setHz(clampTo(hz, a4.range));
    },
  };
  return { store, power, actions };
}
