import type { ToolHaptics, ToolTone, ToolTuner } from '@kitbag/core-plugin-api';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { HoldSettings } from '../context.ts';
import type { TrainerDrone } from '../drone.ts';
import {
  holdRecord,
  holdSummary,
  nextSessionStart,
  startHoldSession,
  type BandCents,
  type HoldSession,
  type HoldSessionRecord,
  type HoldSummary,
  type IntonationTarget,
} from '../logic.ts';
import type { HoldLive } from './holdLive.ts';
import { useHeardNothing } from './useHeardNothing.ts';
import { useHoldFrame } from './useHoldFrame.ts';
import { useHoldMirror } from './useHoldMirror.ts';
import { useLatest } from './useLatest.ts';
import { useLevelUpCard, type LevelUp } from './useLevelUpCard.ts';
import { useMicSession, type MicIssue } from './useMicSession.ts';

export type { LevelUp } from './useLevelUpCard.ts';
export type HoldPhase = 'idle' | 'listening';
export type HoldIssue = 'none' | MicIssue;

export interface HoldState {
  readonly phase: HoldPhase;
  readonly band: BandCents;
  readonly levelUp: LevelUp | null;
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
  readonly heardNothing: boolean;
  readonly start: () => void;
  readonly stop: () => void;
  readonly closeSummary: () => void;
}

function idleState(band: BandCents): HoldState {
  return {
    phase: 'idle',
    band,
    levelUp: null,
    inBandSeconds: 0,
    sessionSeconds: 0,
    summary: null,
    issue: 'none',
    stopped: false,
  };
}

function listeningState(band: BandCents): HoldState {
  return { ...idleState(band), phase: 'listening' };
}

function targetMidi(target: IntonationTarget): number {
  return target.rootMidi + target.intervalIndex;
}

function sameTarget(a: IntonationTarget, b: IntonationTarget): boolean {
  return a.rootMidi === b.rootMidi && a.intervalIndex === b.intervalIndex;
}

function freshSession({ startBand, settings }: HoldDrillOptions): HoldSession {
  return startHoldSession({
    band: startBand,
    holdSeconds: settings.holdSeconds,
    limit: settings.limit,
  });
}

export function useHoldDrill(options: HoldDrillOptions): HoldDrill {
  const [state, setState] = useState(() => idleState(options.startBand));
  const latest = useLatest({ state, options });
  const frame = useHoldFrame(options.tone, options.tuner);
  const mic = useMicSession(options.tuner, options.tone.constants.ok);
  const card = useLevelUpCard(options.haptics, setState);
  const heardNothing = useHeardNothing(frame.noSound);
  const starting = useRef(false);
  const ownsDrone = useRef(false);
  const startedAt = useRef(0);
  const heldTarget = useRef<IntonationTarget | null>(null);

  const halt = useCallback(() => {
    frame.running.value = false;
    mic.close();
  }, [frame, mic]);

  const releaseDrone = useCallback(() => {
    if (!ownsDrone.current) return;
    ownsDrone.current = false;
    latest.current.options.drone.stop();
  }, [latest]);

  const record = useCallback(
    (ended: HoldSession) => {
      const target = heldTarget.current;
      if (target === null) return null;
      const made = holdRecord(ended, {
        id: String(startedAt.current),
        startedAtMs: startedAt.current,
        target,
      });
      if (made !== null) latest.current.options.onRecord(made);
      return made;
    },
    [latest],
  );

  const stop = useCallback(() => {
    if (latest.current.state.phase !== 'listening') return;
    halt();
    releaseDrone();
    card.clear();
    const ended = frame.session.value;
    const made = record(ended);
    heldTarget.current = null;
    setState((now) => ({
      ...now,
      phase: 'idle',
      levelUp: null,
      summary: made === null ? null : holdSummary(ended),
      stopped: true,
    }));
  }, [latest, halt, releaseDrone, card, frame, record]);

  const showLevelUp = useCallback(() => {
    card.show(frame.session.value.band);
  }, [card, frame]);

  useHoldMirror(frame, setState, { onTighten: showLevelUp, onFinish: stop });

  const hold = useCallback(
    (target: IntonationTarget) => {
      heldTarget.current = target;
      startedAt.current = nextSessionStart(startedAt.current, Date.now());
      frame.arm(freshSession(latest.current.options), target);
      card.clear();
      setState(listeningState(latest.current.options.startBand));
    },
    [frame, latest, card],
  );

  const retarget = useCallback(
    (target: IntonationTarget) => {
      if (frame.finished.value) return;
      frame.running.value = false;
      record(frame.session.value);
      hold(target);
      void mic.aim(targetMidi(target)).then((aimed) => {
        if (!mic.isAlive() || heldTarget.current !== target) return;
        if (aimed) {
          frame.running.value = true;
          return;
        }
        stop();
        setState((now) => ({ ...now, issue: 'micFailed' }));
      });
    },
    [frame, record, hold, mic, stop],
  );

  const startListening = useCallback(
    (aimedAt: IntonationTarget) => {
      const { drone, target } = latest.current.options;
      if (!drone.on) {
        ownsDrone.current = true;
        drone.play();
      }
      hold(aimedAt);
      frame.running.value = true;
      if (!sameTarget(aimedAt, target)) retarget(target);
    },
    [latest, hold, frame, retarget],
  );

  const start = useCallback(() => {
    const { state: now, options: chosen } = latest.current;
    if (starting.current || now.phase !== 'idle') return;
    if (!chosen.drone.installed) return;
    starting.current = true;
    setState((s) => ({ ...s, issue: 'none', summary: null }));
    const aimedAt = chosen.target;
    void mic
      .open(targetMidi(aimedAt))
      .then((outcome) => {
        if (!mic.isAlive()) {
          halt();
          return;
        }
        if (outcome !== 'ok') {
          halt();
          setState((s) => ({ ...s, issue: outcome }));
          return;
        }
        startListening(aimedAt);
      })
      .finally(() => {
        starting.current = false;
      });
  }, [latest, mic, halt, startListening]);

  useEffect(() => {
    const held = heldTarget.current;
    if (held !== null && !sameTarget(held, options.target))
      retarget(options.target);
  }, [options.target, retarget]);

  const closeSummary = useCallback(() => {
    setState((now) => ({ ...now, summary: null }));
  }, []);

  const close = useLatest(() => {
    if (latest.current.state.phase === 'listening') record(frame.session.value);
    halt();
    releaseDrone();
  });
  useEffect(
    () => () => {
      close.current();
    },
    [close],
  );

  return {
    state,
    live: frame.live,
    heardNothing,
    start,
    stop,
    closeSummary,
  };
}
