import type { Degree, ToolHaptics, ToolTone } from '@kitbag/core-plugin-api';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { TrainerDrone } from '../drone.ts';
import {
  toRecord,
  type EarHistory,
  type EarSessionRecord,
} from '../logic/history.ts';
import { weekBeforePercent } from '../logic/progress.ts';
import {
  advance,
  answerQuestion,
  endSession,
  idleSession,
  replayOrder,
  startSession,
  type EarSession,
} from '../logic/session.ts';
import {
  AUTO_ADVANCE_MS,
  effectiveReference,
  type EarSettings,
  type Reference,
} from '../logic/settings.ts';
import { summarize, type SessionSummary } from '../logic/summary.ts';
import { rootNear, tonicPitchClass } from './pitch.ts';
import { DRONE_LEAD_MS, questionSounds, type Cue } from './sounds.ts';
import { useToneSequence } from './useToneSequence.ts';

type Timer = ReturnType<typeof setTimeout>;

export interface QuizResult {
  readonly summary: SessionSummary;
  readonly settings: EarSettings;
  readonly weekBefore: number | null;
}

export interface QuizState {
  readonly session: EarSession;
  readonly reference: Reference;
  readonly result: QuizResult | null;
}

export interface EarQuizOptions {
  readonly tone: ToolTone;
  readonly haptics: ToolHaptics;
  readonly drone: TrainerDrone;
  readonly settings: EarSettings;
  readonly history: EarHistory;
  readonly onRecord: (record: EarSessionRecord) => void;
}

export interface EarQuiz {
  readonly state: QuizState;
  readonly start: () => void;
  readonly answer: (degree: Degree) => void;
  readonly next: () => void;
  readonly hearAgain: () => void;
  readonly end: () => void;
  readonly closeResult: () => void;
  readonly again: () => void;
}

interface Run {
  state: QuizState;
  startedAt: number;
  startedDrone: boolean;
  autoNext: Timer | null;
}

const NO_CUE: Cue = { cadence: false, leadMs: 0 };
const CADENCE_CUE: Cue = { cadence: true, leadMs: 0 };

export function referenceOf(
  settings: EarSettings,
  drone: TrainerDrone,
): Reference {
  return effectiveReference(
    settings.reference,
    drone.installed ? 'on' : 'missing',
  );
}

export function isLive(session: EarSession): boolean {
  return (
    session.phase === 'asking' ||
    session.phase === 'right' ||
    session.phase === 'wrong'
  );
}

function cueFor(reference: Reference, leadMs: number): Cue {
  return reference === 'cadence' ? CADENCE_CUE : { cadence: false, leadMs };
}

function idleState(settings: EarSettings, drone: TrainerDrone): QuizState {
  return {
    session: idleSession(settings),
    reference: referenceOf(settings, drone),
    result: null,
  };
}

function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

export function useEarQuiz(options: EarQuizOptions): EarQuiz {
  const { tone } = options;
  const [state, setState] = useState(() =>
    idleState(options.settings, options.drone),
  );
  const latest = useLatest(options);
  const run = useRef<Run>({
    state,
    startedAt: 0,
    startedDrone: false,
    autoNext: null,
  });
  const sequence = useToneSequence(tone);

  const commit = useCallback((next: QuizState) => {
    run.current.state = next;
    setState(next);
  }, []);

  const sound = useCallback(
    (settings: EarSettings, degrees: readonly Degree[], cue: Cue) => {
      const { key, kind } = settings;
      sequence.play(
        rootNear(key, latest.current.drone.rootMidi),
        questionSounds(key, kind, degrees, tone.constants.voicings, cue),
      );
    },
    [sequence, latest, tone],
  );

  const stopAutoNext = useCallback(() => {
    const box = run.current;
    if (box.autoNext !== null) clearTimeout(box.autoNext);
    box.autoNext = null;
  }, []);

  const releaseDrone = useCallback(() => {
    if (!run.current.startedDrone) return;
    run.current.startedDrone = false;
    latest.current.drone.stop();
  }, [latest]);

  const recordOf = useCallback(
    (session: EarSession) =>
      toRecord(session, {
        id: String(run.current.startedAt),
        startedAt: run.current.startedAt,
        endedAt: Date.now(),
      }),
    [],
  );

  const finish = useCallback(
    (session: EarSession) => {
      stopAutoNext();
      sequence.silence();
      releaseDrone();
      const { history, onRecord, settings, drone } = latest.current;
      const record = recordOf(session);
      if (record === null) {
        commit(idleState(settings, drone));
        return;
      }
      const weekBefore = weekBeforePercent(history, record);
      onRecord(record);
      commit({
        session: endSession(session),
        reference: run.current.state.reference,
        result: {
          summary: summarize(session.tally),
          settings: session.settings,
          weekBefore,
        },
      });
    },
    [stopAutoNext, sequence, releaseDrone, latest, recordOf, commit],
  );

  const ask = useCallback(
    (session: EarSession, reference: Reference, cue: Cue) => {
      commit({ session, reference, result: null });
      if (session.question !== null) {
        sound(session.settings, [session.question], cue);
      }
    },
    [commit, sound],
  );

  const next = useCallback(() => {
    stopAutoNext();
    const now = run.current.state;
    const following = advance(now.session, Math.random);
    if (following === now.session) return;
    if (following.phase === 'done') {
      finish(following);
      return;
    }
    ask(following, now.reference, cueFor(now.reference, 0));
  }, [stopAutoNext, finish, ask]);

  const start = useCallback(() => {
    const { phase } = run.current.state.session;
    if (phase !== 'idle' && phase !== 'done') return;
    const { settings, drone } = latest.current;
    const reference = referenceOf(settings, drone);
    let leadMs = 0;
    if (reference === 'drone') {
      drone.setRoot(tonicPitchClass(settings.key));
      if (!drone.on) {
        drone.play();
        run.current.startedDrone = true;
        leadMs = DRONE_LEAD_MS;
      }
    }
    run.current.startedAt = Date.now();
    ask(
      startSession(idleSession(settings), Math.random),
      reference,
      cueFor(reference, leadMs),
    );
  }, [latest, ask]);

  const answer = useCallback(
    (degree: Degree) => {
      const now = run.current.state.session;
      if (now.phase !== 'asking') {
        const settings = isLive(now) ? now.settings : latest.current.settings;
        sound(settings, [degree], NO_CUE);
        return;
      }
      const answered = answerQuestion(now, degree);
      commit({ ...run.current.state, session: answered });
      const { haptics } = latest.current;
      if (answered.phase === 'right') {
        haptics.confirm();
        run.current.autoNext = setTimeout(next, AUTO_ADVANCE_MS);
        return;
      }
      haptics.reject();
      sound(answered.settings, replayOrder(answered), NO_CUE);
    },
    [latest, sound, commit, next],
  );

  const hearAgain = useCallback(() => {
    const now = run.current.state.session;
    if (!isLive(now)) return;
    sound(now.settings, replayOrder(now), NO_CUE);
  }, [sound]);

  const end = useCallback(() => {
    finish(run.current.state.session);
  }, [finish]);

  const closeResult = useCallback(() => {
    const { settings, drone } = latest.current;
    commit(idleState(settings, drone));
  }, [latest, commit]);

  const again = useCallback(() => {
    closeResult();
    start();
  }, [closeResult, start]);

  useEffect(() => {
    const box = run.current;
    return () => {
      if (box.autoNext !== null) clearTimeout(box.autoNext);
      const record = isLive(box.state.session)
        ? recordOf(box.state.session)
        : null;
      if (record !== null) latest.current.onRecord(record);
      tone.stop(tone.constants.voices.note).catch(() => undefined);
      if (box.startedDrone) latest.current.drone.stop();
    };
  }, [recordOf, latest, tone]);

  return { state, start, answer, next, hearAgain, end, closeResult, again };
}
