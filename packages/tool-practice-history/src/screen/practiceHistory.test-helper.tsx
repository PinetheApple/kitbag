/* eslint-disable @typescript-eslint/no-deprecated */
import { SheetHost, ThemeProvider } from '@kitbag/core-design';
import type {
  PracticeDetail,
  PracticeDetailRoutes,
  PracticeGraphBar,
  PracticeGroup,
  PracticeHistory,
  PracticeListing,
  PracticePrefs,
  ToolPractice,
} from '@kitbag/core-plugin-api';
import {
  act,
  createElement,
  useEffect,
  type ComponentType,
  type EffectCallback,
} from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { vi } from 'vitest';

import type { PracticeHistoryHost } from '../context.ts';
import { register } from '../register.tsx';

export const INSETS = { top: 24, bottom: 16 };
export const SESSION_UUID = 's-1';
export const SONG = 'Blackbird';
const START = new Date(2026, 10, 2, 8, 5);

export const SESSION: PracticeListing = {
  uuid: SESSION_UUID,
  startedAt: START,
  durationSeconds: 750,
  avgBpm: 96,
  setlistId: null,
  setlistName: null,
  songUuids: [SONG],
};

const GROUPING = { day: 'day', week: 'week', month: 'month' } as const;

function groupsOf(sessions: readonly PracticeListing[]): PracticeGroup[] {
  return sessions.length === 0
    ? []
    : [{ start: START, sessions, totalSeconds: SESSION.durationSeconds }];
}

const NO_BARS: readonly PracticeGraphBar[] = [];
const label = () => '';

export interface Fixture {
  readonly sessions?: readonly PracticeListing[];
  readonly detail?: Partial<PracticeDetail>;
  readonly params?: Readonly<Record<string, string>>;
}

export function fakeHost(fixture: Fixture = {}) {
  const history: PracticeHistory = {
    ready: true,
    failed: false,
    sessions: fixture.sessions ?? [SESSION],
    stats: null,
    deleted: null,
    refresh: vi.fn(() => Promise.resolve()),
    remove: vi.fn(() => Promise.resolve()),
    undo: vi.fn(() => Promise.resolve()),
    dismissDeleted: vi.fn(),
  };
  const prefs: PracticePrefs = {
    grouping: 'day',
    swipeDirection: 'left',
    setGrouping: vi.fn(),
  };
  const detail: PracticeDetail = {
    session: SESSION,
    now: START,
    timeline: null,
    repeat: null,
    load: null,
    remove: vi.fn(),
    ...fixture.detail,
  };
  const detailRoutes: PracticeDetailRoutes[] = [];
  const useDetail = vi.fn((_uuid: string, routes: PracticeDetailRoutes) => {
    detailRoutes.push(routes);
    return detail;
  });
  const practice: ToolPractice = {
    useHistory: (select) => select(history),
    usePrefs: (select) => select(prefs),
    useNames: () => ({ song: (uuid) => uuid, setlist: () => undefined }),
    grouping: GROUPING,
    groupSessions: groupsOf,
    historyGraph: () => NO_BARS,
    periodStart: (at) => at,
    longestBar: () => 0,
    clock: {
      parts: () => ({ hours: 0, minutes: 0, seconds: 0 }),
      time: label,
      format: label,
      pad: String,
    },
    useDetail,
    text: {
      separator: '·',
      formatDuration: label,
      formatSummary: () => ({ lead: null, detail: '' }),
      dates: {
        weekdayName: label,
        monthName: label,
        fullMonthName: label,
        dayMonth: label,
        weekdayDate: label,
        daysBetween: () => 0,
        daysAgoText: () => null,
      },
    },
  };
  const back = vi.fn();
  const navigation = {
    open: vi.fn(),
    openTool: vi.fn(),
    useParams: () => fixture.params ?? {},
    useFocus: (effect: EffectCallback) => {
      useEffect(effect, [effect]);
    },
  };
  const host: PracticeHistoryHost = {
    practice,
    navigation,
    screen: { useInsets: () => INSETS, useBack: () => back },
  };
  return { host, history, detail, useDetail, detailRoutes, navigation, back };
}

function textOf(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node;
  return node.children.map(textOf).join('');
}

let mounted: ReactTestRenderer | undefined;

export function unmountScreen(): void {
  const done = mounted;
  if (done !== undefined)
    act(() => {
      done.unmount();
    });
  mounted = undefined;
}

export type Route = 'history' | 'session';

export function mount(route: Route, fixture: Fixture = {}) {
  const fakes = fakeHost(fixture);
  const plugin = register(fakes.host);
  const screen = plugin.routes.find((r) =>
    route === 'history'
      ? r.screen === plugin.screens.history
      : r.screen === plugin.screens.session,
  )?.screen;
  if (screen === undefined) throw new Error(`no ${route} route`);
  let renderer: ReactTestRenderer | undefined;
  act(() => {
    renderer = create(
      <ThemeProvider mode="dark">
        <SheetHost topInset={0}>
          {createElement(screen as ComponentType)}
        </SheetHost>
      </ThemeProvider>,
    );
  });
  if (renderer === undefined) throw new Error('screen did not mount');
  mounted = renderer;
  const { root } = renderer;
  const hosts = () => root.findAll((node) => typeof node.type === 'string');
  const byLabel = (match: (label: string) => boolean): ReactTestInstance => {
    const found = hosts().find((node) => {
      const named: unknown = node.props.accessibilityLabel;
      const text = typeof named === 'string' ? named : textOf(node);
      return 'onPress' in node.props && match(text);
    });
    if (found === undefined) throw new Error('no matching control');
    return found;
  };
  const press = async (match: (label: string) => boolean) => {
    await act(async () => {
      (byLabel(match).props.onPress as () => void)();
      await Promise.resolve();
    });
  };
  const styleOf = (type: string): ViewStyle[] =>
    hosts()
      .filter((node) => String(node.type) === type)
      .map(
        (node) =>
          StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>) ?? {},
      );
  const scrollContent = (): ViewStyle => {
    const scroll = hosts().find((node) => String(node.type) === 'ScrollView');
    if (scroll === undefined) throw new Error('no scroll view');
    return (
      StyleSheet.flatten(
        scroll.props.contentContainerStyle as StyleProp<ViewStyle>,
      ) ?? {}
    );
  };
  return {
    ...fakes,
    plugin,
    press,
    pressLabel: (text: string) => press((label) => label === text),
    texts: () =>
      hosts()
        .filter((node) => String(node.type) === 'Text')
        .map(textOf),
    frame: () => styleOf('View').find((s) => s.paddingTop === INSETS.top),
    views: () => styleOf('View'),
    scrollContent,
  };
}
