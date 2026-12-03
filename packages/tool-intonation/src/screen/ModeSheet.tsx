import {
  Badge,
  createThemedStyles,
  Icon,
  intonation,
  opacity,
  radius,
  RowIcon,
  RowText,
  Sheet,
  size,
  space,
  textRoles,
  textStyle,
  type IconName,
} from '@kitbag/core-design';
import { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { IntonationMode } from '../logic.ts';
import { COMING_SOON, MODE_NAMES } from './earText.ts';

interface ModeOption {
  readonly mode: IntonationMode;
  readonly icon: IconName;
  readonly detail: string;
  readonly badge?: string;
  readonly upcoming?: boolean;
}

const OPTIONS: readonly ModeOption[] = [
  {
    mode: 'singOrPlay',
    icon: 'mic',
    detail: 'The microphone hears you hold the target.',
    upcoming: true,
  },
  {
    mode: 'tuneByEar',
    icon: 'sound',
    detail: 'Drag the tone until it sits in tune.',
    badge: 'No microphone',
  },
];

const HINT = 'Both modes use the same target, drone and bands.';

const useStyles = createThemedStyles((theme) => ({
  list: { gap: space.controlGap },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.rowGap,
    minHeight: intonation.modeOptionMinHeight,
    paddingHorizontal: space.cardPadding,
    paddingVertical: space.rowGap,
    borderRadius: radius.row,
    borderWidth: size.stroke,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface1,
  },
  selected: {
    borderColor: theme.color.accentDim,
    backgroundColor: theme.activeCardFill,
  },
  upcoming: { opacity: opacity.upcoming },
  body: { flex: 1, alignItems: 'flex-start', gap: space.chipGap },
  soon: { ...textStyle(textRoles.rowSubtitle), color: theme.color.text2 },
}));

interface OptionRowProps {
  readonly option: ModeOption;
  readonly selected: boolean;
  readonly onSelect: (mode: IntonationMode) => void;
}

function OptionRow({ option, selected, onSelect }: OptionRowProps) {
  const styles = useStyles();
  const select = useCallback(() => {
    onSelect(option.mode);
  }, [onSelect, option.mode]);
  const name = MODE_NAMES[option.mode];
  const upcoming = option.upcoming === true;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: upcoming }}
      accessibilityLabel={[
        name,
        option.detail,
        option.badge,
        upcoming ? COMING_SOON : undefined,
      ]
        .filter(Boolean)
        .join('. ')}
      disabled={upcoming}
      style={[
        styles.option,
        selected && styles.selected,
        upcoming && styles.upcoming,
      ]}
      onPress={select}
    >
      <RowIcon icon={option.icon} />
      <View style={styles.body}>
        <RowText title={name} subtitle={option.detail} />
        {option.badge === undefined ? null : <Badge label={option.badge} />}
        {upcoming ? <Text style={styles.soon}>{COMING_SOON}</Text> : null}
      </View>
      {selected ? <Icon name="check" color="accent" /> : null}
    </Pressable>
  );
}

export interface ModeSheetProps {
  readonly visible: boolean;
  readonly selected: IntonationMode;
  readonly bottomInset: number;
  readonly onSelect: (mode: IntonationMode) => void;
  readonly onDismiss: () => void;
}

export function ModeSheet({
  visible,
  selected,
  bottomInset,
  onSelect,
  onDismiss,
}: ModeSheetProps) {
  const styles = useStyles();
  return (
    <Sheet
      visible={visible}
      title="Mode"
      hint={HINT}
      dismissLabel="Close mode"
      bottomInset={bottomInset}
      onDismiss={onDismiss}
    >
      <View accessibilityRole="radiogroup" style={styles.list}>
        {OPTIONS.map((option) => (
          <OptionRow
            key={option.mode}
            option={option}
            selected={option.mode === selected}
            onSelect={onSelect}
          />
        ))}
      </View>
    </Sheet>
  );
}
