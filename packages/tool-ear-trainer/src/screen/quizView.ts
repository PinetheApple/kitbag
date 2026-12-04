import { DEGREES, type Degree } from '@kitbag/core-theory';

import {
  answerName,
  degreeLabel,
  padCells,
  type PadCell,
} from '../logic/labels.ts';
import type { EarSession } from '../logic/session.ts';
import type { EarSettings, Reference } from '../logic/settings.ts';
import {
  IDLE_HEADLINE,
  idleIntro,
  INTRO_HEADLINE,
  introCaption,
  QUESTION_HEADLINE,
  questionCaption,
  replayHint,
  rightCaption,
  wrongCaption,
} from './earText.ts';
import { answered, isLive } from './phase.ts';
import type { IntroRun, QuizState } from './useEarQuiz.ts';

export type HearAgainState = 'ready' | 'waiting' | 'introducing';

export type CellMark = 'right' | 'wrong' | null;

export interface PadCellView {
  readonly cell: PadCell;
  readonly mark: CellMark;
  readonly disabled: boolean;
  readonly sounding: boolean;
}

export type Readout =
  | {
      readonly kind: 'prompt';
      readonly headline: string;
      readonly intro: string;
    }
  | {
      readonly kind: 'listen';
      readonly headline: string;
      readonly caption: string;
    }
  | {
      readonly kind: 'result';
      readonly value: string;
      readonly caption: string;
      readonly right: boolean;
      readonly hint: string | null;
    }
  | { readonly kind: 'blank' };

const BLANK: Readout = { kind: 'blank' };

function markOf(session: EarSession, degree: Degree): CellMark {
  if (!answered(session)) return null;
  if (session.question === degree) return 'right';
  return session.answer === degree ? 'wrong' : null;
}

function soundingDegrees(introRun: IntroRun | null): readonly Degree[] {
  return introRun?.steps[introRun.at]?.sounding ?? [];
}

export function hearAgainState(
  session: EarSession,
  introRun: IntroRun | null,
): HearAgainState {
  if (introRun !== null) return 'introducing';
  return isLive(session) ? 'ready' : 'waiting';
}

export function padViews(
  session: EarSession,
  settings: EarSettings,
  introRun: IntroRun | null,
): readonly PadCellView[] {
  const sounding = soundingDegrees(introRun);
  return padCells(settings, DEGREES).map((cell) => ({
    cell,
    mark: markOf(session, cell.degree),
    disabled: introRun !== null || (session.phase === 'asking' && !cell.inPlay),
    sounding: sounding.includes(cell.degree),
  }));
}

function resultReadout(
  session: EarSession,
  question: Degree,
  reference: Reference,
): Readout {
  const { key, kind, labels } = session.settings;
  const label = (degree: Degree) => degreeLabel(key, degree, labels);
  const name = answerName(key, kind, question);
  if (session.phase === 'wrong' && session.answer !== null) {
    return {
      kind: 'result',
      value: label(question),
      caption: wrongCaption(label(question), name, label(session.answer)),
      right: false,
      hint: replayHint(label(session.answer), label(question), reference),
    };
  }
  return {
    kind: 'result',
    value: label(question),
    caption: rightCaption(name),
    right: true,
    hint: null,
  };
}

export function readoutOf(
  state: QuizState,
  settings: EarSettings,
  idleReference: Reference,
): Readout {
  const { session, reference } = state;
  if (state.result !== null || session.phase === 'done') return BLANK;
  if (state.introRun !== null) {
    const { kind, steps } = state.introRun;
    return {
      kind: 'listen',
      headline: INTRO_HEADLINE,
      caption: introCaption(kind, session.settings.degrees, steps),
    };
  }
  if (session.phase === 'asking') {
    return {
      kind: 'listen',
      headline: QUESTION_HEADLINE,
      caption: questionCaption(session.questionNumber),
    };
  }
  if (answered(session) && session.question !== null) {
    return resultReadout(session, session.question, reference);
  }
  return {
    kind: 'prompt',
    headline: IDLE_HEADLINE,
    intro: idleIntro(idleReference, settings.kind, settings.key),
  };
}
