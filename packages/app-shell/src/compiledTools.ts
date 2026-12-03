import { polyRatioLabel } from '@kitbag/core-state';
import { register as registerDrone } from '@kitbag/tool-drone';
import { countInLabel, useCustomSoundViews } from '@kitbag/tool-metronome';
import { register as registerStems } from '@kitbag/tool-stems';
import { register as registerSync } from '@kitbag/tool-sync';
import { register as registerTuner } from '@kitbag/tool-tuner';

import { listening } from '@/listening/listening';
import { attachDrone } from '@/toolHost/droneSlot';
import { toolHost } from '@/toolHost/toolHost';
import { withProvidedDrone } from '@/tools/providedDrone';

const metronome = { countInLabel, polyRatioLabel, useCustomSoundViews };

const host = attachDrone({ ...toolHost, listening, metronome });
export const sabotageReadsDrone = host.drone;

export const compiledTools = {
  host,
  drone: { ...withProvidedDrone(registerDrone(host)), ...registerDrone(host) },
  stems: registerStems(host),
  sync: registerSync(),
  tuner: registerTuner(),
};

export type CompiledTools = typeof compiledTools;
