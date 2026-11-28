import { downloadOffer, useToolInstall } from '@kitbag/core-state';
import { useEffect, useMemo } from 'react';

import { BUILT_TOOL_IDS } from './registry.ts';

export function useMoreToolsDownloads() {
  const catalogue = useToolInstall((s) => s.catalogue);
  const downloads = useToolInstall((s) => s.downloads);
  const data = useToolInstall((s) => s.data);
  const refresh = useToolInstall((s) => s.refresh);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const offer = useMemo(
    () => downloadOffer(BUILT_TOOL_IDS, catalogue, downloads),
    [catalogue, downloads],
  );
  return { offer, data };
}
