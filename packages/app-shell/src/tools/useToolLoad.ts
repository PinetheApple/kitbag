import {
  endToolLoading,
  loadTool,
  type ToolLoadError,
  type ToolLoadResult,
} from '@kitbag/core-native';
import type { ToolHost } from '@kitbag/core-plugin-api';
import { getToolBreakerStore } from '@kitbag/core-state';
import { useEffect, useState } from 'react';

import { hostModule } from './hostModules.ts';

interface Loaded {
  readonly id: string;
  readonly result: ToolLoadResult;
}

function crashed(error: ToolLoadError): void {
  console.error(error.message, error.cause);
  getToolBreakerStore().getState().strike(error.id);
}

export function useToolLoad(
  id: string,
  installed: boolean,
  host: ToolHost,
): ToolLoadResult | undefined {
  const [loaded, setLoaded] = useState<Loaded>();
  useEffect(() => {
    if (!installed) return undefined;
    let live = true;
    void loadTool(id, { host, modules: hostModule, onCrash: crashed }).then(
      (result) => {
        if (live) setLoaded({ id, result });
        else if (result.ok) endToolLoading(id);
      },
    );
    return () => {
      live = false;
    };
  }, [id, installed, host]);
  return loaded?.id === id ? loaded.result : undefined;
}
