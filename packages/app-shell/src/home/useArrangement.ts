import { useHomeLayout } from '@kitbag/core-state';
import { useCallback, useEffect, useMemo } from 'react';

import {
  arrangedWithOff,
  savedOnPhone,
  shownArrangement,
  type HomeArrangement,
} from './arrangement.ts';
import type { ToolOnTest } from './registry.ts';
import type { HomeTools } from './useHomeTools.ts';

export function useArrangement(home: HomeTools, isOn: ToolOnTest) {
  const stored = useHomeLayout((s) => s.arrangement);
  const arrange = useHomeLayout((s) => s.arrange);
  const saved = useMemo(() => savedOnPhone(stored, home), [stored, home]);
  useEffect(() => {
    if (saved !== undefined && saved !== stored) arrange(saved);
  }, [saved, stored, arrange]);
  const { tools } = home;
  const arrangement = useMemo(
    () => shownArrangement(saved, tools, isOn),
    [saved, tools, isOn],
  );
  const onArrange = useCallback(
    (next: HomeArrangement) => {
      if (next === arrangement) return;
      arrange(arrangedWithOff(saved, next, tools, isOn));
    },
    [arrangement, arrange, saved, tools, isOn],
  );
  return { arrangement, onArrange };
}
