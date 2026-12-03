import type { ToolPlugin } from '@kitbag/core-plugin-api';
import { useCallback, useState, type ComponentType } from 'react';

import {
  INITIAL_STATE,
  IntonationContext,
  type IntonationTool,
} from './context.ts';
import { trainerDrone, type IntonationHost } from './drone.ts';
import type { IntonationMode } from './logic.ts';
import { manifest } from './manifest.ts';
import { lastTargetText } from './screen/earText.ts';
import {
  TuneByEarScreen,
  type TuneByEarScreenProps,
} from './screen/TuneByEarScreen.tsx';

export type IntonationScreenProps = Omit<TuneByEarScreenProps, 'onSelectMode'>;

export interface IntonationPlugin extends ToolPlugin {
  readonly screens: {
    readonly trainer: ComponentType<IntonationScreenProps>;
  };
  readonly useHomeSubtext: () => string;
}

export function register(host: IntonationHost): IntonationPlugin {
  const { id, name, icon } = manifest;
  const store = host.store.createToolStore(INITIAL_STATE);
  const useHomeSubtext = () =>
    store((state) => lastTargetText(state.history)) ?? manifest.summary;
  function IntonationScreen(props: IntonationScreenProps) {
    const [tool] = useState<IntonationTool>(() => ({
      host,
      store,
      useDrone: trainerDrone(host),
    }));
    const selectMode = useCallback((mode: IntonationMode) => {
      store.setState({ mode });
    }, []);
    return (
      <IntonationContext.Provider value={tool}>
        <TuneByEarScreen {...props} onSelectMode={selectMode} />
      </IntonationContext.Provider>
    );
  }
  return {
    id,
    name,
    icon,
    routes: [{ path: manifest.routes.home, screen: IntonationScreen }],
    screens: { trainer: IntonationScreen },
    useHomeSubtext,
  };
}
