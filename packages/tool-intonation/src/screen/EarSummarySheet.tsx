import {
  Button,
  ButtonRow,
  createThemedStyles,
  EditGroup,
  EditRow,
  EditValue,
  Icon,
  Sheet,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { Text, View } from 'react-native';

import type { BandCents, EarSummary } from '../logic.ts';
import {
  accuracyDetail,
  averageMiss,
  bandLabel,
  bestText,
  leanText,
  percentOf,
  SAVED_NOTE,
  streakText,
} from './earText.ts';

const useStyles = createThemedStyles((theme) => ({
  body: { gap: space.sectionGap },
  numeral: { alignItems: 'center' },
  number: { ...textStyle(textRoles.sheetNumeral), color: theme.color.text },
  detail: { ...textStyle(textRoles.sheetHint), color: theme.color.text2 },
  hint: { ...textStyle(textRoles.sheetHint), color: theme.color.text2 },
  band: { flexDirection: 'row', alignItems: 'center', gap: space.chipGap },
}));

function BandReached({ band }: { readonly band: BandCents }) {
  const styles = useStyles();
  return (
    <View style={styles.band}>
      <Icon name="success" size="checkMark" color="green" />
      <EditValue>{bandLabel(band)}</EditValue>
    </View>
  );
}

export interface EarSummarySheetProps {
  readonly summary: EarSummary | null;
  readonly bestRatio: number | null;
  readonly bottomInset: number;
  readonly onAgain: () => void;
  readonly onOpenHistory: (() => void) | undefined;
  readonly onDismiss: () => void;
}

export function EarSummarySheet({
  summary,
  bestRatio,
  bottomInset,
  onAgain,
  onOpenHistory,
  onDismiss,
}: EarSummarySheetProps) {
  const styles = useStyles();
  const best = bestRatio === null ? '' : ` ${bestText(bestRatio)}`;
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
              {percentOf(summary.accuracy ?? 0)}
            </Text>
            <Text style={styles.detail}>{accuracyDetail(summary)}</Text>
          </View>
          <EditGroup>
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
