import type { ToolHost, ToolPlugin } from '@kitbag/core-plugin-api';

import {
  EarTrainerContext,
  INITIAL_STATE,
  type EarTrainerTool,
} from './context.ts';
import { trainerDrone } from './drone.ts';
import { manifest } from './manifest.ts';
import {
  EarTrainerScreen,
  type EarTrainerScreenProps,
} from './screen/EarTrainerScreen.tsx';

export function register(host: ToolHost): ToolPlugin {
  const { id, name, icon } = manifest;
  const tool: EarTrainerTool = {
    host,
    store: host.store.createToolStore(INITIAL_STATE),
    useDrone: trainerDrone(host),
  };
  function EarTrainerRoute(props: EarTrainerScreenProps) {
    return (
      <EarTrainerContext.Provider value={tool}>
        <EarTrainerScreen {...props} />
      </EarTrainerContext.Provider>
    );
  }
  return {
    id,
    name,
    icon,
    routes: [{ path: manifest.routes.home, screen: EarTrainerRoute }],
  };
}
