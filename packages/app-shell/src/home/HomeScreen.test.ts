import { space } from '@kitbag/core-design';
import { KB_TOOL_DOWNLOADS, type ToolCatalogue } from '@kitbag/core-native';
import type { ToolPlugin } from '@kitbag/core-plugin-api';
import {
  configureToolUpdateCheck,
  DOWNLOAD_OFFER,
  type DownloadOffer,
  type LastToolTile,
  type SavedArrangement,
} from '@kitbag/core-state';
import { manifest as earTrainerManifest } from '@kitbag/tool-ear-trainer/manifest';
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

type FakeTool = Pick<ToolPlugin, 'id' | 'useHomeSubtext'>;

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
  tiles: [] as GridTile[][],
  moreSubtitles: [] as (string | null)[],
  moreSheets: [] as MoreSheet[],
  push: vi.fn<(href: unknown) => void>(),
  rows: [] as {
    readonly title: string;
    readonly subtitle?: string | undefined;
  }[],
  lockedSubtext: undefined as string | undefined,
  registered: [] as readonly FakeTool[],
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
  data: {},
  storedSwitch: () => undefined,
  stopped: [] as string[],
  diedLoading: [] as string[],
  loaded: true,
  subtexts: {},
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
    NoticeSnackbar: () => null,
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
    useToolSubtextCache: useStore,
  };
});

vi.mock('@/tools/compiledToolsContext', () => ({
  useCompiledTools: () => ({ registered: home.registered }),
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
const { HOME_TOOLS, TOOL_ID } = await import('./registry.ts');

const DRONE_SUBTEXT = 'A3 · root';
const EAR_TRAINER_SUBTEXT = 'A major · 90% last time';

home.registered = [
  { id: TOOL_ID.tuner, useHomeSubtext: () => 'Standard' },
  { id: TOOL_ID.stems },
  { id: TOOL_ID.drone, useHomeSubtext: () => DRONE_SUBTEXT },
  { id: TOOL_ID.intonation, useHomeSubtext: () => '5th above A3 · best ±5 ¢' },
  { id: earTrainerManifest.id, useHomeSubtext: () => EAR_TRAINER_SUBTEXT },
  { id: TOOL_ID.sync, useHomeSubtext: () => home.lockedSubtext },
];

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
        earTrainerManifest.id,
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
        earTrainerManifest.id,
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

  it('falls back to the tool summary when a contribution returns nothing', () => {
    const sync = HOME_TOOLS.find((tool) => tool.id === TOOL_ID.sync);
    expect(syncSubtitle(undefined)).toBe(sync?.summary);
  });
});

describe('HomeScreen tool contributions', () => {
  afterEach(() => {
    storeState.off = [];
  });

  const subtexts = (off: string[]) => {
    storeState.off = off;
    home.tiles.length = 0;
    renderRecorded(createElement(HomeScreen));
    const tiles = home.tiles[0] ?? [];
    return Object.fromEntries(tiles.map((tile) => [tile.id, tile.subtext]));
  };

  it("puts each registered tool's subtext on its own tile", () => {
    expect(subtexts([])).toMatchObject({
      [TOOL_ID.drone]: DRONE_SUBTEXT,
      [earTrainerManifest.id]: EAR_TRAINER_SUBTEXT,
    });
  });

  it('shows no tile for a tool switched off, and keeps the others', () => {
    const shown = subtexts([TOOL_ID.drone]);
    expect(shown).not.toHaveProperty(TOOL_ID.drone);
    expect(shown[earTrainerManifest.id]).toBe(EAR_TRAINER_SUBTEXT);
  });
});

describe('HomeScreen downloaded tool tiles', () => {
  const DOWNLOADED_ID = 'not-a-tool';
  const DOWNLOADED_ROUTE = `/t/${DOWNLOADED_ID}`;
  const DOWNLOADED_SUMMARY = 'Reference tones under your playing';
  const BUILT_TILES = [
    TOOL_ID.metronome,
    TOOL_ID.tuner,
    TOOL_ID.library,
    TOOL_ID.stems,
    TOOL_ID.drone,
    TOOL_ID.intonation,
    earTrainerManifest.id,
  ];
  const CATALOGUE: ToolCatalogue = {
    hostVersionName: null,
    indexProblem: null,
    highWaterProblem: null,
    tools: [
      catalogueTool(DOWNLOADED_ID, {
        installedVersion: '1.0.2',
        installedManifest: installedManifest({
          name: 'Not a tool',
          icon: 'sound',
          summary: DOWNLOADED_SUMMARY,
          routes: [DOWNLOADED_ROUTE],
          homeTile: { label: 'Not a tool', route: DOWNLOADED_ROUTE },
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
    expect(tiles.map((tile) => tile.id)).toEqual([
      ...BUILT_TILES,
      DOWNLOADED_ID,
    ]);
    expect(tiles.at(-1)?.subtext).toBe(DOWNLOADED_SUMMARY);
  });

  it('opens the tool on its route', () => {
    storeState.catalogue = CATALOGUE;
    home.push.mockClear();
    shown().at(-1)?.onPress?.();
    expect(home.push.mock.calls).toEqual([[DOWNLOADED_ROUTE]]);
  });

  it('never shows the tile of a tool that is off', () => {
    storeState.catalogue = CATALOGUE;
    storeState.off = [DOWNLOADED_ID];
    expect(shownIds()).toEqual(BUILT_TILES);
  });

  it('never shows the tile of a tool the breaker stopped', () => {
    storeState.catalogue = CATALOGUE;
    storeState.stopped = [DOWNLOADED_ID];
    expect(shownIds()).toEqual(BUILT_TILES);
  });

  it('lists a hidden downloaded tool under More tools', () => {
    storeState.catalogue = CATALOGUE;
    storeState.arrangement = [
      { toolId: DOWNLOADED_ID, size: '1x1', hidden: true },
    ];
    expect(shownIds()).not.toContain(DOWNLOADED_ID);
    expect(home.moreSheets[0]?.items.map((item) => item.tool.id)).toContain(
      DOWNLOADED_ID,
    );
  });

  it('continues to the downloaded tool last used', () => {
    storeState.catalogue = CATALOGUE;
    storeState.toolId = DOWNLOADED_ID;
    shown();
    expect(home.rows[0]).toMatchObject({
      title: 'Continue · Not a tool',
      subtitle: DOWNLOADED_SUMMARY,
    });
  });

  it('never shows a stopped tool when the tool list lands before the breaker start state', () => {
    storeState.catalogue = CATALOGUE;
    storeState.loaded = false;
    expect(shownIds()).toEqual(BUILT_TILES);

    storeState.loaded = true;
    storeState.stopped = [DOWNLOADED_ID];
    expect(shownIds()).toEqual(BUILT_TILES);
  });

  describe('Continue before the tool list is read', () => {
    const UNSUMMARISED: LastToolTile = {
      name: 'Not a tool',
      icon: 'sound',
      route: DOWNLOADED_ROUTE,
    };
    const TILE: LastToolTile = { ...UNSUMMARISED, summary: DOWNLOADED_SUMMARY };
    const continueRow = () => {
      shown();
      return home.rows.find((row) => row.title.startsWith('Continue'));
    };

    it('shows the stored tile of the downloaded tool on the first frame', () => {
      Object.assign(storeState, { toolId: DOWNLOADED_ID, tile: TILE });
      expect(continueRow()).toMatchObject({
        title: 'Continue · Not a tool',
        subtitle: DOWNLOADED_SUMMARY,
      });
    });

    it('shows no subtitle for a tool with no summary', () => {
      Object.assign(storeState, { toolId: DOWNLOADED_ID, tile: UNSUMMARISED });
      expect(continueRow()?.subtitle).toBeUndefined();
    });

    it('hides it once the read finds the tool removed', () => {
      Object.assign(storeState, {
        toolId: DOWNLOADED_ID,
        tile: TILE,
        catalogue: { ...CATALOGUE, tools: [] },
      });
      expect(continueRow()).toBeUndefined();
    });

    it('hides it while the tool is off', () => {
      Object.assign(storeState, { toolId: DOWNLOADED_ID, tile: TILE });
      storeState.off = [DOWNLOADED_ID];
      expect(continueRow()).toBeUndefined();
    });
  });

  describe('with a last session kept from an earlier launch', () => {
    const LAST_SESSION = 'A major · 0% last time';

    afterEach(() => {
      storeState.subtexts = {};
    });

    it('shows it on the tile and on Continue without loading the tool', () => {
      Object.assign(storeState, {
        catalogue: CATALOGUE,
        toolId: DOWNLOADED_ID,
        subtexts: { [DOWNLOADED_ID]: LAST_SESSION },
      });
      expect(shown().at(-1)?.subtext).toBe(LAST_SESSION);
      expect(home.rows[0]).toMatchObject({
        title: 'Continue · Not a tool',
        subtitle: LAST_SESSION,
      });
    });

    it('hides it while the tool is removed', () => {
      Object.assign(storeState, {
        catalogue: { ...CATALOGUE, tools: [] },
        toolId: DOWNLOADED_ID,
        subtexts: { [DOWNLOADED_ID]: LAST_SESSION },
      });
      expect(shown().map((tile) => tile.subtext)).not.toContain(LAST_SESSION);
      expect(
        home.rows.find((row) => row.title.startsWith('Continue')),
      ).toBeUndefined();
    });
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

describe('HomeScreen with a tool the user had that is not installed', () => {
  const KEPT_ID = 'chords';

  afterEach(() => {
    Object.assign(storeState, {
      catalogue: null,
      data: {},
      storedSwitch: () => undefined,
    });
  });

  const keptTile = () => {
    storeState.catalogue = {
      hostVersionName: null,
      indexProblem: null,
      highWaterProblem: null,
      tools: [catalogueTool(KEPT_ID)],
    };
    Object.assign(storeState, {
      data: { [KEPT_ID]: { bytes: 40, items: 3 } },
      storedSwitch: (toolId: string) => (toolId === KEPT_ID ? true : undefined),
    });
    home.tiles.length = 0;
    renderRecorded(createElement(HomeScreen));
    return (home.tiles[0] ?? []).find((tile) => tile.id === KEPT_ID);
  };

  it('keeps its tile, marked install to open with its data count', () => {
    expect(keptTile()?.subtext).toBe('Install to open · 3 items kept');
  });

  it("opens the tool's page from the tile", () => {
    const tile = keptTile();
    home.push.mockClear();
    tile?.onPress?.();
    expect(home.push.mock.calls).toEqual([
      [{ pathname: '/settings/tools/[id]', params: { id: KEPT_ID } }],
    ]);
  });
});
