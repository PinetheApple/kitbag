import { countLabel, SECONDS_PER_MINUTE } from '@kitbag/core-design';
import type {
  PracticeGraphBar,
  PracticeGroup,
  PracticeGrouping,
  PracticeListing,
  PracticeNames,
  ToolPractice,
} from '@kitbag/core-plugin-api';

const WEEK_LABEL_EVERY = 4;
const LAST_DAY_OF_WEEK = 6;
export const CLICK_ONLY = 'Click only';
const DASH = '–';

export type PracticeKit = Pick<
  ToolPractice,
  'clock' | 'grouping' | 'periodStart' | 'longestBar' | 'text'
>;

export type SongTitle = PracticeNames['song'];

type Named = Pick<PracticeListing, 'setlistId' | 'setlistName' | 'songUuids'>;

export interface RowText {
  readonly title: string;
  readonly subtitle: string;
}

function setlistNameOf(session: Named, names: PracticeNames): string | null {
  if (session.setlistName !== null) return session.setlistName;
  if (session.setlistId === null) return null;
  return names.setlist(session.setlistId) ?? null;
}

export function joined(practice: PracticeKit, parts: readonly string[]) {
  return parts.join(` ${practice.text.separator} `);
}

function isCurrent(
  practice: PracticeKit,
  start: Date,
  grouping: PracticeGrouping,
  now: Date,
) {
  return practice.periodStart(now, grouping).getTime() === start.getTime();
}

function weekRange(practice: PracticeKit, start: Date): string {
  const { dayMonth } = practice.text.dates;
  const end = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + LAST_DAY_OF_WEEK,
  );
  const from =
    start.getMonth() === end.getMonth()
      ? String(start.getDate())
      : dayMonth(start);
  return `${from} ${DASH} ${dayMonth(end)}`;
}

export function groupLabel(
  practice: PracticeKit,
  start: Date,
  grouping: PracticeGrouping,
  now: Date,
): string {
  const current = isCurrent(practice, start, grouping, now);
  if (grouping === practice.grouping.day)
    return current ? 'Today' : practice.text.dates.weekdayDate(start);
  if (grouping === practice.grouping.week)
    return current ? 'This week' : weekRange(practice, start);
  const month = practice.text.dates.fullMonthName(start);
  return start.getFullYear() === now.getFullYear()
    ? month
    : `${month} ${String(start.getFullYear())}`;
}

export function groupTotal(
  practice: PracticeKit,
  group: PracticeGroup,
  grouping: PracticeGrouping,
): string {
  const length =
    grouping === practice.grouping.day
      ? practice.clock.format(group.totalSeconds)
      : practice.text.formatDuration(group.totalSeconds);
  const count = group.sessions.length;
  if (count === 1) return length;
  return joined(practice, [countLabel(count, 'session', 'sessions'), length]);
}

export function sessionName(session: Named, names: PracticeNames): string {
  const setlist = setlistNameOf(session, names);
  if (setlist !== null) return setlist;
  const [only, ...more] = session.songUuids;
  if (only === undefined) return CLICK_ONLY;
  if (more.length > 0)
    return countLabel(session.songUuids.length, 'song', 'songs');
  return names.song(only) ?? countLabel(1, 'song', 'songs');
}

export function bpmText(bpm: number): string {
  return `${String(Math.round(bpm))} BPM`;
}

function sessionFacts(
  session: PracticeListing,
  names: PracticeNames,
): string[] {
  const songs =
    setlistNameOf(session, names) === null
      ? []
      : [countLabel(session.songUuids.length, 'song', 'songs')];
  return [...songs, bpmText(session.avgBpm)];
}

function rowWhen(
  practice: PracticeKit,
  at: Date,
  grouping: PracticeGrouping,
  now: Date,
): string {
  const { dates } = practice.text;
  const time = practice.clock.time(at);
  if (dates.daysBetween(at, now) === 0)
    return joined(practice, ['Today', time]);
  const day =
    grouping === practice.grouping.month
      ? `${dates.weekdayName(at)} ${String(at.getDate())}`
      : dates.weekdayDate(at);
  return joined(practice, [day, time]);
}

export function sessionRowText(
  practice: PracticeKit,
  session: PracticeListing,
  grouping: PracticeGrouping,
  now: Date,
  names: PracticeNames,
): RowText {
  const name = sessionName(session, names);
  const facts = sessionFacts(session, names);
  if (grouping === practice.grouping.day)
    return {
      title: joined(practice, [practice.clock.time(session.startedAt), name]),
      subtitle: joined(practice, facts),
    };
  return {
    title: rowWhen(practice, session.startedAt, grouping, now),
    subtitle: joined(practice, [name, ...facts]),
  };
}

function initial(name: string): string {
  return name.charAt(0);
}

function barLabel(
  practice: PracticeKit,
  bar: PracticeGraphBar,
  index: number,
  grouping: PracticeGrouping,
) {
  const { dates } = practice.text;
  if (grouping === practice.grouping.day)
    return initial(dates.weekdayName(bar.start));
  if (grouping === practice.grouping.month)
    return initial(dates.monthName(bar.start));
  return bar.current || index % WEEK_LABEL_EVERY === 0
    ? dates.dayMonth(bar.start)
    : '';
}

export function graphLabels(
  practice: PracticeKit,
  bars: readonly PracticeGraphBar[],
  grouping: PracticeGrouping,
): readonly string[] {
  return bars.map((bar, index) => barLabel(practice, bar, index, grouping));
}

const GRAPH_CAPTION: Readonly<Record<PracticeGrouping, string>> = {
  day: 'Minutes a day',
  week: 'Hours a week',
  month: 'Hours a month',
};

const GRAPH_SPAN: Readonly<Record<PracticeGrouping, string>> = {
  day: 'days',
  week: 'weeks',
  month: 'months',
};

const GRAPH_IN_HOURS: Readonly<Record<PracticeGrouping, boolean>> = {
  day: false,
  week: true,
  month: true,
};

function mostText(
  practice: PracticeKit,
  seconds: number,
  grouping: PracticeGrouping,
): string {
  const { hours, minutes } = practice.clock.parts(seconds);
  if (hours === 0 && !GRAPH_IN_HOURS[grouping]) return `${String(minutes)} m`;
  return `${String(hours)} h ${practice.clock.pad(minutes)} m`;
}

export function graphCaption(
  practice: PracticeKit,
  bars: readonly PracticeGraphBar[],
  grouping: PracticeGrouping,
): string {
  const span = `last ${String(bars.length)} ${GRAPH_SPAN[grouping]}`;
  const most = practice.longestBar(bars);
  const parts = [GRAPH_CAPTION[grouping], span];
  if (most >= SECONDS_PER_MINUTE)
    parts.push(`most ${mostText(practice, most, grouping)}`);
  return joined(practice, parts);
}

export function deletedMessage(
  practice: PracticeKit,
  session: PracticeListing,
  now: Date,
) {
  const at = session.startedAt;
  const { dates } = practice.text;
  const day =
    dates.daysBetween(at, now) === 0 ? 'today' : dates.weekdayDate(at);
  return `Session from ${day} ${practice.clock.time(at)} deleted`;
}
