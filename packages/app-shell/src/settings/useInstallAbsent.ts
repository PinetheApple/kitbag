import { useInstallQueue, type AbsentTool } from '@kitbag/core-state';
import { useCallback } from 'react';

export function useInstallAbsent(absent: readonly AbsentTool[]) {
  const enqueue = useInstallQueue((s) => s.enqueue);
  const installOne = useCallback(
    (toolId: string) => {
      enqueue([toolId]);
    },
    [enqueue],
  );
  const installAll = useCallback(() => {
    enqueue(absent.map(({ tool }) => tool.toolId));
  }, [enqueue, absent]);
  return { installOne, installAll };
}
