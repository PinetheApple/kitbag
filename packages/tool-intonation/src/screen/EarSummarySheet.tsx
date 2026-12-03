import { EditRow, EditValue } from '@kitbag/core-design';
import { useMemo } from 'react';

import type { EarSummary } from '../logic.ts';
import {
  accuracyDetail,
  averageMiss,
  bestText,
  leanText,
  percentOf,
  streakText,
} from './earText.ts';
import {
  BandReached,
  SummarySheetFrame,
  type SummarySheetActions,
} from './SummarySheetFrame.tsx';

export interface EarSummarySheetProps extends SummarySheetActions {
  readonly summary: EarSummary | null;
  readonly bestRatio: number | null;
}

export function EarSummarySheet({
  summary,
  bestRatio,
  ...actions
}: EarSummarySheetProps) {
  const content = useMemo(
    () =>
      summary === null
        ? null
        : {
            numeral: percentOf(summary.accuracy ?? 0),
            detail: accuracyDetail(summary),
            best: bestRatio === null ? null : bestText(bestRatio),
          },
    [summary, bestRatio],
  );
  return (
    <SummarySheetFrame content={content} {...actions}>
      {summary === null ? null : (
        <>
          <EditRow label="Score">
            <EditValue>{String(summary.score)}</EditValue>
          </EditRow>
          <EditRow label="Average miss">
            <EditValue>{averageMiss(summary.averageMissCents)}</EditValue>
          </EditRow>
          <EditRow label="Best streak">
            <EditValue>{streakText(summary.bestStreak)}</EditValue>
          </EditRow>
          <EditRow label="Band reached">
            <BandReached band={summary.bandReached} />
          </EditRow>
          <EditRow label="Average">
            <EditValue>{leanText(summary.lean)}</EditValue>
          </EditRow>
        </>
      )}
    </SummarySheetFrame>
  );
}
