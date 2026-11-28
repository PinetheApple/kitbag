import {
  downloadOffer,
  useToolCatalogue,
  useToolInstall,
} from '@kitbag/core-state';
import { useEffect, useMemo } from 'react';

import { BUILT_TOOL_IDS } from './registry.ts';
import { moreToolsSubtext } from './subtext.ts';

export function useMoreToolsDownloads(hidden: number) {
  const { sections } = useToolCatalogue(BUILT_TOOL_IDS);
  const downloads = useToolInstall((s) => s.downloads);
  const data = useToolInstall((s) => s.data);
  const refresh = useToolInstall((s) => s.refresh);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const offer = useMemo(
    () => downloadOffer(sections, downloads),
    [sections, downloads],
  );
  return { offer, data, subtitle: moreToolsSubtext(hidden, offer) };
}
