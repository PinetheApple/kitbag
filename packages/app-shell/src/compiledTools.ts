import type { ToolDrone, ToolPlugin } from '@kitbag/core-plugin-api';
import { polyRatioLabel } from '@kitbag/core-state';
import { register as registerDrone } from '@kitbag/tool-drone';
import { register as registerEarTrainer } from '@kitbag/tool-ear-trainer';
import { register as registerIntonation } from '@kitbag/tool-intonation';
import { countInLabel, useCustomSoundViews } from '@kitbag/tool-metronome';
import { register as registerStems } from '@kitbag/tool-stems';
import { register as registerSync } from '@kitbag/tool-sync';
import { register as registerTuner } from '@kitbag/tool-tuner';

import { TOOL_ID } from '@/home/toolRoutes';
import { listening } from '@/listening/listening';
import { useDroneAbsent } from '@/runtime/useTrainerDrone';
import { routeLatency } from '@/settings/rigRuntime';
import { attachDrone } from '@/toolHost/droneSlot';
import { hostFor, type ScopedToolHost } from '@/toolHost/hostFor';
import { outputRouteOf } from '@/toolHost/outputRoute';
import { screen } from '@/toolHost/screen';
import { toolHost } from '@/toolHost/toolHost';
import { withProvidedDrone } from '@/tools/providedDrone';

const metronome = { countInLabel, polyRatioLabel, useCustomSoundViews };

const shared = {
  ...toolHost,
  listening,
  metronome,
  screen,
  useDroneAbsent,
  outputRoute: outputRouteOf(routeLatency),
};

type CompiledToolHost = ScopedToolHost<typeof shared> & {
  readonly drone?: ToolDrone;
};

const hosts = new Map<string, CompiledToolHost>();

function hostOf(toolId: string): CompiledToolHost {
  const cached = hosts.get(toolId);
  if (cached) return cached;
  const built = attachDrone(hostFor(toolId, shared));
  hosts.set(toolId, built);
  return built;
}

const tools = {
  drone: withProvidedDrone(registerDrone(hostOf(TOOL_ID.drone))),
  intonation: registerIntonation(hostOf(TOOL_ID.intonation)),
  earTrainer: registerEarTrainer(hostOf(TOOL_ID.earTrainer)),
  stems: registerStems(hostOf(TOOL_ID.stems)),
  sync: registerSync(hostOf(TOOL_ID.sync)),
  tuner: registerTuner(hostOf(TOOL_ID.tuner)),
};

// Consumers call each plugin's hooks over this list every render, so it must stay fixed per build.
const registered: readonly ToolPlugin[] = Object.values(tools);

export const compiledTools = { hostOf, ...tools, registered };

export type CompiledTools = typeof compiledTools;
