import { FACT_SEPARATOR, placeLabel, PLAYING } from '@kitbag/core-design';
import {
  ARRIVAL,
  queuedSongTitle,
  skipNoticeOf,
  type Arrival,
  type LibrarySongs,
  type SkipNotice,
} from '@kitbag/core-state';

export function arrivalNotice(
  arrival: Arrival,
  library: LibrarySongs,
  repeatAll: boolean,
): SkipNotice | null {
  const skip = skipNoticeOf(arrival, repeatAll);
  if (skip !== null) return skip;
  if (arrival.kind !== ARRIVAL.playing || arrival.inApp) return null;
  const { song, place } = arrival;
  const playing = `${PLAYING} ${queuedSongTitle(song, library)}`;
  const message =
    place === null
      ? playing
      : [playing, placeLabel(place.number, place.of)].join(FACT_SEPARATOR);
  return { message, absentKind: null };
}
