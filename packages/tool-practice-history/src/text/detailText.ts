import { countLabel } from '@kitbag/core-design';
import type {
  PracticeListing,
  PracticeLoad,
  PracticeNames,
  PracticeRepeat,
} from '@kitbag/core-plugin-api';

import {
  bpmText,
  joined,
  sessionName,
  type PracticeKit,
} from './historyText.ts';

export const LOAD_HINT =
  'Songs load with their saved settings; how they were played was not recorded.';

export const OLD_SESSION_NOTE =
  'Saved before Kitbag kept each stretch. Its totals and songs are all it has.';

export interface DetailHeading {
  readonly title: string;
  readonly subtitle: string | undefined;
}

export function detailHeading(
  practice: PracticeKit,
  startedAt: Date,
  now: Date,
): DetailHeading {
  const { dates } = practice.text;
  return {
    title: dates.weekdayDate(startedAt),
    subtitle: dates.daysAgoText(startedAt, now) ?? undefined,
  };
}

export function summaryHint(
  practice: PracticeKit,
  session: PracticeListing,
  names: PracticeNames,
): string {
  return joined(practice, [
    sessionName(session, names),
    `started ${practice.clock.time(session.startedAt)}`,
    `avg ${bpmText(session.avgBpm)}`,
  ]);
}

export function repeatHint(
  repeat: Pick<PracticeRepeat, 'setlistName'>,
): string {
  if (repeat.setlistName !== null)
    return `Loads ${repeat.setlistName} at song 1 with each song as played. You press Play.`;
  return 'Loads the settings it started with, with no song. You press Play.';
}

export function loadLabel(load: Pick<PracticeLoad, 'name'>): string {
  return `Load ${load.name}`;
}

export function missingSongsText(count: number): string {
  return `${countLabel(count, 'song', 'songs')} no longer in the library`;
}
