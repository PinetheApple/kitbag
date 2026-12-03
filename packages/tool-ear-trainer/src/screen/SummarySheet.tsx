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
import type { Degree } from '@kitbag/core-plugin-api';
import { Text, View } from 'react-native';

import { degreeLabel, degreesText } from '../logic/labels.ts';
import {
  exerciseTitle,
  missedText,
  rightValue,
  savedNote,
  summaryDetail,
  SUMMARY_TITLE,
} from './earText.ts';
import type { QuizResult } from './useEarQuiz.ts';

const useStyles = createThemedStyles((theme) => ({
  body: { gap: space.sectionGap },
  numeral: { alignItems: 'center', gap: space.chipGap },
  number: { ...textStyle(textRoles.sheetNumeral), color: theme.color.text },
  detail: { ...textStyle(textRoles.fieldLabel), color: theme.color.text2 },
  hint: { ...textStyle(textRoles.sheetHint), color: theme.color.text2 },
}));

function ResultBody({
  result,
  onAgain,
  onOpenHistory,
}: {
  readonly result: QuizResult;
  readonly onAgain: () => void;
  readonly onOpenHistory: (() => void) | undefined;
}) {
  const styles = useStyles();
  const { summary, settings, weekBefore } = result;
  const label = (degree: Degree) =>
    degreeLabel(settings.key, degree, settings.labels);
  return (
    <View style={styles.body}>
      <View accessible style={styles.numeral}>
        <Text style={styles.number}>
          {rightValue(summary.right, summary.asked)}
        </Text>
        <Text style={styles.detail}>
          {summaryDetail(summary.percent, summary.bestStreak)}
        </Text>
      </View>
      <EditGroup>
        <EditRow label="Key">
          <EditValue>{exerciseTitle(settings)}</EditValue>
        </EditRow>
        {summary.topConfusion === null ? null : (
          <EditRow label="Missed">
            <EditValue>{missedText(summary.topConfusion, label)}</EditValue>
          </EditRow>
        )}
        <EditRow label="Degrees">
          <EditValue>{degreesText(settings.degrees)}</EditValue>
        </EditRow>
      </EditGroup>
      <Text style={styles.hint}>{savedNote(summary.percent, weekBefore)}</Text>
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
        <Button
          fill
          label="Again"
          icon="play"
          variant="primary"
          onPress={onAgain}
        />
      </ButtonRow>
    </View>
  );
}

export interface SummarySheetProps {
  readonly result: QuizResult | null;
  readonly bottomInset: number;
  readonly onAgain: () => void;
  readonly onOpenHistory: (() => void) | undefined;
  readonly onDismiss: () => void;
}

export function SummarySheet({
  result,
  bottomInset,
  onAgain,
  onOpenHistory,
  onDismiss,
}: SummarySheetProps) {
  return (
    <Sheet
      visible={result !== null}
      title={SUMMARY_TITLE}
      dismissLabel="Close session summary"
      bottomInset={bottomInset}
      onDismiss={onDismiss}
    >
      {result === null ? null : (
        <ResultBody
          result={result}
          onAgain={onAgain}
          onOpenHistory={onOpenHistory}
        />
      )}
    </Sheet>
  );
}
