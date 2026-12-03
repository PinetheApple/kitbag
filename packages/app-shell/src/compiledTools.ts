import { polyRatioLabel } from '@kitbag/core-state';
import { register as registerDrone } from '@kitbag/tool-drone';
import { register as registerEarTrainer } from '@kitbag/tool-ear-trainer';
import { register as registerIntonation } from '@kitbag/tool-intonation';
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

export const compiledTools = {
  host,
  drone: withProvidedDrone(registerDrone(host)),
  intonation: registerIntonation(host),
  earTrainer: registerEarTrainer(host),
  stems: registerStems(host),
  sync: registerSync(),
  tuner: registerTuner(),
};

export type CompiledTools = typeof compiledTools;
