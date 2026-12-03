import { space } from '@kitbag/core-design';
import type { ToolCatalogue } from '@kitbag/core-native';
import {
  DOWNLOAD_OFFER,
  type DownloadOffer,
  type LastToolTile,
  type SavedArrangement,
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
import {
  catalogueTool,
  installedManifest,
} from '../settings/catalogueTool.test-helper.ts';

interface GridTile {
  readonly id: string;
  readonly subtext: string;
  readonly onPress?: () => void;
}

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
  tools: [catalogueTool('recorder'), catalogueTool('trainer')],
};

const more = vi.hoisted(() => {
  const none: MoreDownloads = { offer: null, data: {} };
  return { none, downloads: none };
});

const home = vi.hoisted(() => ({
  tiles: [] as GridTile[][],
  moreSubtitles: [] as (string | null)[],
  moreSheets: [] as MoreSheet[],
  push: vi.fn<(href: unknown) => void>(),
  rows: [] as {
    readonly title: string;
    readonly subtitle?: string | undefined;
  }[],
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
  toolId: undefined as string | undefined,
  tile: undefined as LastToolTile | undefined,
  arrangement: undefined as SavedArrangement | undefined,
  arrange: () => undefined,
  off: [] as string[],
  catalogue: null as ToolCatalogue | null,
  stopped: [] as string[],
  diedLoading: [] as string[],
  loaded: true,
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
    ToolGrid: (props: { readonly tiles: GridTile[] }) => {
      home.tiles.push(props.tiles);
      return null;
    },
    ToolRow: (props: {
      readonly title: string;
      readonly subtitle?: string | undefined;
    }) => {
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
    useToolBreaker: useStore,
    useToolInstall: useStore,
    useTools: useStore,
    useTuner: useStore,
  };
});

vi.mock('@/tools/compiledToolsContext', () => ({
  useCompiledTools: () => ({
    tuner: { useHomeSubtext: () => 'Standard' },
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
      tiles: [TOOL_ID.metronome, TOOL_ID.tuner, TOOL_ID.library, TOOL_ID.stems],
      subtitle: '1 tool',
      more: [TOOL_ID.practiceHistory],
    });
  });

  it('leaves a tool that is off out of both', () => {
    expect(listed([TOOL_ID.tuner])).toEqual({
      tiles: [TOOL_ID.metronome, TOOL_ID.library, TOOL_ID.stems],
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

describe('HomeScreen downloaded tool tiles', () => {
  const DRONE_ID = 'drone';
  const DRONE_ROUTE = `/t/${DRONE_ID}`;
  const DRONE_SUMMARY = 'Reference tones under your playing';
  const BUILT_TILES = [
    TOOL_ID.metronome,
    TOOL_ID.tuner,
    TOOL_ID.library,
    TOOL_ID.stems,
  ];
  const CATALOGUE: ToolCatalogue = {
    hostVersionName: null,
    indexProblem: null,
    highWaterProblem: null,
    tools: [
      catalogueTool(DRONE_ID, {
        installedVersion: '1.0.2',
        installedManifest: installedManifest({
          name: 'Drone',
          icon: 'sound',
          summary: DRONE_SUMMARY,
          routes: [DRONE_ROUTE],
          homeTile: { label: 'Drone', route: DRONE_ROUTE },
        }),
      }),
    ],
  };

  afterEach(() => {
    Object.assign(storeState, {
      catalogue: null,
      off: [],
      stopped: [],
      toolId: undefined,
      tile: undefined,
      arrangement: undefined,
      loaded: true,
    });
  });

  const shown = () => {
    home.tiles.length = 0;
    home.moreSheets.length = 0;
    home.rows.length = 0;
    renderRecorded(createElement(HomeScreen));
    return home.tiles[0] ?? [];
  };

  const shownIds = () => shown().map((tile) => tile.id);

  it('shows no downloaded tile before the tool list is read', () => {
    expect(shownIds()).toEqual(BUILT_TILES);
  });

  it('puts the tile after the other tiles, with its summary', () => {
    storeState.catalogue = CATALOGUE;
    const tiles = shown();
    expect(tiles.map((tile) => tile.id)).toEqual([...BUILT_TILES, DRONE_ID]);
    expect(tiles.at(-1)?.subtext).toBe(DRONE_SUMMARY);
  });

  it('opens the tool on its route', () => {
    storeState.catalogue = CATALOGUE;
    home.push.mockClear();
    shown().at(-1)?.onPress?.();
    expect(home.push.mock.calls).toEqual([[DRONE_ROUTE]]);
  });

  it('never shows the tile of a tool that is off', () => {
    storeState.catalogue = CATALOGUE;
    storeState.off = [DRONE_ID];
    expect(shownIds()).toEqual(BUILT_TILES);
  });

  it('never shows the tile of a tool the breaker stopped', () => {
    storeState.catalogue = CATALOGUE;
    storeState.stopped = [DRONE_ID];
    expect(shownIds()).toEqual(BUILT_TILES);
  });

  it('lists a hidden downloaded tool under More tools', () => {
    storeState.catalogue = CATALOGUE;
    storeState.arrangement = [{ toolId: DRONE_ID, size: '1x1', hidden: true }];
    expect(shownIds()).not.toContain(DRONE_ID);
    expect(home.moreSheets[0]?.items.map((item) => item.tool.id)).toContain(
      DRONE_ID,
    );
  });

  it('continues to the downloaded tool last used', () => {
    storeState.catalogue = CATALOGUE;
    storeState.toolId = DRONE_ID;
    shown();
    expect(home.rows[0]).toMatchObject({
      title: 'Continue · Drone',
      subtitle: DRONE_SUMMARY,
    });
  });

  it('never shows a stopped tool when the tool list lands before the breaker start state', () => {
    storeState.catalogue = CATALOGUE;
    storeState.loaded = false;
    expect(shownIds()).toEqual(BUILT_TILES);

    storeState.loaded = true;
    storeState.stopped = [DRONE_ID];
    expect(shownIds()).toEqual(BUILT_TILES);
  });

  describe('Continue before the tool list is read', () => {
    const UNSUMMARISED: LastToolTile = {
      name: 'Drone',
      icon: 'sound',
      route: DRONE_ROUTE,
    };
    const TILE: LastToolTile = { ...UNSUMMARISED, summary: DRONE_SUMMARY };
    const continueRow = () => {
      shown();
      return home.rows.find((row) => row.title.startsWith('Continue'));
    };

    it('shows the stored tile of the downloaded tool on the first frame', () => {
      Object.assign(storeState, { toolId: DRONE_ID, tile: TILE });
      expect(continueRow()).toMatchObject({
        title: 'Continue · Drone',
        subtitle: DRONE_SUMMARY,
      });
    });

    it('shows no subtitle for a tool with no summary', () => {
      Object.assign(storeState, { toolId: DRONE_ID, tile: UNSUMMARISED });
      expect(continueRow()?.subtitle).toBeUndefined();
    });

    it('hides it once the read finds the tool removed', () => {
      Object.assign(storeState, {
        toolId: DRONE_ID,
        tile: TILE,
        catalogue: { ...CATALOGUE, tools: [] },
      });
      expect(continueRow()).toBeUndefined();
    });

    it('hides it while the tool is off', () => {
      Object.assign(storeState, { toolId: DRONE_ID, tile: TILE });
      storeState.off = [DRONE_ID];
      expect(continueRow()).toBeUndefined();
    });
  });
});
