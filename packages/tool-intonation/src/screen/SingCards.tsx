import {
  DONE_LABEL,
  Button,
  ButtonRow,
  Card,
  createThemedStyles,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import type { BandCents, HoldSeconds } from '../logic.ts';
import { MODE_NAMES } from './earText.ts';
import {
  levelUpBody,
  levelUpTitle,
  MIC_CARD,
  NO_SOUND_CARD,
  SPEAKER_CARD,
} from './singText.ts';

const useStyles = createThemedStyles((theme) => ({
  body: { gap: space.chipGap, alignItems: 'flex-start' },
  title: { ...textStyle(textRoles.rowTitle), color: theme.color.text },
  text: { ...textStyle(textRoles.rowSubtitle), color: theme.color.text2 },
}));

function CardText({
  title,
  body,
  children,
}: {
  readonly title: string;
  readonly body: string;
  readonly children?: ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.body}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.text}>{body}</Text>
      {children}
    </View>
  );
}

export function MicCard({
  onAllow,
  onTuneByEar,
}: {
  readonly onAllow: () => void;
  readonly onTuneByEar: () => void;
}) {
  return (
    <Card emphasis="warning" statusIcon="warning" statusLabel="Warning">
      <CardText title={MIC_CARD.title} body={MIC_CARD.body}>
        <ButtonRow>
          <Button
            label={MIC_CARD.allow}
            icon="mic"
            size="small"
            onPress={onAllow}
          />
          <Button
            label={MODE_NAMES.tuneByEar}
            icon="sound"
            size="small"
            variant="ghost"
            onPress={onTuneByEar}
          />
        </ButtonRow>
      </CardText>
    </Card>
  );
}

export function SpeakerCard({ onDismiss }: { readonly onDismiss: () => void }) {
  return (
    <Card emphasis="warning" statusIcon="routeSpeaker" statusLabel="Warning">
      <CardText title={SPEAKER_CARD.title} body={SPEAKER_CARD.body}>
        <Button label={SPEAKER_CARD.dismiss} size="small" onPress={onDismiss} />
      </CardText>
    </Card>
  );
}

export function NoSoundCard() {
  const styles = useStyles();
  return (
    <Card
      emphasis="warning"
      statusIcon="warning"
      statusLabel={NO_SOUND_CARD.label}
    >
      <Text style={styles.text}>{NO_SOUND_CARD.text}</Text>
    </Card>
  );
}

export function LevelUpCard({
  from,
  to,
  holdSeconds,
}: {
  readonly from: BandCents;
  readonly to: BandCents;
  readonly holdSeconds: HoldSeconds;
}) {
  return (
    <Card emphasis="success" statusIcon="success" statusLabel={DONE_LABEL}>
      <CardText
        title={levelUpTitle(to)}
        body={levelUpBody(from, holdSeconds)}
      />
    </Card>
  );
}
