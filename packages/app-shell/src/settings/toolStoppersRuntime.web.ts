import {
  getPlayAlongStore,
  getToolsStore,
  metronomeStore,
  songPlayerStore,
  stemPlayerStore,
} from '@kitbag/core-state';

import { compiledTools } from '@/compiledTools';

import { stopWhenSwitchedOff, toolStoppers } from './toolStoppers.ts';

const { drone, isOn } = compiledTools.drone;

stopWhenSwitchedOff(
  getToolsStore(),
  toolStoppers({
    metronome: {
      active: () => metronomeStore.getState().running,
      release: () => {
        metronomeStore.getState().stop();
      },
    },
    stemPlayer: stemPlayerStore,
    songPlayer: songPlayerStore,
    playAlong: { getState: () => getPlayAlongStore().getState() },
    drone: { active: isOn, stop: drone.actions.stop },
  }),
);
