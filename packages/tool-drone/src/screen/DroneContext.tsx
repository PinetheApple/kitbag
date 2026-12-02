import { createContext, useContext } from 'react';

import type { Drone } from '../logic/droneStore.ts';
import type { DroneHost } from '../toneHost.ts';

export interface DroneBinding {
  readonly drone: Drone;
  readonly host: DroneHost;
}

const NO_DRONE = 'Drone screens render inside what register() returns';

export const DroneContext = createContext<DroneBinding | null>(null);

export function useDrone(): DroneBinding {
  const binding = useContext(DroneContext);
  if (binding === null) throw new Error(NO_DRONE);
  return binding;
}
