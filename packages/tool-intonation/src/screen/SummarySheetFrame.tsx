import {
  Button,
  ButtonRow,
  createThemedStyles,
  EditGroup,
  EditValue,
  Icon,
  Sheet,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import type { BandCents } from '../logic.ts';
import { bandLabel, SAVED_NOTE } from './earText.ts';

const useStyles = createThemedStyles((theme) => ({
  body: { gap: space.sectionGap },
  numeral: { alignItems: 'center' },
  number: { ...textStyle(textRoles.sheetNumeral), color: theme.color.text },
  hint: { ...textStyle(textRoles.sheetHint), color: theme.color.text2 },
  band: { flexDirection: 'row', alignItems: 'center', gap: space.chipGap },
}));

export function BandReached({ band }: { readonly band: BandCents }) {
  const styles = useStyles();
  return (
    <View style={styles.band}>
      <Icon name="success" size="checkMark" color="green" />
      <EditValue>{bandLabel(band)}</EditValue>
    </View>
  );
}

export interface SummarySheetActions {
  readonly bottomInset: number;
  readonly onAgain: () => void;
  readonly onOpenHistory: (() => void) | undefined;
  readonly onDismiss: () => void;
}

export interface SummaryContent {
  readonly numeral: string;
  readonly detail: string;
  readonly best: string | null;
}

export interface SummarySheetFrameProps extends SummarySheetActions {
  readonly content: SummaryContent | null;
  readonly children: ReactNode;
}

export function SummarySheetFrame({
  content,
  bottomInset,
  onAgain,
  onOpenHistory,
  onDismiss,
  children,
}: SummarySheetFrameProps) {
  const styles = useStyles();
  const bestText = content?.best ?? null;
  const best = bestText === null ? '' : ` ${bestText}`;
  return (
    <Sheet
      visible={content !== null}
      title="Session done"
      dismissLabel="Close session summary"
      bottomInset={bottomInset}
      onDismiss={onDismiss}
    >
      {content === null ? null : (
        <View style={styles.body}>
          <View accessible style={styles.numeral}>
            <Text style={styles.number}>{content.numeral}</Text>
            <Text style={styles.hint}>{content.detail}</Text>
          </View>
          <EditGroup>{children}</EditGroup>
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
