import type {
  PersistedToolStore,
  ToolHost,
  ToolStore,
} from '@kitbag/core-plugin-api';

import { createCommandQueue } from './commandQueue.ts';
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

export function createDrone(host: DroneHost): Drone {
  const { tone, a4 } = host;
  const { constants } = tone;
  const voice = constants.voices.drone;
  const firstTimbre = constants.timbres[0];
  if (firstTimbre === undefined) throw new Error('The engine has no timbre');
  const unison = constants.intervals.findIndex(
    ({ numerator, denominator }) => numerator === denominator,
  );
  if (unison < 0) throw new Error('The engine has no unison');

  const store = host.store.createToolStore<DroneState>(
    {
      note: constants.defaultNote,
      voicing: DEFAULT_VOICING,
      timbre: firstTimbre.id,
      fineCents: 0,
      level: constants.defaultLevel,
    },
    { persist: { key: SETTINGS_KEY } },
  );
  const power = host.store.createToolStore<DronePower>({ on: false });
  const queue = createCommandQueue();

  const sendNote = (note: number) => {
    queue.send('note', () => tone.setNote(voice, note));
  };
  const sendVoicing = (voicing: DroneVoicing) => {
    queue.send('voicing', () =>
      tone.setVoicing(voice, constants.voicings[voicing]),
    );
  };
  const sendTimbre = (timbre: number) => {
    queue.send('timbre', () => tone.setTimbre(voice, timbre));
  };
  const sendFineCents = (cents: number) => {
    queue.send('fineCents', () => tone.setFineCents(voice, cents));
  };
  const sendLevel = (level: number) => {
    queue.send('level', () => tone.setLevel(voice, level));
  };

  const fineCentsAfter = (step: number) =>
    clampTo(
      store.getState().fineCents + step * FINE_CENTS_STEP,
      constants.fineCentsBounds,
    );

  const play = () => {
    const state = store.getState();
    power.setState({ on: true });
    sendNote(state.note);
    queue.send('interval', () => tone.setInterval(voice, unison));
    sendVoicing(state.voicing);
    sendTimbre(state.timbre);
    sendFineCents(state.fineCents);
    sendLevel(state.level);
    queue.sendInOrder('start', async () => {
      const started = await tone.start(voice).catch(() => null);
      if (started !== constants.ok) power.setState({ on: false });
    });
  };
  const stop = () => {
    power.setState({ on: false });
    queue.sendInOrder('stop', () => tone.stop(voice));
  };

  const setNote = (note: number | null) => {
    if (note === null || note === store.getState().note) return;
    store.setState({ note });
    sendNote(note);
  };

  const actions: DroneCommands = {
    play,
    stop,
    toggle: () => {
      if (power.getState().on) stop();
      else play();
    },
    setRoot: (pitchClass) => {
      setNote(
        withPitchClass(store.getState().note, pitchClass, constants.noteBounds),
      );
    },
    stepOctave: (step) => {
      setNote(octaveStepped(store.getState().note, step, constants.noteBounds));
    },
    setVoicing: (voicing) => {
      store.setState({ voicing });
      sendVoicing(voicing);
    },
    setTimbre: (timbre) => {
      if (!constants.timbres.some((t) => t.id === timbre)) return;
      store.setState({ timbre });
      sendTimbre(timbre);
    },
    stepFineCents: (step) => {
      const fineCents = fineCentsAfter(step);
      if (fineCents === store.getState().fineCents) return;
      store.setState({ fineCents });
      sendFineCents(fineCents);
    },
    setLevel: (requested) => {
      const level = clampTo(requested, constants.levelBounds);
      store.setState({ level });
      sendLevel(level);
    },
    setA4: (hz) => {
      a4.setHz(clampTo(hz, a4.range));
    },
  };

  return { store, power, actions };
}
