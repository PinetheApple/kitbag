import {
  spellDegree,
  type Degree,
  type Key,
  type Mode,
} from '@kitbag/core-plugin-api';

import { chordName } from './chords.ts';
import type { EarSettings, LabelStyle, QuestionKind } from './settings.ts';

const SOLFEGE: Readonly<Record<Mode, Readonly<Record<Degree, string>>>> = {
  major: { 1: 'Do', 2: 'Re', 3: 'Mi', 4: 'Fa', 5: 'Sol', 6: 'La', 7: 'Ti' },
  minor: { 1: 'Do', 2: 'Re', 3: 'Me', 4: 'Fa', 5: 'Sol', 6: 'Le', 7: 'Te' },
};
const MIN_RANGE_RUN = 3;

export interface PadCell {
  readonly degree: Degree;
  readonly label: string;
  readonly name: string;
  readonly inPlay: boolean;
}

export function degreeLabel(
  key: Key,
  degree: Degree,
  style: LabelStyle,
): string {
  if (style === 'numbers') return String(degree);
  return SOLFEGE[key.mode][degree];
}

export function answerName(
  key: Key,
  kind: QuestionKind,
  degree: Degree,
): string {
  return kind === 'chords' ? chordName(key, degree) : spellDegree(key, degree);
}

export function padCells(
  settings: EarSettings,
  all: readonly Degree[],
): readonly PadCell[] {
  return all.map((degree) => ({
    degree,
    label: degreeLabel(settings.key, degree, settings.labels),
    name: answerName(settings.key, settings.kind, degree),
    inPlay: settings.degrees.includes(degree),
  }));
}

function runs(degrees: readonly Degree[]): readonly (readonly Degree[])[] {
  const sorted = [...new Set(degrees)].sort((a, b) => a - b);
  return sorted.reduce<Degree[][]>((acc, degree) => {
    const run = acc.at(-1);
    if (run?.at(-1) === degree - 1) run.push(degree);
    else acc.push([degree]);
    return acc;
  }, []);
}

function runText(run: readonly Degree[]): string {
  if (run.length < MIN_RANGE_RUN) return run.join(', ');
  return `${String(run[0])}–${String(run.at(-1))}`;
}

export function degreesText(degrees: readonly Degree[]): string {
  return runs(degrees).map(runText).join(', ');
}
