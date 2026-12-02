import type { ToolPlugin } from '@kitbag/core-plugin-api';

import { createDrone, type Drone } from './logic/droneStore.ts';
import { homeSubtext } from './logic/text.ts';
import { manifest } from './manifest.ts';
import type { DroneHost } from './toneHost.ts';

export interface DronePlugin extends ToolPlugin {
  readonly drone: Drone;
  readonly useHomeSubtext: () => string;
}

export function register(host: DroneHost): DronePlugin {
  const { id, name, icon } = manifest;
  const drone = createDrone(host);
  const useHomeSubtext = () =>
    drone.store((state) => homeSubtext(state.note, state.voicing));
  return { id, name, icon, routes: [], drone, useHomeSubtext };
}
