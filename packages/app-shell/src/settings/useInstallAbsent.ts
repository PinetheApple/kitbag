import { KB_TOOL_DOWNLOADS } from '@kitbag/core-native';
import {
  useInstallQueue,
  useToolInstall,
  type AbsentTool,
  type InstallFailed,
  type InstallQueueStore,
} from '@kitbag/core-state';
import { useCallback } from 'react';

import { couldNotInstall } from './toolPageText.ts';
import { toolName } from './toolsText.ts';

export interface InstallAbsentRoute {
  readonly downloads: KB_TOOL_DOWNLOADS | null;
  readonly enqueue: InstallQueueStore['enqueue'];
  readonly onOptIn: () => void;
  readonly onFailed: InstallFailed;
}

export function installOrOptIn(
  toolIds: readonly string[],
  { downloads, enqueue, onOptIn, onFailed }: InstallAbsentRoute,
): void {
  if (downloads === KB_TOOL_DOWNLOADS.on) enqueue(toolIds, onFailed);
  else onOptIn();
}

export function failureMessage(
  absent: readonly AbsentTool[],
  showMessage: (message: string) => void,
): InstallFailed {
  return (toolId) => {
    const found = absent.find(({ tool }) => tool.toolId === toolId);
    showMessage(
      couldNotInstall(found === undefined ? toolId : toolName(found.tool)),
    );
  };
}

export function useInstallAbsent(
  absent: readonly AbsentTool[],
  onOptIn: () => void,
  showMessage: (message: string) => void,
) {
  const enqueue = useInstallQueue((s) => s.enqueue);
  const downloads = useToolInstall((s) => s.downloads);
  const install = useCallback(
    (toolIds: readonly string[]) => {
      installOrOptIn(toolIds, {
        downloads,
        enqueue,
        onOptIn,
        onFailed: failureMessage(absent, showMessage),
      });
    },
    [downloads, enqueue, onOptIn, absent, showMessage],
  );
  const installOne = useCallback(
    (toolId: string) => {
      install([toolId]);
    },
    [install],
  );
  const installAll = useCallback(() => {
    install(absent.map(({ tool }) => tool.toolId));
  }, [install, absent]);
  return { installOne, installAll };
}
