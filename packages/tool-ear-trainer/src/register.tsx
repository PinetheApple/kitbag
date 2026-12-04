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
const REMOUNT_ON_DRONE = { available: 'droneOn', absent: 'droneOff' } as const;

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
  function EarTrainerHome() {
    const insets = host.screen.useInsets();
    const onBack = host.screen.useBack();
    const absent = host.useDroneAbsent();
    return absent === null ? (
      <EarTrainerRoute
        key={REMOUNT_ON_DRONE.available}
        insets={insets}
        onBack={onBack}
      />
    ) : (
      <EarTrainerRoute
        key={REMOUNT_ON_DRONE.absent}
        insets={insets}
        onBack={onBack}
        droneAbsence={absent.absence}
        onDroneAction={absent.onAction}
      />
    );
  }
  return {
    id,
    name,
    icon,
    routes: [{ path: manifest.routes.home, screen: EarTrainerHome }],
    screens: { trainer: EarTrainerRoute },
    useHomeSubtext,
  };
}
