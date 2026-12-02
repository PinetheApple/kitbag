import type { AnalysisFailure, FailureKind } from './logic.ts';

export interface FailureText {
  readonly status: string;
  readonly text: string;
}

export const UNAVAILABLE_TEXT: FailureText = {
  status: 'SD card not found',
  text: 'This song is on the SD card, so it can’t play until the card is back.',
};

const NOT_REANALYZABLE: ReadonlySet<FailureKind> = new Set([
  'unsupported',
  'missingFile',
  'unavailable',
]);

export function canReanalyze(failure: AnalysisFailure | null): boolean {
  return failure === null || !NOT_REANALYZABLE.has(failure.kind);
}
