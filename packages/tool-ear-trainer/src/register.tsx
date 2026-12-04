import type { ToolPlugin } from '@kitbag/core-plugin-api';
import { useState, type ComponentType } from 'react';

import {
  EarTrainerContext,
  INITIAL_STATE,
  type EarTrainerTool,
} from './context.ts';
import { trainerDrone, type EarTrainerHost } from './drone.ts';
import { manifest } from './manifest.ts';
import { lastSessionText } from './screen/earText.ts';
import {
  EarTrainerScreen,
  type EarTrainerScreenProps,
} from './screen/EarTrainerScreen.tsx';

export const TRAINER_STORE_OPTIONS = { persist: { key: 'trainer' } } as const;

export interface EarTrainerPlugin extends ToolPlugin {
  readonly screens: {
    readonly trainer: ComponentType<EarTrainerScreenProps>;
  };
  readonly useHomeSubtext: () => string;
}

export function register(host: EarTrainerHost): EarTrainerPlugin {
  const { id, name, icon } = manifest;
  const store = host.store.createToolStore(
    INITIAL_STATE,
    TRAINER_STORE_OPTIONS,
  );
  const useHomeSubtext = () =>
    store((state) => lastSessionText(state.history)) ?? manifest.summary;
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
    screens: { trainer: EarTrainerRoute },
    useHomeSubtext,
  };
}
