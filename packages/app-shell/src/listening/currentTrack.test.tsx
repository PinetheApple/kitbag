// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import {
  MiniPlayerBar,
  QUEUE_TEXT,
  SheetHost,
  ThemeProvider,
} from '@kitbag/core-design';
import {
  songPlayerStore,
  stemPlayerStore,
  useMiniPlayerStartFailure,
  useShownSong,
  useViewPlayLabel,
  type LibrarySongRow,
  type LibraryStemSetRow,
  type QueuedSong,
} from '@kitbag/core-state';
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MiniPlayer } from './MiniPlayer.tsx';
import { useIsCurrentRow } from './nowPlaying.ts';
import { NowPlaying } from './QueueRows.tsx';
import { useMixerFrame } from './useMixerFrame.ts';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SONG_ID = 4;
const SET_ID = 7;
const SONG_TITLE = 'Hum';
const STEM_TITLE = 'Night Bus';
const VIEWED_TITLE = 'Tin Roof';

const songRow = { kind: 'song', id: SONG_ID } as LibrarySongRow;
const stemRow = { kind: 'stems', id: SET_ID } as LibraryStemSetRow;

interface Seen {
  shown: QueuedSong | null;
  retry: unknown;
  playLabel: string | undefined;
  songRowCurrent: boolean;
  stemRowCurrent: boolean;
}

const seen: Partial<Seen> = {};

function Probe() {
  seen.shown = useShownSong();
  seen.retry = useMiniPlayerStartFailure().retry;
  seen.playLabel = useViewPlayLabel(VIEWED_TITLE, true);
  seen.songRowCurrent = useIsCurrentRow(songRow);
  seen.stemRowCurrent = useIsCurrentRow(stemRow);
  return null;
}

const ignore = () => undefined;

const songBefore = songPlayerStore.getState();
const stemBefore = stemPlayerStore.getState();
let mounted: ReactTestRenderer | undefined;

beforeEach(() => {
  songPlayerStore.setState({
    status: 'ready',
    songId: SONG_ID,
    title: SONG_TITLE,
  });
  stemPlayerStore.setState({
    status: 'ready',
    setId: SET_ID,
    title: STEM_TITLE,
  });
});

afterEach(() => {
  act(() => {
    mounted?.unmount();
  });
  mounted = undefined;
  songPlayerStore.setState(songBefore, true);
  stemPlayerStore.setState(stemBefore, true);
});

function mount(): ReactTestRenderer {
  act(() => {
    mounted = create(
      <ThemeProvider mode="dark">
        <SheetHost topInset={0}>
          <Probe />
          <NowPlaying />
          <MiniPlayer
            usePlayhead={useMixerFrame}
            bottomInset={0}
            onOpenSong={ignore}
            onOpenStemSet={ignore}
            onOpenQueue={ignore}
          />
        </SheetHost>
      </ThemeProvider>,
    );
  });
  if (mounted === undefined) throw new Error('not mounted');
  return mounted;
}

function nowPlayingLabels(renderer: ReactTestRenderer): string[] {
  return renderer.root
    .findAll(
      (node) =>
        typeof node.type === 'string' &&
        typeof node.props.accessibilityLabel === 'string' &&
        node.props.accessibilityLabel.startsWith(`${QUEUE_TEXT.nowPlaying}: `),
    )
    .map((node) => node.props.accessibilityLabel as string);
}

describe('the current track with a song and a stem song both ready', () => {
  it('is the stem song in the play order', () => {
    mount();
    expect(seen.shown).toEqual({ kind: 'stems', id: SET_ID });
  });

  it('is the stem song in the queue sheet now-playing row', () => {
    expect(nowPlayingLabels(mount())).toEqual([
      `${QUEUE_TEXT.nowPlaying}: ${STEM_TITLE}`,
    ]);
  });

  it('is the stem song in the mini player', () => {
    expect(mount().root.findByType(MiniPlayerBar).props.tile).toBe('stems');
  });

  it('retries the stem song when the mini player start fails', () => {
    mount();
    expect(seen.retry).toBe(stemPlayerStore.getState().retryStart);
  });

  it('names the stem song as the one a viewed song stops', () => {
    mount();
    expect(seen.playLabel).toContain(STEM_TITLE);
  });

  it('marks only the stem song row as current', () => {
    mount();
    expect(seen.stemRowCurrent).toBe(true);
    expect(seen.songRowCurrent).toBe(false);
  });
});
