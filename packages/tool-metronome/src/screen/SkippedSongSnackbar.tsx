import { QUEUE_TEXT, Snackbar } from '@kitbag/core-design';
import type { OpenPlayerTool } from '@kitbag/core-plugin-api';
import {
  absentSkipNow,
  SKIPPED_STEM_SONG,
  skippedText,
  type PlayerKind,
  type QueuedSong,
  type SkippedSong,
} from '@kitbag/core-state';
import { useCallback, useState } from 'react';

import { ABOVE_TRANSPORT } from './snackbarPlacement.ts';

export interface AbsentSkip {
  readonly skip: SkippedSong;
  readonly kind: PlayerKind;
}

export interface SkippedNotice {
  readonly shownAt: number;
  readonly absent: AbsentSkip | null;
}

export interface SkippedSongSnackbarProps {
  readonly notice: SkippedNotice | null;
  readonly bottomInset: number;
  readonly onDone: () => void;
  readonly onOpenPlayerTool?: OpenPlayerTool<PlayerKind> | undefined;
}

export function SkippedSongSnackbar({
  notice,
  bottomInset,
  onDone,
  onOpenPlayerTool,
}: SkippedSongSnackbarProps) {
  const kind = notice?.absent?.kind;
  const handleOpen = useCallback(() => {
    if (kind !== undefined) onOpenPlayerTool?.(kind);
    onDone();
  }, [kind, onOpenPlayerTool, onDone]);
  if (notice === null) return null;
  const bottom = bottomInset + ABOVE_TRANSPORT;
  if (notice.absent === null)
    return (
      <Snackbar
        key={notice.shownAt}
        message={SKIPPED_STEM_SONG}
        bottom={bottom}
        onTimeout={onDone}
      />
    );
  return (
    <Snackbar
      key={notice.shownAt}
      message={skippedText(notice.absent.skip)}
      actionLabel={QUEUE_TEXT.open}
      onAction={handleOpen}
      bottom={bottom}
      onTimeout={onDone}
    />
  );
}

export function useSkippedNotice() {
  const [notice, setNotice] = useState<SkippedNotice | null>(null);
  const show = useCallback((passedAbsent: readonly QueuedSong[]) => {
    const [first] = passedAbsent;
    const skip = absentSkipNow(passedAbsent);
    setNotice({
      shownAt: Date.now(),
      absent:
        first === undefined || skip === null
          ? null
          : { skip, kind: first.kind },
    });
  }, []);
  const hide = useCallback(() => {
    setNotice(null);
  }, []);
  return { notice, show, hide };
}
