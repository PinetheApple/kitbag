import {
  getPlayAlongStore,
  getToolsStore,
  songPlayerStore,
  stemPlayerStore,
} from '@kitbag/core-state';

import { compiledTools } from '@/compiledTools';
import { metronomeTransport } from '@/runtime/transportRuntime';

import { stopWhenSwitchedOff, toolStoppers } from './toolStoppers.ts';

const { drone, isOn } = compiledTools.drone;

stopWhenSwitchedOff(
  getToolsStore(),
  toolStoppers({
    metronome: metronomeTransport,
    stemPlayer: stemPlayerStore,
    songPlayer: songPlayerStore,
    playAlong: { getState: () => getPlayAlongStore().getState() },
    drone: { active: isOn, stop: drone.actions.stop },
  }),
);
