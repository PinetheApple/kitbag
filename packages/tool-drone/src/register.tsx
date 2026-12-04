import { BridgedProvider } from '@kitbag/core-design';
import type {
  DroneSheetProps,
  ToolDrone,
  ToolPlugin,
} from '@kitbag/core-plugin-api';
import type { ComponentType } from 'react';

import { createDrone, type DroneHost } from './logic/droneStore.ts';
import { homeSubtext } from './logic/text.ts';
import { manifest } from './manifest.ts';
import { DroneContext, type DroneBinding } from './screen/DroneContext.tsx';
import { DroneScreen, type DroneScreenProps } from './screen/DroneScreen.tsx';
import { DroneSheet } from './screen/DroneSheet.tsx';

export interface DroneScreens {
  readonly panel: ComponentType<DroneScreenProps>;
}

export interface DronePlugin extends ToolPlugin {
  readonly drone: ToolDrone;
  readonly screens: DroneScreens;
  readonly useHomeSubtext: () => string;
  readonly isOn: () => boolean;
}

export function register(host: DroneHost): DronePlugin {
  const { id, name, icon } = manifest;
  const { store, power, actions } = createDrone(host);
  const binding: DroneBinding = { drone: { store, power, actions }, host };
  function DronePanel(props: DroneScreenProps) {
    return (
      <BridgedProvider context={DroneContext} value={binding}>
        <DroneScreen {...props} />
      </BridgedProvider>
    );
  }
  function BoundDroneSheet(props: DroneSheetProps) {
    return (
      <BridgedProvider context={DroneContext} value={binding}>
        <DroneSheet {...props} />
      </BridgedProvider>
    );
  }
  const useSummary = () =>
    store((state) => homeSubtext(state.note, state.voicing));
  const drone: ToolDrone = {
    Sheet: BoundDroneSheet,
    actions: {
      play: actions.play,
      stop: actions.stop,
      setRoot: actions.setRoot,
    },
    useOn: () => power((state) => state.on),
    useRootMidi: () => store((state) => state.note),
    useSummary,
  };
  return {
    id,
    name,
    icon,
    routes: [{ path: manifest.routes.home, screen: DronePanel }],
    drone,
    screens: { panel: DronePanel },
    useHomeSubtext: useSummary,
    isOn: () => power.getState().on,
  };
}
