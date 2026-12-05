import type { SavedPracticeSession } from '@kitbag/core-db';
import type {
  PracticeDetail,
  PracticeDetailRoutes,
  PracticeListing,
  PracticeLoad,
  PracticeRepeat,
} from '@kitbag/core-plugin-api';
import { REPEAT_PLAN, SESSION_LOAD } from '@kitbag/core-state';
import { useMemo } from 'react';

import {
  timelineRow,
  type BadgeLabels,
  type CustomSounds,
} from '../practice/timelineText.ts';
import { useSessionDetail } from '../practice/useSessionDetail.ts';

export type PracticeMetronome = BadgeLabels & {
  readonly useCustomSoundViews: () => CustomSounds;
};

export function listingOf(session: SavedPracticeSession): PracticeListing {
  const { uuid, startedAt, durationSeconds, avgBpm } = session;
  const { setlistId, setlistName, songUuids } = session;
  return {
    uuid,
    startedAt,
    durationSeconds,
    avgBpm,
    setlistId,
    setlistName,
    songUuids,
  };
}

export function detailHookOf(metronome: PracticeMetronome) {
  return function useDetail(
    uuid: string,
    routes: PracticeDetailRoutes,
  ): PracticeDetail {
    const detail = useSessionDetail(uuid, routes);
    const custom = metronome.useCustomSoundViews();
    const { session, timeline, setlistSize, plan, load } = detail;
    const { repeat: startRepeat, loadSession } = detail;
    const listing = useMemo(
      () => (session === null ? null : listingOf(session)),
      [session],
    );
    const rows = useMemo(
      () =>
        timeline?.map((entry) =>
          timelineRow(entry, setlistSize, custom, metronome),
        ) ?? null,
      [timeline, setlistSize, custom],
    );
    const repeat = useMemo<PracticeRepeat | null>(
      () =>
        plan === null
          ? null
          : {
              setlistName:
                plan.kind === REPEAT_PLAN.setlist ? plan.load.name : null,
              start: startRepeat,
            },
      [plan, startRepeat],
    );
    const loadAction = useMemo<PracticeLoad | null>(
      () =>
        load === null
          ? null
          : {
              name: load.name,
              isSong: load.kind === SESSION_LOAD.song,
              start: loadSession,
            },
      [load, loadSession],
    );
    return {
      session: listing,
      now: detail.now,
      timeline: rows,
      repeat,
      load: loadAction,
      remove: detail.deleteSession,
    };
  };
}
