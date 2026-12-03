import type { ToolHost, ToolPlugin } from '@kitbag/core-plugin-api';
import { useState } from 'react';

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
  const store = host.store.createToolStore(INITIAL_STATE);
  function EarTrainerRoute(props: EarTrainerScreenProps) {
    const [tool] = useState<EarTrainerTool>(() => ({
      host,
      store,
      useDrone: trainerDrone(host),
    }));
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
