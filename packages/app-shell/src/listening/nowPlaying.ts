import { usePlayingEdge } from '@kitbag/core-design';
import { hostStarted, installedHostOrUndefined } from '@kitbag/core-native';
import {
  useLiveSongPlayer,
  useLiveStemPlayer,
  sameQueuedSong,
  useShownSong,
  stemAdvancing,
  type LibraryRow,
} from '@kitbag/core-state';
import { useEffect, useState } from 'react';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';

const STOPPED = 0;
const STARTED = 1;

export function useIsCurrentRow(row: LibraryRow): boolean {
  const shown = useShownSong();
  return shown !== null && sameQueuedSong(shown, row);
}

function useShownCountEnd(kind: LibraryRow['kind']): number | null {
  const song = useLiveSongPlayer((s) => s.countEndFrame);
  const stems = useLiveStemPlayer((s) => s.countEndFrame);
  return kind === 'stems' ? stems : song;
}

function useAdvancing(kind: LibraryRow['kind']): boolean {
  const advancing = useLiveStemPlayer(stemAdvancing);
  return kind === 'stems' && advancing;
}

export function useShownPlaying(kind: LibraryRow['kind']): boolean {
  const advancing = useAdvancing(kind);
  const countEndFrame = useShownCountEnd(kind);
  const [seed] = useState(() => {
    const host = installedHostOrUndefined();
    return host !== undefined && hostStarted(host, countEndFrame);
  });
  const countEnd = useSharedValue(countEndFrame);
  const playing = useSharedValue(seed ? STARTED : STOPPED);
  useEffect(() => {
    countEnd.value = countEndFrame;
  }, [countEnd, countEndFrame]);
  useFrameCallback(() => {
    'worklet';
    const host = installedHostOrUndefined();
    if (host === undefined) return;
    const started = hostStarted(host, countEnd.value);
    const playState = started ? STARTED : STOPPED;
    if (playing.value !== playState) playing.value = playState;
  });
  return usePlayingEdge(playing, seed) || advancing;
}
