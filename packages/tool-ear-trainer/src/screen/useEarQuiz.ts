import type { ToolHaptics, ToolTone } from '@kitbag/core-plugin-api';
import type { Degree } from '@kitbag/core-theory';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Timer } from '../async.ts';
import type { TrainerDrone } from '../drone.ts';
import { introFor, introSteps, type IntroStep } from '../logic/intro.ts';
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
  type Intro,
  type Reference,
} from '../logic/settings.ts';
import { summarize, type SessionSummary } from '../logic/summary.ts';
import { isLive } from './phase.ts';
import {
  introEndMs,
  introLastNoteEndMs,
  introStepMs,
  type Cue,
} from './sounds.ts';
import { useLatest } from './useLatest.ts';
import { useSessionAudio } from './useSessionAudio.ts';

export interface QuizResult {
  readonly summary: SessionSummary;
  readonly settings: EarSettings;
  readonly weekBefore: number | null;
}

export interface IntroRun {
  readonly kind: Intro;
  readonly steps: readonly IntroStep[];
  readonly at: number;
}

export interface QuizState {
  readonly session: EarSession;
  readonly reference: Reference;
  readonly result: QuizResult | null;
  readonly introRun: IntroRun | null;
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
  readonly pressDegree: (degree: Degree) => void;
  readonly next: () => void;
  readonly hearAgain: () => void;
  readonly skipIntro: () => void;
  readonly replayIntro: () => void;
  readonly end: () => void;
  readonly closeResult: () => void;
  readonly again: () => void;
}

interface Run {
  state: QuizState;
  startedAt: number;
  autoNext: Timer | null;
  introTimers: Timer[];
  leadEndsAtMs: number;
}

const BEFORE_FIRST_STEP = -1;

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

function cueFor(reference: Reference, leadMs: number): Cue {
  return reference === 'cadence' ? CADENCE_CUE : { cadence: false, leadMs };
}

function idleState(settings: EarSettings, drone: TrainerDrone): QuizState {
  return {
    session: idleSession(settings),
    reference: referenceOf(settings, drone),
    result: null,
    introRun: null,
  };
}

function scheduleIntroSteps(
  steps: readonly IntroStep[],
  leadMs: number,
  show: (at: number | null) => void,
): Timer[] {
  return [
    ...steps.map((_step, at) =>
      setTimeout(
        () => {
          show(at);
        },
        introStepMs(leadMs, at),
      ),
    ),
    setTimeout(
      () => {
        show(steps.length);
      },
      introLastNoteEndMs(leadMs, steps.length),
    ),
    setTimeout(
      () => {
        show(null);
      },
      introEndMs(leadMs, steps.length),
    ),
  ];
}

function clearTimers(box: Run): void {
  if (box.autoNext !== null) clearTimeout(box.autoNext);
  box.autoNext = null;
  for (const timer of box.introTimers) clearTimeout(timer);
  box.introTimers = [];
}

export function useEarQuiz(options: EarQuizOptions): EarQuiz {
  const [state, setState] = useState(() =>
    idleState(options.settings, options.drone),
  );
  const latest = useLatest(options);
  const run = useRef<Run>({
    state,
    startedAt: 0,
    autoNext: null,
    introTimers: [],
    leadEndsAtMs: 0,
  });
  const audio = useSessionAudio(options.tone, options.drone);

  const commit = useCallback((next: QuizState) => {
    run.current.state = next;
    setState(next);
  }, []);

  const stopTimers = useCallback(() => {
    clearTimers(run.current);
  }, []);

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
      stopTimers();
      audio.stop();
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
        introRun: null,
        result: {
          summary: summarize(session.tally),
          settings: session.settings,
          weekBefore,
        },
      });
    },
    [stopTimers, audio, latest, recordOf, commit],
  );

  const ask = useCallback(
    (session: EarSession, reference: Reference, cue: Cue) => {
      commit({ session, reference, result: null, introRun: null });
      if (session.question !== null) {
        audio.sound(session.settings, [session.question], cue);
      }
    },
    [commit, audio],
  );

  const introduce = useCallback(
    (session: EarSession, reference: Reference, leadMs: number) => {
      stopTimers();
      const { key, intro, degrees } = session.settings;
      const kind = introFor(intro, reference);
      const steps = introSteps(key, kind, degrees);
      const cue: Cue = {
        ...cueFor(reference, leadMs),
        intro: steps.map((step) => step.playback),
      };
      const box = run.current;
      box.leadEndsAtMs = Date.now() + cue.leadMs;
      box.introTimers = scheduleIntroSteps(steps, cue.leadMs, (at) => {
        const introRun = at === null ? null : { kind, steps, at };
        commit({ ...run.current.state, introRun });
      });
      commit({
        session,
        reference,
        result: null,
        introRun: { kind, steps, at: BEFORE_FIRST_STEP },
      });
      if (session.question !== null) {
        audio.sound(session.settings, [session.question], cue);
      }
    },
    [stopTimers, commit, audio],
  );

  const next = useCallback(() => {
    stopTimers();
    const now = run.current.state;
    const following = advance(now.session, Math.random);
    if (following === now.session) return;
    if (following.phase === 'done') {
      finish(following);
      return;
    }
    ask(following, now.reference, cueFor(now.reference, 0));
  }, [stopTimers, finish, ask]);

  const start = useCallback(() => {
    const { phase } = run.current.state.session;
    if (phase !== 'idle' && phase !== 'done') return;
    const { settings, drone } = latest.current;
    const reference = referenceOf(settings, drone);
    const leadMs = audio.begin(reference, settings.key);
    run.current.startedAt = Date.now();
    introduce(
      startSession(idleSession(settings), Math.random),
      reference,
      leadMs,
    );
  }, [latest, audio, introduce]);

  const skipIntro = useCallback(() => {
    const now = run.current.state;
    if (now.introRun === null) return;
    stopTimers();
    const leadMs = Math.max(0, run.current.leadEndsAtMs - Date.now());
    ask(now.session, now.reference, cueFor(now.reference, leadMs));
  }, [stopTimers, ask]);

  const replayIntro = useCallback(() => {
    const now = run.current.state;
    if (now.session.phase !== 'asking' || now.introRun !== null) return;
    introduce(now.session, now.reference, 0);
  }, [introduce]);

  const answer = useCallback(
    (degree: Degree) => {
      const now = run.current.state.session;
      if (now.phase !== 'asking' || run.current.state.introRun !== null) return;
      const answered = answerQuestion(now, degree);
      commit({ ...run.current.state, session: answered });
      const { haptics } = latest.current;
      if (answered.phase === 'right') {
        haptics.confirm();
        run.current.autoNext = setTimeout(next, AUTO_ADVANCE_MS);
        return;
      }
      haptics.reject();
      audio.sound(answered.settings, replayOrder(answered), NO_CUE);
    },
    [latest, audio, commit, next],
  );

  const audition = useCallback(
    (degree: Degree) => {
      const now = run.current.state.session;
      const settings = isLive(now) ? now.settings : latest.current.settings;
      audio.sound(settings, [degree], NO_CUE);
    },
    [latest, audio],
  );

  const pressDegree = useCallback(
    (degree: Degree) => {
      if (run.current.state.session.phase === 'asking') answer(degree);
      else audition(degree);
    },
    [answer, audition],
  );

  const hearAgain = useCallback(() => {
    const now = run.current.state.session;
    if (!isLive(now) || run.current.state.introRun !== null) return;
    audio.sound(now.settings, replayOrder(now), NO_CUE);
  }, [audio]);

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

  const recordOnClose = useCallback(
    (record: Parameters<typeof latest.current.onRecord>[0]) => {
      latest.current.onRecord(record);
    },
    [latest],
  );

  useEffect(() => {
    const box = run.current;
    return () => {
      clearTimers(box);
      const record = isLive(box.state.session)
        ? recordOf(box.state.session)
        : null;
      if (record !== null) recordOnClose(record);
    };
  }, [recordOf, recordOnClose]);

  return {
    state,
    start,
    pressDegree,
    next,
    hearAgain,
    skipIntro,
    replayIntro,
    end,
    closeResult,
    again,
  };
}
