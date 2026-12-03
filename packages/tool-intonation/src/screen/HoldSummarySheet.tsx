import {
  Button,
  ButtonRow,
  createThemedStyles,
  EditGroup,
  EditRow,
  EditValue,
  Sheet,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { Text, View } from 'react-native';

import type { HoldSummary } from '../logic.ts';
import { leanText, SAVED_NOTE } from './earText.ts';
import { BandReached } from './EarSummarySheet.tsx';
import {
  CLEAN_HOLDS_LABEL,
  clockText,
  holdBestText,
  inBandDetail,
  longestHoldText,
} from './singText.ts';

const useStyles = createThemedStyles((theme) => ({
  body: { gap: space.sectionGap },
  numeral: { alignItems: 'center' },
  number: { ...textStyle(textRoles.sheetNumeral), color: theme.color.text },
  hint: { ...textStyle(textRoles.sheetHint), color: theme.color.text2 },
}));

export interface HoldSummarySheetProps {
  readonly summary: HoldSummary | null;
  readonly target: string;
  readonly bestRatio: number | null;
  readonly bottomInset: number;
  readonly onAgain: () => void;
  readonly onOpenHistory: (() => void) | undefined;
  readonly onDismiss: () => void;
}

export function HoldSummarySheet({
  summary,
  target,
  bestRatio,
  bottomInset,
  onAgain,
  onOpenHistory,
  onDismiss,
}: HoldSummarySheetProps) {
  const styles = useStyles();
  const best = bestRatio === null ? '' : ` ${holdBestText(bestRatio)}`;
  return (
    <Sheet
      visible={summary !== null}
      title="Session done"
      dismissLabel="Close session summary"
      bottomInset={bottomInset}
      onDismiss={onDismiss}
    >
      {summary === null ? null : (
        <View style={styles.body}>
          <View accessible style={styles.numeral}>
            <Text style={styles.number}>
              {clockText(summary.inBandSeconds)}
            </Text>
            <Text style={styles.hint}>{inBandDetail(summary)}</Text>
          </View>
          <EditGroup>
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
              <EditValue>
                {longestHoldText(summary.longestHoldSeconds)}
              </EditValue>
            </EditRow>
            <EditRow label="Average">
              <EditValue>{leanText(summary.lean)}</EditValue>
            </EditRow>
          </EditGroup>
          <Text style={styles.hint}>{`${SAVED_NOTE}${best}`}</Text>
          <ButtonRow>
            {onOpenHistory === undefined ? null : (
              <Button
                fill
                label="History"
                icon="practice"
                variant="ghost"
                onPress={onOpenHistory}
              />
            )}
            <Button fill label="Again" icon="play" onPress={onAgain} />
          </ButtonRow>
        </View>
      )}
    </Sheet>
  );
}
