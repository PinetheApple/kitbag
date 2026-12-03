import type { ToolPlugin } from '@kitbag/core-plugin-api';
import { useCallback, type ComponentType } from 'react';

import {
  INITIAL_STATE,
  IntonationContext,
  type IntonationTool,
} from './context.ts';
import { trainerDrone, type IntonationHost } from './drone.ts';
import type { IntonationMode } from './logic.ts';
import { manifest } from './manifest.ts';
import {
  TuneByEarScreen,
  type TuneByEarScreenProps,
} from './screen/TuneByEarScreen.tsx';

export type IntonationScreenProps = Omit<TuneByEarScreenProps, 'onSelectMode'>;

export interface IntonationPlugin extends ToolPlugin {
  readonly screens: {
    readonly trainer: ComponentType<IntonationScreenProps>;
  };
}

export function register(host: IntonationHost): IntonationPlugin {
  const { id, name, icon } = manifest;
  const tool: IntonationTool = {
    host,
    store: host.store.createToolStore(INITIAL_STATE),
    useDrone: trainerDrone(host),
  };
  function IntonationScreen(props: IntonationScreenProps) {
    const selectMode = useCallback((mode: IntonationMode) => {
      tool.store.setState({ mode });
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
  };
}
