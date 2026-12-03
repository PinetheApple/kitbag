import { EditRow, EditValue, wholeClock } from '@kitbag/core-design';
import { useMemo } from 'react';

import type { HoldSummary } from '../logic.ts';
import { leanText } from './earText.ts';
import {
  CLEAN_HOLDS_LABEL,
  holdBestText,
  inBandDetail,
  longestHoldText,
} from './singText.ts';
import {
  BandReached,
  SummarySheetFrame,
  type SummarySheetActions,
} from './SummarySheetFrame.tsx';

export interface HoldSummarySheetProps extends SummarySheetActions {
  readonly summary: HoldSummary | null;
  readonly target: string;
  readonly bestRatio: number | null;
}

export function HoldSummarySheet({
  summary,
  target,
  bestRatio,
  ...actions
}: HoldSummarySheetProps) {
  const content = useMemo(
    () =>
      summary === null
        ? null
        : {
            numeral: wholeClock(summary.inBandSeconds),
            detail: inBandDetail(summary),
            best: bestRatio === null ? null : holdBestText(bestRatio),
          },
    [summary, bestRatio],
  );
  return (
    <SummarySheetFrame content={content} {...actions}>
      {summary === null ? null : (
        <>
          <EditRow label="Target">
            <EditValue>{target}</EditValue>
          </EditRow>
          <EditRow label="Best band">
            <BandReached band={summary.bandReached} />
          </EditRow>
          <EditRow label={CLEAN_HOLDS_LABEL}>
            <EditValue>{String(summary.cleanHolds)}</EditValue>
          </EditRow>
          <EditRow label="Longest hold">
            <EditValue>{longestHoldText(summary.longestHoldSeconds)}</EditValue>
          </EditRow>
          <EditRow label="Average">
            <EditValue>{leanText(summary.lean)}</EditValue>
          </EditRow>
        </>
      )}
    </SummarySheetFrame>
  );
}
