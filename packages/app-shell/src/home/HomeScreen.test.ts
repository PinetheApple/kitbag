import { space } from '@kitbag/core-design';
import { KB_TOOL_DOWNLOADS } from '@kitbag/core-native';
import {
  configureToolUpdateCheck,
  DOWNLOAD_OFFER,
  type DownloadOffer,
} from '@kitbag/core-state';
import { createElement } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  contentStyle,
  frameStyle,
  itKeepsSafeAreaInsetsOutOfTheScroll,
  NAV_BAR,
  renderRecorded,
} from '../safeAreaInsets.test-helper.ts';
import { catalogueTool } from '../settings/catalogueTool.test-helper.ts';

interface MoreItem {
  readonly tool: { readonly id: string };
  readonly onPress: () => void;
}

interface MoreSheet {
  readonly items: MoreItem[];
  readonly offer: DownloadOffer | null;
  readonly onOpenToolPage: (toolId: string) => void;
  readonly onOpenTools: () => void;
}

interface MoreDownloads {
  readonly offer: DownloadOffer | null;
  readonly data: Readonly<Record<string, never>>;
}

const OFFER: DownloadOffer = {
  kind: DOWNLOAD_OFFER.list,
  tools: [catalogueTool('recorder'), catalogueTool('count')],
};

const more = vi.hoisted(() => {
  const none: MoreDownloads = { offer: null, data: {} };
  return { none, downloads: none };
});

const statusCheck = vi.hoisted(() => vi.fn());

vi.mock('@kitbag/core-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  checkToolStatus: statusCheck,
}));

const home = vi.hoisted(() => ({
  tiles: [] as { readonly id: string }[][],
  moreSubtitles: [] as (string | null)[],
  moreSheets: [] as MoreSheet[],
  push: vi.fn<(href: unknown) => void>(),
  rows: [] as { readonly title: string; readonly subtitle: string }[],
  lockedSubtext: undefined as string | undefined,
}));

const dock = vi.hoisted(() => ({
  docked: false,
  bottomInsets: [] as number[],
  queueOpeners: [] as unknown[],
  openQueue: () => undefined,
}));

const storeState = vi.hoisted(() => ({
  bpm: 120,
  beatsPerBar: 4,
  denominator: 4,
  running: false,
  ramp: { enabled: false, startBpm: 120, targetBpm: 120 },
  tuning: undefined,
  rows: [],
  failed: false,
  toolId: undefined,
  arrangement: undefined,
  arrange: () => undefined,
  off: [] as string[],
}));

vi.mock(
  'react-native',
  async () =>
    (await import('../safeAreaInsets.test-helper.ts')).reactNativeMock,
);

vi.mock(
  'react-native-safe-area-context',
  async () =>
    (await import('../safeAreaInsets.test-helper.ts')).safeAreaContextMock,
);

vi.mock('@kitbag/core-design', async (original) => {
  const pure = await original<Record<string, unknown>>();
  return {
    ...pure,
    AppBar: () => null,
    Button: () => null,
    ToolGrid: (props: { readonly tiles: { readonly id: string }[] }) => {
      home.tiles.push(props.tiles);
      return null;
    },
    ToolRow: (props: { readonly title: string; readonly subtitle: string }) => {
      home.rows.push(props);
      return null;
    },
    createThemedStyles: (await import('../safeAreaInsets.test-helper.ts'))
      .createThemedStylesMock,
  };
});

vi.mock('@kitbag/core-state', async (original) => {
  const useStore = <T>(selector: (state: typeof storeState) => T) =>
    selector(storeState);
  return {
    ...(await original<Record<string, unknown>>()),
    useHomeLayout: useStore,
    useLastTool: useStore,
    useMetronome: useStore,
    useSongLibrary: useStore,
    useTools: useStore,
    useTuner: useStore,
  };
});

vi.mock('@/tools/compiledToolsContext', () => ({
  useCompiledTools: () => ({
    tuner: { useHomeSubtext: () => 'Standard' },
    drone: { useHomeSubtext: () => 'A3 · root' },
    intonation: { useHomeSubtext: () => '5th above A3 · best ±5 ¢' },
    earTrainer: { useHomeSubtext: () => 'A major · 90% last time' },
    sync: { useHomeSubtext: () => home.lockedSubtext },
  }),
}));

vi.mock('expo-router', () => ({
  useRouter: () => ({ push: home.push }),
  useFocusEffect: () => undefined,
}));

vi.mock('../miniPlayer/useMiniPlayerDocked.ts', () => ({
  useAnyMiniPlayerDocked: () => dock.docked,
}));

vi.mock('../miniPlayer/HomeDock.tsx', () => ({
  HomeDock: (props: {
    readonly bottomInset: number;
    readonly onOpenQueue: unknown;
  }) => {
    dock.bottomInsets.push(props.bottomInset);
    dock.queueOpeners.push(props.onOpenQueue);
    return null;
  },
}));

vi.mock('../queue/useQueueSheet.tsx', () => ({
  useQueueSheet: () => ({ open: dock.openQueue, sheet: null }),
}));

vi.mock('./ArrangeSheet.tsx', () => ({ ArrangeSheet: () => null }));
vi.mock('./useMoreToolsDownloads.ts', () => ({
  useMoreToolsDownloads: () => more.downloads,
}));
vi.mock('./MoreToolsRow.tsx', () => ({
  MoreToolsRow: (props: { readonly subtitle: string | null }) => {
    home.moreSubtitles.push(props.subtitle);
    return null;
  },
}));
vi.mock('./MoreToolsSheet.tsx', () => ({
  MoreToolsSheet: (props: MoreSheet) => {
    home.moreSheets.push(props);
    return null;
  },
}));

configureToolUpdateCheck({
  downloads: () => Promise.resolve(KB_TOOL_DOWNLOADS.on),
  checkStatus: statusCheck,
  afterAccepted: () => Promise.resolve(),
});

const { HomeScreen } = await import('./HomeScreen.tsx');
const { TOOL_ID } = await import('./registry.ts');
const { PLAY_ALONG_SUBTEXT } = await import('./subtext.ts');

describe('HomeScreen safe-area insets', () => {
  beforeAll(() => {
    dock.docked = false;
    renderRecorded(createElement(HomeScreen));
  });

  itKeepsSafeAreaInsetsOutOfTheScroll(space.screenInset);

  it('docks no mini-player', () => {
    expect(dock.bottomInsets).toEqual([]);
  });
});

describe('HomeScreen with the mini-player docked', () => {
  beforeAll(() => {
    dock.docked = true;
    renderRecorded(createElement(HomeScreen));
  });

  it('hands the navigation bar inset to the mini-player', () => {
    expect(dock.bottomInsets).toEqual([NAV_BAR]);
  });

  it('opens the queue sheet from the mini-player', () => {
    expect(dock.queueOpeners).toEqual([dock.openQueue]);
  });

  it('ends the scroll above the mini-player, not the navigation bar', () => {
    expect(contentStyle().paddingBottom).toBe(space.screenInset);
  });

  it('leaves the navigation bar to the mini-player rather than the frame', () => {
    expect(frameStyle()?.paddingBottom ?? 0).toBe(0);
  });
});

describe('HomeScreen tiles and More tools', () => {
  afterEach(() => {
    storeState.off = [];
  });

  const listed = (off: string[]) => {
    storeState.off = off;
    home.tiles.length = 0;
    home.moreSubtitles.length = 0;
    home.moreSheets.length = 0;
    renderRecorded(createElement(HomeScreen));
    return {
      tiles: home.tiles[0]?.map((tile) => tile.id),
      subtitle: home.moreSubtitles[0],
      more: home.moreSheets[0]?.items.map((item) => item.tool.id),
    };
  };

  it('opens each More tools row on its tool route', () => {
    listed([]);
    home.push.mockClear();
    for (const item of home.moreSheets[0]?.items ?? []) item.onPress();
    expect(home.push.mock.calls).toEqual([['/practice']]);
  });

  it('on a fresh install puts only Practice history under More tools', () => {
    expect(listed([])).toEqual({
      tiles: [
        TOOL_ID.metronome,
        TOOL_ID.tuner,
        TOOL_ID.library,
        TOOL_ID.stems,
        TOOL_ID.drone,
        TOOL_ID.intonation,
        TOOL_ID.earTrainer,
      ],
      subtitle: '1 tool',
      more: [TOOL_ID.practiceHistory],
    });
  });

  it('leaves a tool that is off out of both', () => {
    expect(listed([TOOL_ID.tuner])).toEqual({
      tiles: [
        TOOL_ID.metronome,
        TOOL_ID.library,
        TOOL_ID.stems,
        TOOL_ID.drone,
        TOOL_ID.intonation,
        TOOL_ID.earTrainer,
      ],
      subtitle: '1 tool',
      more: [TOOL_ID.practiceHistory],
    });
  });
});

describe('HomeScreen tools to download', () => {
  afterEach(() => {
    more.downloads = more.none;
  });

  const rendered = () => {
    home.moreSubtitles.length = 0;
    home.moreSheets.length = 0;
    renderRecorded(createElement(HomeScreen));
  };

  it('counts the hidden tools and the offer in the row subtitle', () => {
    more.downloads = { offer: OFFER, data: {} };
    rendered();
    expect(home.moreSubtitles).toEqual(['1 tool · 2 to download']);
    expect(home.moreSheets[0]?.offer).toBe(OFFER);
  });

  it("opens a tool's page from the sheet", () => {
    rendered();
    home.push.mockClear();
    home.moreSheets[0]?.onOpenToolPage('recorder');
    expect(home.push.mock.calls).toEqual([
      [{ pathname: '/settings/tools/[id]', params: { id: 'recorder' } }],
    ]);
  });

  it('opens Settings, Tools from the sheet', () => {
    rendered();
    home.push.mockClear();
    home.moreSheets[0]?.onOpenTools();
    expect(home.push.mock.calls).toEqual([['/settings/tools']]);
  });
});

describe('HomeScreen Play along row', () => {
  afterEach(() => {
    storeState.off = [];
  });

  const rowTitles = (off: string[]) => {
    storeState.off = off;
    home.rows.length = 0;
    renderRecorded(createElement(HomeScreen));
    return home.rows.map((row) => row.title);
  };

  it('leaves the row out while Play along is off', () => {
    expect(rowTitles([TOOL_ID.sync])).not.toContain('Play along');
  });

  it('restores the row when Play along is back on', () => {
    rowTitles([TOOL_ID.sync]);
    expect(rowTitles([])).toEqual(['Play along']);
  });

  const syncSubtitle = (locked: string | undefined) => {
    home.lockedSubtext = locked;
    home.rows.length = 0;
    renderRecorded(createElement(HomeScreen));
    return home.rows.find((row) => row.title === 'Play along')?.subtitle;
  };

  it('names the lock while Play along follows a song', () => {
    expect(syncSubtitle('Locked · Spotify')).toBe('Locked · Spotify');
  });

  it('says what Play along does while nothing is locked', () => {
    expect(syncSubtitle(undefined)).toBe(PLAY_ALONG_SUBTEXT);
  });
});

describe('HomeScreen and the tool update check', () => {
  it('never checks for tool updates when Home mounts', async () => {
    renderRecorded(createElement(HomeScreen));
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });

    expect(statusCheck).not.toHaveBeenCalled();
  });
});
