import type {
  PracticeDetail,
  PracticeDetailRoutes,
  PracticeTimelineRow,
} from '@kitbag/core-plugin-api';
import {
  REPEAT_PLAN,
  SESSION_LOAD,
  TIMELINE_ENTRY,
  type TimelineEntry,
} from '@kitbag/core-state';
import { useMemo } from 'react';

import {
  pauseText,
  playClock,
  positionText,
  stretchBadges,
  stretchFacts,
  type BadgeLabels,
  type CustomSounds,
} from '../practice/timelineText.ts';
import { useSessionDetail } from '../practice/useSessionDetail.ts';

type SetlistSize = (setlistUuid: string) => number | undefined;

export type PracticeMetronome = BadgeLabels & {
  readonly useCustomSoundViews: () => CustomSounds;
};

function rowOf(
  entry: TimelineEntry,
  setlistSize: SetlistSize,
  custom: CustomSounds,
  metronome: PracticeMetronome,
): PracticeTimelineRow {
  if (entry.kind === TIMELINE_ENTRY.pause)
    return { kind: entry.kind, text: pauseText(entry.ms) };
  const { song, setlist } = entry.stretch;
  return {
    kind: entry.kind,
    time: playClock(entry.atMs),
    title: song?.title ?? null,
    place:
      setlist === null
        ? null
        : positionText(setlist.position, setlistSize(setlist.uuid)),
    facts: stretchFacts(entry, custom),
    badges: stretchBadges(entry, metronome),
    length: playClock(entry.playedMs),
  };
}

export function detailHook(metronome: PracticeMetronome) {
  return function useDetail(
    uuid: string,
    routes: PracticeDetailRoutes,
  ): PracticeDetail {
    const detail = useSessionDetail(uuid, routes);
    const custom = metronome.useCustomSoundViews();
    const { timeline, setlistSize, plan, load, repeat, loadSession } = detail;
    const rows = useMemo(
      () =>
        timeline?.map((entry) =>
          rowOf(entry, setlistSize, custom, metronome),
        ) ?? null,
      [timeline, setlistSize, custom],
    );
    return {
      session: detail.session,
      now: detail.now,
      timeline: rows,
      repeat:
        plan === null
          ? null
          : {
              setlistName:
                plan.kind === REPEAT_PLAN.setlist ? plan.load.name : null,
              start: repeat,
            },
      load:
        load === null
          ? null
          : {
              name: load.name,
              song: load.kind === SESSION_LOAD.song,
              start: loadSession,
            },
      remove: detail.deleteSession,
    };
  };
}
