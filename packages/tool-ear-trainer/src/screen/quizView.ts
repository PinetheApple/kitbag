import { DEGREES, type Degree } from '@kitbag/core-plugin-api';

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
  questionCaption,
  replayHint,
  rightCaption,
  wrongCaption,
} from './earText.ts';
import type { QuizState } from './useEarQuiz.ts';

export type CellMark = 'right' | 'wrong' | null;

export interface PadCellView {
  readonly cell: PadCell;
  readonly mark: CellMark;
  readonly disabled: boolean;
}

export type Readout =
  | {
      readonly kind: 'prompt';
      readonly headline: string;
      readonly intro: string;
    }
  | { readonly kind: 'question'; readonly caption: string }
  | {
      readonly kind: 'result';
      readonly value: string;
      readonly caption: string;
      readonly right: boolean;
      readonly hint: string | null;
    }
  | { readonly kind: 'blank' };

const BLANK: Readout = { kind: 'blank' };

function answered(session: EarSession): boolean {
  return session.phase === 'right' || session.phase === 'wrong';
}

function markOf(session: EarSession, degree: Degree): CellMark {
  if (!answered(session)) return null;
  if (session.question === degree) return 'right';
  return session.answer === degree ? 'wrong' : null;
}

export function padViews(
  session: EarSession,
  settings: EarSettings,
): readonly PadCellView[] {
  return padCells(settings, DEGREES).map((cell) => ({
    cell,
    mark: markOf(session, cell.degree),
    disabled: session.phase === 'asking' && !cell.inPlay,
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
  if (session.phase === 'asking') {
    return {
      kind: 'question',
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
