import { useMemo } from 'react';

import { useToolBreaker } from '../toolBreaker/useToolBreaker.ts';
import { onToolIds, toolCounts, toolSections } from './catalogue.ts';
import { useToolInstall } from './useToolInstall.ts';
import { useTools } from './useTools.ts';

export function useToolCatalogue(builtIds: readonly string[]) {
  const catalogue = useToolInstall((s) => s.catalogue);
  const off = useTools((s) => s.off);
  const stopped = useToolBreaker((s) => s.stopped);
  return useMemo(() => {
    const sections = toolSections(builtIds, catalogue);
    return {
      sections,
      on: onToolIds(sections, off, stopped),
      counts: toolCounts(sections, off, stopped),
    };
  }, [builtIds, catalogue, off, stopped]);
}
