import { openToolNotice, type NoticeContent } from '@kitbag/core-design';
import type { OpenPlayerTool } from '@kitbag/core-plugin-api';
import {
  arrivalStore,
  repeatsAll,
  skipNoticeOf,
  type PlayerKind,
} from '@kitbag/core-state';
import { useEffect } from 'react';

export function useSkipNotices(
  following: boolean,
  show: (content: NoticeContent) => void,
  onOpenPlayerTool: OpenPlayerTool<PlayerKind> | undefined,
) {
  useEffect(() => {
    if (!following) return undefined;
    return arrivalStore.subscribe(({ arrival }, previous) => {
      if (arrival === null || arrival.serial === previous.arrival?.serial)
        return;
      const skip = skipNoticeOf(arrival, repeatsAll());
      if (!skip?.absentKind) return;
      show(openToolNotice(skip.message, skip.absentKind, onOpenPlayerTool));
    });
  }, [following, show, onOpenPlayerTool]);
}
