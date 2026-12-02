import type { ToolStore } from '@kitbag/core-plugin-api';

import type { DroneHost } from '../toneHost.ts';
import { createCommandQueue, type CommandFailure } from './commandQueue.ts';
import { clampTo, octaveStepped, withPitchClass } from './pitch.ts';
import type { DroneVoicing } from './voicings.ts';

const UNISON = 0;
const FINE_CENTS_STEP = 1;

export interface DroneState {
  readonly note: number;
  readonly voicing: DroneVoicing;
  readonly timbre: number;
  readonly fineCents: number;
  readonly level: number;
  readonly on: boolean;
  readonly lastError: CommandFailure | null;
}

export interface DroneActions {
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
  readonly resetA4: () => void;
}

export interface Drone {
  readonly store: ToolStore<DroneState>;
  readonly actions: DroneActions;
  readonly canStepOctave: (step: number) => boolean;
  readonly canStepFineCents: (step: number) => boolean;
  readonly a4Hz: () => number;
}

export function createDrone(host: DroneHost): Drone {
  const { tone, a4 } = host;
  const { constants } = tone;
  const voice = constants.voices.drone;
  const firstTimbre = constants.timbres[0];
  if (firstTimbre === undefined) throw new Error('The engine has no timbre');

  const store = host.store.createToolStore<DroneState>({
    note: constants.defaultNote,
    voicing: 'root',
    timbre: firstTimbre.id,
    fineCents: 0,
    level: constants.defaultLevel,
    on: false,
    lastError: null,
  });
  const queue = createCommandQueue(constants.ok, (lastError) => {
    store.setState({ lastError });
  });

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
    store.setState({ on: true });
    sendNote(state.note);
    queue.send('interval', () => tone.setInterval(voice, UNISON));
    sendVoicing(state.voicing);
    sendTimbre(state.timbre);
    sendFineCents(state.fineCents);
    sendLevel(state.level);
    queue.sendInOrder('start', () => tone.start(voice));
  };
  const stop = () => {
    store.setState({ on: false });
    queue.sendInOrder('stop', () => tone.stop(voice));
  };

  const setNote = (note: number | null) => {
    if (note === null || note === store.getState().note) return;
    store.setState({ note });
    sendNote(note);
  };

  const actions: DroneActions = {
    play,
    stop,
    toggle: () => {
      if (store.getState().on) stop();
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
    resetA4: () => {
      a4.setHz(a4.range.default);
    },
  };

  return {
    store,
    actions,
    canStepOctave: (step) =>
      octaveStepped(store.getState().note, step, constants.noteBounds) !== null,
    canStepFineCents: (step) =>
      fineCentsAfter(step) !== store.getState().fineCents,
    a4Hz: a4.getHz,
  };
}
