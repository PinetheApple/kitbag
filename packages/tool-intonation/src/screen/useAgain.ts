import { useCallback } from 'react';

export function useAgain(closeSummary: () => void, start: () => void) {
  return useCallback(() => {
    closeSummary();
    start();
  }, [closeSummary, start]);
}
