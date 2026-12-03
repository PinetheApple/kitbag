import type { SongIdentity } from '@kitbag/core-db';
import type {
  MediaSessionSnapshot,
  PlayAlongCardShowState,
} from '@kitbag/core-native';

export type PlayAlongTrack = Pick<
  MediaSessionSnapshot,
  'title' | 'artist' | 'durationMs'
>;

export const findSession = (
  sessions: readonly MediaSessionSnapshot[],
  sessionId: string | undefined,
) => sessions.find((session) => session.sessionId === sessionId);

export const trackOf = ({
  title,
  artist,
  durationMs,
}: MediaSessionSnapshot): PlayAlongTrack => ({ title, artist, durationMs });

export const sameTrack = (track: PlayAlongTrack, seen: MediaSessionSnapshot) =>
  track.title === seen.title &&
  track.artist === seen.artist &&
  (track.durationMs === null ||
    (seen.durationMs === null && !seen.playing) ||
    track.durationMs === seen.durationMs);

export const sameFollowedTrack = (
  track: PlayAlongTrack | undefined,
  seen: MediaSessionSnapshot | undefined,
) =>
  track === undefined
    ? seen === undefined
    : seen !== undefined && sameTrack(track, seen);

export const sameSourceTrack = (
  followed: MediaSessionSnapshot | undefined,
  seen: MediaSessionSnapshot | undefined,
) =>
  followed?.packageName === seen?.packageName &&
  sameFollowedTrack(followed && trackOf(followed), seen);

export const durationArrived = (
  followed: MediaSessionSnapshot | undefined,
  seen: MediaSessionSnapshot | undefined,
) => followed?.durationMs === null && seen?.durationMs != null;

export const songOf = ({ title, artist }: PlayAlongTrack): SongIdentity => ({
  title: title ?? '',
  artist: artist ?? '',
});

export const cardOf = ({
  appLabel,
  title,
  playing,
}: MediaSessionSnapshot): PlayAlongCardShowState => ({
  app: appLabel,
  title,
  playing,
});

export const sameCard = (
  shown: PlayAlongCardShowState | undefined,
  card: PlayAlongCardShowState,
) =>
  shown?.app === card.app &&
  shown.title === card.title &&
  shown.playing === card.playing;
