import {
  meterOverrideOf,
  type LibraryRow,
  type LibrarySongRow,
  type ManualTempoChange,
  type SongRecord,
  type TempoCorrection,
  type TempoMode,
} from '@kitbag/core-db';
import { KB_RESULT } from '@kitbag/core-native';
import { createStore, type StoreApi } from 'zustand/vanilla';

import { transportActions } from '../stemPlayer/actions.ts';
import { clickActions, followNewGrid } from '../stemPlayer/clickActions.ts';
import { applyHeldStart, loopActions } from '../stemPlayer/loopActions.ts';
import { UNITY_GAIN, UNSHIFTED_KEY } from '../stemPlayer/mix.ts';
import {
  createMixerClaim,
  mixerClaim,
  type MixerClaim,
} from '../stemPlayer/mixerClaim.ts';
import {
  createMixerClick,
  mixerClick,
  type MixerClick,
} from '../stemPlayer/mixerClick.ts';
import { ATTACHABLE, mixerSession } from '../stemPlayer/mixerSession.ts';
import { cardPresses } from '../stemPlayer/cardPresses.ts';
import {
  endedOnLastFrame,
  songEnds,
  startSong,
} from '../stemPlayer/songEnd.ts';
import { SCRUB_SEEK_DELAY_MS } from '../stemPlayer/store.ts';
import { framesToSeconds, secondsToFrames } from '../stemPlayer/time.ts';
import {
  songLibraryStore,
  type SongLibraryState,
} from '../songLibrary/store.ts';
import { getSongPlayer, type SongPlayerRuntime } from './runtime.ts';
import { playheadBeatSeconds } from './playheadBeat.ts';
import { songCard } from './songCard.ts';
import { countingNow, songCount } from './songCount.ts';
import { songSpeed } from './songSpeed.ts';
import { songWaveform } from './songWaveform.ts';
import {
  linkedPreset,
  readyState,
  songPresetActions,
  type LoadedSong,
} from './songPreset.ts';
import type { SongPlayerActions } from './actions.ts';
import {
  songClickActions,
  songClickEngine,
  standaloneMetronome,
  type SongClickMetronome,
} from './songClick.ts';
import {
  analysedSongGrid,
  NO_ANALYSIS,
  overrideDisagrees,
  recordGrid,
  sameGrid,
  type AnalysedSong,
  type SongGrid,
} from './songGrid.ts';
import { analysedOfferOf, songManualTempo } from './manualTempo.ts';
import { tempoPreview } from './tempoPreview.ts';
import { heldWhileSaving } from './heldWhileSaving.ts';
import { songTempo } from './songTempo.ts';
import {
  analysedBpmOf,
  closedState,
  factsOf,
  namesOf,
  shownGrid,
  tempoFacts,
  type SongPlayerState,
} from './state.ts';

const SONG_TRACK = 0;
// Sub-frame rounding from a rate change must never rewrite the stored length.
export const STORED_LENGTH_TOLERANCE_SEC = 0.01;

export type SongPlayerStore = SongPlayerState & SongPlayerActions;

export type SongLibraryRows = Pick<
  StoreApi<Pick<SongLibraryState, 'rows' | 'ready' | 'failed'>>,
  'subscribe'
>;

interface SongPlayerOptions {
  readonly scrubSeekDelayMs?: number;
  readonly mixerClaim?: MixerClaim;
  readonly library?: SongLibraryRows;
  readonly mixerClick?: MixerClick;
  readonly metronome?: SongClickMetronome;
  readonly now?: () => number;
}

export function createSongPlayerStore(
  runtimeOf: () => SongPlayerRuntime = getSongPlayer,
  options: SongPlayerOptions = {},
): StoreApi<SongPlayerStore> {
  const {
    scrubSeekDelayMs = SCRUB_SEEK_DELAY_MS,
    mixerClaim: claim = createMixerClaim(),
    library,
    mixerClick: songClick = createMixerClick(),
    metronome = standaloneMetronome,
    now = Date.now,
  } = options;
  let trackRequested = false;
  let masterToRestore: number | null = null;
  let loading: Promise<void> = Promise.resolve();
  let analysed: AnalysedSong = NO_ANALYSIS;
  let playedLengthSec: number | null = null;
  const heldCorrection = heldWhileSaving<TempoCorrection>();

  const teardownTracks = () => {
    const { commands } = runtimeOf();
    if (trackRequested) commands.mixerUnloadTrack(SONG_TRACK);
    trackRequested = false;
    if (masterToRestore !== null) commands.mixerSetMasterGain(masterToRestore);
    masterToRestore = null;
  };

  return createStore<SongPlayerStore>((set, get, api) => {
    const counting = countingNow(get, runtimeOf);
    const clickEngine = songClickEngine({ set, get, metronome, counting });
    const clickSettings = songClickActions({ set, get, metronome });
    api.subscribe(clickEngine.followSong);
    const mixer = mixerSession({
      set,
      get,
      runtimeOf,
      scrubSeekDelayMs,
      claim,
      mixerClick: songClick,
      isOpen: () => get().songId !== null,
      beforeTeardown: () => {
        if (counting()) clickEngine.countDropped();
      },
      teardownTracks,
      counting,
      followsPlayOrder: true,
      resetState: () => {
        set(closedState);
      },
    });
    const { live, scrubSeek } = mixer;
    const ends = songEnds(
      () => endedOnLastFrame(get(), runtimeOf().engine, counting()),
      mixer.current,
    );
    mixer.onSongEnded(ends.reported);

    mixer.onLastRelease({ keepsSong: () => get().status === 'ready' });
    const context = { set, get, runtimeOf, session: mixer.current };
    const presets = songPresetActions({ ...context, live });
    const presses = cardPresses(mixer.current, ends);
    const count = songCount(
      context,
      mixer,
      api,
      clickEngine,
      presses.requests,
      now,
    );
    const gridFollowers = { gridReplaced: count.gridReplaced };
    const card = songCard({
      ...context,
      close: mixer.close,
      cardStopped: mixer.cardStopped,
      start: count,
      card: mixer.card,
    });
    const speed = songSpeed(context, count.rateSet);
    mixer.onSongStopped(() => {
      ends.stopped();
      card.stopped();
    });

    const waveform = songWaveform({ set, runtimeOf, live });

    const correctStoredLength = (record: SongRecord, decodedSec: number) => {
      const driftSec = Math.abs(decodedSec - record.durationSec);
      if (driftSec <= STORED_LENGTH_TOLERANCE_SEC) return;
      void runtimeOf().library.correctDuration(record.id, decodedSec);
    };

    const unshiftKey = async (opened: number) => {
      const { commands } = runtimeOf();
      const key = await commands.mixerTrackPitch(SONG_TRACK);
      if (!live(opened)) return false;
      if (key === UNSHIFTED_KEY) return true;
      return mixer.awaitReset(
        opened,
        commands.mixerSetTrackPitch(SONG_TRACK, UNSHIFTED_KEY),
      );
    };

    const withPlayedLength = (record: SongRecord): SongRecord =>
      playedLengthSec === null
        ? record
        : { ...record, durationSec: playedLengthSec };

    const becomeReady = async (opened: number, loaded: LoadedSong) => {
      analysed = loaded.record;
      set(readyState(loaded, get().clickSettings));
      waveform.show(opened, loaded.record.waveformPath);
      if (loaded.preset !== undefined && !get().click)
        await get().toggleClick();
    };

    const load = async (opened: number, songId: number) => {
      const runtime = runtimeOf();
      const { commands } = runtime;
      const [record, preset] = await Promise.all([
        runtime.records.readSong(songId),
        linkedPreset(runtime, songId),
      ]);
      if (!live(opened)) return;
      if (record === undefined) {
        set({ status: 'missing' });
        return;
      }
      set(factsOf(record, modes.modeFor(record)));
      const engineRate = await mixer.startEngine(opened);
      if (engineRate === null) return;
      if (!(await mixer.clearSessionLeftovers(opened))) return;
      if (!(await speed.opening(opened, record.speed, mixer.applyOpeningRate)))
        return;
      const master = await commands.mixerMasterGain();
      if (!live(opened)) return;
      // The stem player's master level has no control on this screen.
      masterToRestore = master;
      commands.mixerSetMasterGain(UNITY_GAIN);
      trackRequested = true;
      const loaded = await commands.loadTrack(SONG_TRACK, record.filePath);
      if (!live(opened)) return;
      if (loaded !== KB_RESULT.KB_OK) {
        set({ status: 'failed' });
        return;
      }
      if (!(await unshiftKey(opened))) return;
      const decoded = await commands.mixerTrackFrames(SONG_TRACK);
      if (!live(opened)) return;
      const durationFrames =
        decoded > 0 ? decoded : secondsToFrames(record.durationSec, engineRate);
      if (durationFrames <= 0) {
        set({ status: 'failed' });
        return;
      }
      if (decoded > 0) {
        playedLengthSec = framesToSeconds(decoded, engineRate);
        correctStoredLength(record, playedLengthSec);
      }
      await becomeReady(opened, {
        record: withPlayedLength(record),
        preset,
        engineRate,
        durationFrames,
      });
    };

    const isOpenAndReady = (songId: number) => {
      const { status, songId: openSong } = get();
      return status === 'ready' && openSong === songId;
    };

    const showGrid = (grid: SongGrid, facts: Partial<SongPlayerState>) => {
      const regrid = !sameGrid(get(), grid);
      set({
        ...facts,
        detected: grid.detected,
        ...(regrid ? shownGrid(grid) : {}),
      });
      if (regrid) void followNewGrid(context, gridFollowers);
    };
    const preview = tempoPreview({ get, analysed: () => analysed, showGrid });

    const applyTempoMode = (mode: TempoMode) => {
      const { meterOverride, tempoCorrection } = get();
      showGrid(
        analysedSongGrid(analysed, mode, meterOverride, tempoCorrection),
        tempoFacts(analysed, mode, tempoCorrection),
      );
    };
    const applyManualTempo = ({
      manualTempo,
      meterOverride,
    }: ManualTempoChange) => {
      analysed = { ...analysed, manualTempo };
      preview.reset();
      const { tempoMode, tempoCorrection } = get();
      showGrid(
        analysedSongGrid(analysed, tempoMode, meterOverride, tempoCorrection),
        {
          ...tempoFacts(analysed, tempoMode, tempoCorrection),
          manualTempo,
          meterOverride,
          meterNotice: null,
          tempoPreview: null,
        },
      );
    };
    const manual = songManualTempo({ ...context, apply: applyManualTempo });
    const modes = songTempo(context, applyTempoMode);
    const loops = loopActions(context);

    const endAsGone = () => {
      mixer.close();
      set({ status: 'missing' });
    };

    const followAnalysis = (opened: number, stored: SongRecord) => {
      const correction = heldCorrection.current();
      const played = withPlayedLength(stored);
      const record =
        correction === null
          ? played
          : { ...played, tempoCorrection: correction };
      const ready = get().status === 'ready';
      const mode = modes.modeFor(record);
      const previewed = ready ? preview.over(record, mode) : null;
      const grid = previewed?.grid ?? recordGrid(record, mode);
      const regrid = ready && !sameGrid(get(), grid);
      const reanalysed = ready && !sameGrid(analysed, record);
      if (ready) analysed = record;
      const notice = reanalysed && overrideDisagrees(record, mode);
      const facts = factsOf(record, mode);
      const offer = reanalysed
        ? analysedOfferOf(record.manualTempo, facts.analysedBpm ?? null)
        : null;
      set({
        ...facts,
        ...(offer === null ? {} : { analysedOffer: offer }),
        ...(ready
          ? { meterOverride: meterOverrideOf(record), detected: grid.detected }
          : {}),
        ...(notice ? { meterNotice: grid.detected } : {}),
        ...(regrid ? shownGrid(grid) : {}),
        ...(previewed === null ? {} : { tempoPreview: previewed.tempoPreview }),
      });
      if (ready) waveform.show(opened, record.waveformPath);
      if (regrid) void followNewGrid(context, gridFollowers);
    };

    const refreshFacts = async (opened: number, songId: number) => {
      const record = await runtimeOf().records.readSong(songId);
      if (!live(opened)) return;
      if (record === undefined) endAsGone();
      else followAnalysis(opened, record);
    };

    const reread = (opened: number, songId: number) => {
      loading = loading
        .then(() => refreshFacts(opened, songId))
        .catch((error: unknown) => {
          console.warn('[kitbag] song facts unreadable', error);
        });
      return loading;
    };

    const followLibrary = (rows: readonly LibraryRow[]) => {
      const { songId } = get();
      if (songId === null) return;
      const row = rows.find(
        (candidate): candidate is LibrarySongRow =>
          candidate.kind === 'song' && candidate.id === songId,
      );
      if (row === undefined) return;
      card.named(namesOf(row));
      void reread(mixer.current(), songId);
    };

    library?.subscribe((state, previous) => {
      if (state.rows === previous.rows || !state.ready || state.failed) return;
      followLibrary(state.rows);
    });

    const begin = (songId: number, bars: number) => {
      const opened = mixer.begin();
      analysed = NO_ANALYSIS;
      playedLengthSec = null;
      heldCorrection.reset();
      modes.reset();
      manual.reset();
      preview.reset();
      waveform.reset(bars);
      set({
        ...closedState,
        ...clickSettings.seeded(closedState),
        status: 'loading',
        songId,
      });
      loading = load(opened, songId).catch((error: unknown) => {
        console.warn('[kitbag] song failed to open', error);
        if (live(opened)) set({ status: 'failed' });
      });
      return opened;
    };

    return {
      ...closedState,
      open: (songId, bars) => {
        const { songId: current, status } = get();
        if (current === songId && ATTACHABLE.has(status)) {
          const opened = mixer.current();
          const hold = mixer.hold(opened);
          return { hold, loaded: reread(opened, songId) };
        }
        const opened = begin(songId, bars);
        return { hold: mixer.hold(opened), loaded: loading };
      },
      takeOver: (songId, bars, held, start) =>
        startSong(
          {
            ends,
            begin: (id) => begin(id, bars),
            load: () => loading,
            live,
            ready: () => get().status === 'ready',
            play: (head) => {
              if (head === undefined) get().togglePlay();
              else get().playFrom(head);
            },
            ...(held === undefined
              ? {}
              : { prepare: () => applyHeldStart(held, loops.setLoop, get) }),
          },
          songId,
          start,
        ),
      handOver: mixer.handOver,
      ...presses.actions,
      onSongEnd: ends.subscribe,
      songStillEnded: ends.stands,
      stopAdvancing: () => {
        if (!ends.gaveUp()) return;
        if (mixer.hasHolders()) runtimeOf().commands.songTransportHide();
        else mixer.close();
      },
      handToMetronome: () => {
        runtimeOf().sharedMetronome.showStopped();
        mixer.close();
      },
      close: mixer.close,
      onCardStop: mixer.onCardStop,
      meterOverrideChanged: (songId, override) => {
        if (!isOpenAndReady(songId)) return;
        const meterOverride = meterOverrideOf(override);
        const { tempoMode, tempoCorrection } = get();
        showGrid(
          analysedSongGrid(analysed, tempoMode, meterOverride, tempoCorrection),
          { meterOverride, meterNotice: null },
        );
      },
      tempoCorrectionChanged: (songId, tempoCorrection) => {
        if (!isOpenAndReady(songId)) return;
        heldCorrection.hold(tempoCorrection);
        const { tempoMode, meterOverride } = get();
        showGrid(
          analysedSongGrid(analysed, tempoMode, meterOverride, tempoCorrection),
          {
            ...tempoFacts(analysed, tempoMode, tempoCorrection),
            tempoCorrection,
            analysedBpm: analysedBpmOf(analysed, tempoMode, tempoCorrection),
          },
        );
      },
      tempoCorrectionSettled: (songId) => {
        if (get().songId === songId) heldCorrection.settle();
      },
      playheadBeatSeconds: () => playheadBeatSeconds(get(), runtimeOf()),
      previewTempo: preview.previewTempo,
      playheadSeconds: () =>
        framesToSeconds(runtimeOf().engine.position(), get().engineRate),
      dismissMeterNotice: () => {
        set({ meterNotice: null });
      },
      ...transportActions(
        get,
        runtimeOf,
        mixer.card,
        scrubSeek,
        count.afterSeek,
        card.start,
      ),
      ...loops.actions,
      ...clickActions(context, mixer.pendingClick, {
        recountWithClickOff: count.recountWithClickOff,
        recountWithClickOn: count.recountWithClickOn,
        clickStarting: clickEngine.clickStarting,
      }),
      ...clickSettings.actions,
      saveForSong: presets.saveForSong,
      setTempoMode: modes.setTempoMode,
      ...manual.actions,
      ...speed.actions,
    };
  });
}

export const songPlayerStore = createSongPlayerStore(getSongPlayer, {
  mixerClaim,
  library: songLibraryStore,
  mixerClick,
});
