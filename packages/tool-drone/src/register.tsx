import type { ToolPlugin } from '@kitbag/core-plugin-api';
import type { ComponentType } from 'react';

import { createDrone, type Drone } from './logic/droneStore.ts';
import { homeSubtext } from './logic/text.ts';
import { manifest } from './manifest.ts';
import { DroneContext, type DroneBinding } from './screen/DroneContext.tsx';
import { DroneScreen, type DroneScreenProps } from './screen/DroneScreen.tsx';
import { DroneSheet, type DroneSheetProps } from './screen/DroneSheet.tsx';
import type { DroneHost } from './toneHost.ts';

export interface DroneScreens {
  readonly panel: ComponentType<DroneScreenProps>;
}

export interface DronePlugin extends ToolPlugin {
  readonly drone: Drone;
  readonly screens: DroneScreens;
  readonly DroneSheet: ComponentType<DroneSheetProps>;
  readonly useHomeSubtext: () => string;
}

export function register(host: DroneHost): DronePlugin {
  const { id, name, icon } = manifest;
  const drone = createDrone(host);
  const binding: DroneBinding = { drone, host };
  function DronePanel(props: DroneScreenProps) {
    return (
      <DroneContext.Provider value={binding}>
        <DroneScreen {...props} />
      </DroneContext.Provider>
    );
  }
  function BoundDroneSheet(props: DroneSheetProps) {
    return (
      <DroneContext.Provider value={binding}>
        <DroneSheet {...props} />
      </DroneContext.Provider>
    );
  }
  const useHomeSubtext = () =>
    drone.store((state) => homeSubtext(state.note, state.voicing));
  return {
    id,
    name,
    icon,
    routes: [{ path: manifest.routes.home, screen: DronePanel }],
    drone,
    screens: { panel: DronePanel },
    DroneSheet: BoundDroneSheet,
    useHomeSubtext,
  };
}
