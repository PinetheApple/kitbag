import {
  endToolLoading,
  loadTool,
  type ToolLoadError,
  type ToolLoadResult,
} from '@kitbag/core-native';
import { getToolBreakerStore } from '@kitbag/core-state';
import { useEffect, useState } from 'react';

import type { CompiledTools } from '@/compiledTools';

import { downloadedToolHost } from './compiledToolsContext.ts';
import { hostModule } from './hostModules.ts';

interface Loaded {
  readonly id: string;
  readonly result: ToolLoadResult;
}

function recordCrash(error: ToolLoadError): void {
  console.error(error.message, error.cause);
  getToolBreakerStore().getState().loadCrashed(error.id);
}

export function useToolLoad(
  id: string,
  installed: boolean,
  tools: CompiledTools,
): ToolLoadResult | undefined {
  const [loaded, setLoaded] = useState<Loaded>();
  useEffect(() => {
    if (!installed) return undefined;
    let live = true;
    const host = downloadedToolHost(tools, id);
    void loadTool(id, { host, modules: hostModule, onCrash: recordCrash }).then(
      (result) => {
        if (live) setLoaded({ id, result });
        else endToolLoading(id);
      },
    );
    return () => {
      live = false;
    };
  }, [id, installed, tools]);
  return loaded?.id === id ? loaded.result : undefined;
}
