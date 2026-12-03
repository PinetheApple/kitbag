import type { ToolHost, ToolPlugin } from '@kitbag/core-plugin-api';
import { useCallback } from 'react';

import {
  INITIAL_STATE,
  IntonationContext,
  type IntonationTool,
} from './context.ts';
import { trainerDrone } from './drone.ts';
import type { IntonationMode } from './logic.ts';
import { manifest } from './manifest.ts';
import {
  TuneByEarScreen,
  type TuneByEarScreenProps,
} from './screen/TuneByEarScreen.tsx';

export function register(host: ToolHost): ToolPlugin {
  const { id, name, icon } = manifest;
  const tool: IntonationTool = {
    host,
    store: host.store.createToolStore(INITIAL_STATE),
    useDrone: trainerDrone(host),
  };
  function IntonationScreen(props: TuneByEarScreenProps) {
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
  };
}
