import { QUEUE_TEXT, Snackbar } from '@kitbag/core-design';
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

export interface SkippedNotice {
  readonly shownAt: number;
  readonly skip: SkippedSong | null;
  readonly kind: PlayerKind | null;
}

export interface SkippedSongSnackbarProps {
  readonly notice: SkippedNotice | null;
  readonly bottomInset: number;
  readonly onDone: () => void;
  readonly onOpenPlayerTool?: ((kind: PlayerKind) => void) | undefined;
}

export function SkippedSongSnackbar({
  notice,
  bottomInset,
  onDone,
  onOpenPlayerTool,
}: SkippedSongSnackbarProps) {
  const kind = notice?.kind ?? null;
  const handleOpen = useCallback(() => {
    if (kind !== null) onOpenPlayerTool?.(kind);
    onDone();
  }, [kind, onOpenPlayerTool, onDone]);
  if (notice === null) return null;
  const bottom = bottomInset + ABOVE_TRANSPORT;
  if (notice.skip === null)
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
      message={skippedText(notice.skip)}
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
    setNotice({
      shownAt: Date.now(),
      skip: first === undefined ? null : absentSkipNow(passedAbsent),
      kind: first?.kind ?? null,
    });
  }, []);
  const hide = useCallback(() => {
    setNotice(null);
  }, []);
  return { notice, show, hide };
}
