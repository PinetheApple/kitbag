import type { ToolHaptics, ToolTone, ToolTuner } from '@kitbag/core-plugin-api';
import { intonationHold } from '@kitbag/core-design';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  useAnimatedReaction,
  useFrameCallback,
  useSharedValue,
  type FrameInfo,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { HoldSettings } from '../context.ts';
import type { TrainerDrone } from '../drone.ts';
import {
  accumulateHold,
  centsFromPure,
  holdRecord,
  holdSummary,
  isHoldSessionDone,
  startHoldSession,
  type BandCents,
  type HoldSession,
  type HoldSessionRecord,
  type HoldSummary,
  type IntonationTarget,
} from '../logic.ts';
import { noteAbove } from './earText.ts';
import { paint, useHoldLive, type HoldLive } from './holdLive.ts';
import type { PitchZone } from './singText.ts';

export type HoldPhase = 'idle' | 'listening';
export type HoldIssue = 'none' | 'micDenied' | 'micFailed';

export interface LevelUp {
  readonly from: BandCents;
  readonly to: BandCents;
}

export interface HoldState {
  readonly phase: HoldPhase;
  readonly band: BandCents;
  readonly levelUp: LevelUp | null;
  readonly zone: PitchZone;
  readonly inBandSeconds: number;
  readonly sessionSeconds: number;
  readonly summary: HoldSummary | null;
  readonly issue: HoldIssue;
  readonly stopped: boolean;
}

export interface HoldDrillOptions {
  readonly tone: ToolTone;
  readonly tuner: ToolTuner;
  readonly haptics: ToolHaptics;
  readonly drone: TrainerDrone;
  readonly startBand: BandCents;
  readonly settings: HoldSettings;
  readonly target: IntonationTarget;
  readonly onRecord: (record: HoldSessionRecord) => void;
}

export interface HoldDrill {
  readonly state: HoldState;
  readonly live: HoldLive;
  readonly start: () => void;
  readonly stop: () => void;
  readonly closeSummary: () => void;
}

type MicOutcome = 'ok' | Exclude<HoldIssue, 'none'>;

const MS_PER_SECOND = 1000;
const NO_FRAME = -1;

function idleState(band: BandCents): HoldState {
  return {
    phase: 'idle',
    band,
    levelUp: null,
    zone: 'silent',
    inBandSeconds: 0,
    sessionSeconds: 0,
    summary: null,
    issue: 'none',
    stopped: false,
  };
}

function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

export function useHoldDrill(options: HoldDrillOptions): HoldDrill {
  const { tone, tuner, startBand } = options;
  const { ok } = tone.constants;
  const { reads, noNote } = tuner;
  const offsets = useMemo(
    () => tone.constants.intervals.map((interval) => interval.centsFromEqual),
    [tone],
  );
  const [state, setState] = useState(() => idleState(startBand));
  const latest = useLatest({ state, options });
  const alive = useRef(true);
  const starting = useRef(false);
  const micOpen = useRef(false);
  const ownsDrone = useRef(false);
  const startedAt = useRef(0);
  const levelUpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = useHoldLive();
  const session = useSharedValue(startHoldSession());
  const running = useSharedValue(false);
  const lastFrameMs = useSharedValue(NO_FRAME);
  const intervalIndex = useSharedValue(0);
  const note = useSharedValue('');
  const zone = useSharedValue<PitchZone>('silent');
  const tightenings = useSharedValue(0);
  const finished = useSharedValue(false);

  const pureOffset = useCallback(
    (index: number) => {
      'worklet';
      return offsets[index] ?? 0;
    },
    [offsets],
  );

  const onFrame = useCallback(
    (frame: FrameInfo) => {
      'worklet';
      if (!running.value) return;
      const last = lastFrameMs.value;
      lastFrameMs.value = frame.timestamp;
      if (last === NO_FRAME) return;
      const heard = reads.canHear() && reads.targetNote() !== noNote;
      const cents = heard
        ? centsFromPure(reads.cents(), intervalIndex.value, pureOffset)
        : null;
      const before = session.value;
      const after = accumulateHold(before, {
        centsFromPure: cents,
        dtSeconds: (frame.timestamp - last) / MS_PER_SECOND,
      });
      session.value = after;
      paint(live, zone, after, cents, note.value);
      if (after.band !== before.band) tightenings.value += 1;
      if (isHoldSessionDone(after)) {
        running.value = false;
        finished.value = true;
      }
    },
    [
      running,
      lastFrameMs,
      reads,
      noNote,
      intervalIndex,
      pureOffset,
      session,
      live,
      zone,
      note,
      tightenings,
      finished,
    ],
  );
  useFrameCallback(onFrame);

  const clearLevelUp = useCallback(() => {
    if (levelUpTimer.current !== null) clearTimeout(levelUpTimer.current);
    levelUpTimer.current = null;
  }, []);

  const releaseDrone = useCallback(() => {
    if (!ownsDrone.current) return;
    ownsDrone.current = false;
    latest.current.options.drone.stop();
  }, [latest]);

  const closeMic = useCallback(() => {
    running.value = false;
    if (!micOpen.current) return;
    micOpen.current = false;
    void tuner.stop();
  }, [running, tuner]);

  const record = useCallback(
    (ended: HoldSession) => {
      const made = holdRecord(ended, {
        id: String(startedAt.current),
        startedAtMs: startedAt.current,
        target: latest.current.options.target,
      });
      if (made !== null) latest.current.options.onRecord(made);
      return made;
    },
    [latest],
  );

  const stop = useCallback(() => {
    if (latest.current.state.phase !== 'listening') return;
    closeMic();
    releaseDrone();
    clearLevelUp();
    const ended = session.value;
    const made = record(ended);
    setState((now) => ({
      ...now,
      phase: 'idle',
      levelUp: null,
      zone: 'silent',
      summary: made === null ? null : holdSummary(ended),
      stopped: true,
    }));
  }, [latest, closeMic, releaseDrone, clearLevelUp, session, record]);

  const tightened = useCallback(() => {
    const to = session.value.band;
    latest.current.options.haptics.confirm();
    clearLevelUp();
    levelUpTimer.current = setTimeout(() => {
      levelUpTimer.current = null;
      setState((now) => ({ ...now, levelUp: null }));
    }, intonationHold.levelUpCardMs);
    setState((now) => ({ ...now, band: to, levelUp: { from: now.band, to } }));
  }, [session, latest, clearLevelUp]);

  const setZone = useCallback((now: PitchZone) => {
    setState((s) => ({ ...s, zone: now }));
  }, []);
  const setInBandSeconds = useCallback((seconds: number) => {
    setState((s) => ({ ...s, inBandSeconds: seconds }));
  }, []);
  const setSessionSeconds = useCallback((seconds: number) => {
    setState((s) => ({ ...s, sessionSeconds: seconds }));
  }, []);

  useAnimatedReaction(
    () => tightenings.value,
    (now, before) => {
      if (before !== null && now > before) scheduleOnRN(tightened);
    },
  );
  useAnimatedReaction(
    () => finished.value,
    (now, before) => {
      if (now && before === false) scheduleOnRN(stop);
    },
  );
  useAnimatedReaction(
    () => zone.value,
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(setZone, now);
    },
  );
  useAnimatedReaction(
    () => Math.floor(session.value.inBandSeconds),
    (now, before) => {
      if (now !== before) scheduleOnRN(setInBandSeconds, now);
    },
  );
  useAnimatedReaction(
    () => Math.floor(session.value.sessionSeconds),
    (now, before) => {
      if (now !== before) scheduleOnRN(setSessionSeconds, now);
    },
  );

  const openMic = useCallback(
    async (targetMidi: number): Promise<MicOutcome> => {
      const started = await tuner.start().catch(() => Number.NaN);
      if (started === tuner.micDenied) return 'micDenied';
      micOpen.current = started === ok;
      if (!micOpen.current) return 'micFailed';
      const aimed = await tuner
        .setTargetNote(targetMidi)
        .catch(() => Number.NaN);
      return aimed === ok ? 'ok' : 'micFailed';
    },
    [tuner, ok],
  );

  const begin = useCallback(() => {
    const { drone, target, settings } = latest.current.options;
    const band = latest.current.options.startBand;
    if (!drone.on) {
      ownsDrone.current = true;
      drone.play();
    }
    const fresh = startHoldSession({
      band,
      holdSeconds: settings.holdSeconds,
      limit: settings.limit,
    });
    const heading = noteAbove(target.rootMidi, target.intervalIndex);
    session.value = fresh;
    intervalIndex.value = target.intervalIndex;
    note.value = heading;
    lastFrameMs.value = NO_FRAME;
    finished.value = false;
    paint(live, zone, fresh, null, heading);
    startedAt.current = Date.now();
    setState({ ...idleState(band), phase: 'listening' });
    running.value = true;
  }, [
    latest,
    session,
    intervalIndex,
    note,
    lastFrameMs,
    finished,
    live,
    zone,
    running,
  ]);

  const start = useCallback(() => {
    const { state: now, options: chosen } = latest.current;
    if (starting.current || now.phase !== 'idle') return;
    if (!chosen.drone.installed) return;
    starting.current = true;
    setState((s) => ({ ...s, issue: 'none', summary: null }));
    const { rootMidi, intervalIndex: index } = chosen.target;
    void openMic(rootMidi + index)
      .then((outcome) => {
        if (!alive.current) {
          closeMic();
          return;
        }
        if (outcome !== 'ok') {
          closeMic();
          setState((s) => ({ ...s, issue: outcome }));
          return;
        }
        begin();
      })
      .finally(() => {
        starting.current = false;
      });
  }, [latest, openMic, closeMic, begin]);

  const closeSummary = useCallback(() => {
    setState((now) => ({ ...now, summary: null }));
  }, []);

  const close = useCallback(() => {
    alive.current = false;
    if (latest.current.state.phase === 'listening') record(session.value);
    closeMic();
    releaseDrone();
    clearLevelUp();
  }, [latest, record, session, closeMic, releaseDrone, clearLevelUp]);

  useEffect(() => {
    alive.current = true;
    return close;
  }, [close]);

  return { state, live, start, stop, closeSummary };
}
