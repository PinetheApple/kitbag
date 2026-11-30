import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';

import { size } from '../roles.ts';
import {
  SNACKBAR_DURATION_MS,
  snackbar,
  snackbarText,
} from '../snackbarRoles.ts';
import { startSnackbarTimer } from '../snackbarTimer.ts';
import { textStyle } from '../textStyle.ts';
import { mixHex } from '../theme.ts';
import { createThemedStyles } from '../ThemeProvider.tsx';

interface SnackbarBase {
  readonly message: string;
  readonly spokenMessage?: string;
}

interface Timed {
  readonly onTimeout: () => void;
  readonly durationMs?: number;
  readonly persistent?: never;
}

interface Persistent {
  readonly persistent: true;
  readonly onTimeout?: never;
  readonly durationMs?: never;
}

interface Floating {
  readonly bottom: number;
  readonly inline?: never;
}

interface Inline {
  readonly inline: true;
  readonly bottom?: never;
}

interface SnackbarAction {
  readonly actionLabel: string;
  readonly onAction: () => void;
}

interface NoAction {
  readonly actionLabel?: never;
  readonly onAction?: never;
}

export type SnackbarProps = SnackbarBase &
  (Timed | Persistent) &
  (Floating | Inline) &
  (SnackbarAction | NoAction);

const useStyles = createThemedStyles((theme) => ({
  bar: {
    position: 'absolute',
    left: snackbar.sideInset,
    right: snackbar.sideInset,
    minHeight: snackbar.minHeight,
    borderRadius: snackbar.radius,
    backgroundColor: theme.color.text,
    flexDirection: 'row',
    alignItems: 'center',
    gap: snackbar.gap,
    paddingLeft: snackbar.textLeft,
    paddingRight: snackbar.actionRight,
    boxShadow: theme.shadow,
  },
  inline: {
    position: 'relative',
    left: 0,
    right: 0,
    marginHorizontal: snackbar.sheetSideInset,
    marginBottom: snackbar.aboveSheet,
  },
  noAction: {
    paddingRight: snackbar.textLeft,
  },
  message: {
    ...textStyle(snackbarText.message),
    flex: 1,
    color: theme.color.bg,
  },
  action: {
    minHeight: snackbar.actionHeight,
    justifyContent: 'center',
    paddingHorizontal: snackbar.actionH,
    borderLeftWidth: size.stroke,
    borderLeftColor: mixHex(
      theme.color.bg,
      theme.color.text,
      snackbar.dividerMix,
    ),
  },
  actionLabel: {
    ...textStyle(snackbarText.action),
    color: theme.color.bg,
  },
}));

export function Snackbar({
  message,
  spokenMessage = message,
  actionLabel,
  onAction,
  onTimeout,
  bottom,
  inline,
  durationMs = SNACKBAR_DURATION_MS,
}: SnackbarProps) {
  const styles = useStyles();
  useEffect(
    () =>
      onTimeout === undefined
        ? undefined
        : startSnackbarTimer(durationMs, onTimeout),
    [onTimeout, durationMs],
  );
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[
        styles.bar,
        actionLabel === undefined && styles.noAction,
        inline === true ? styles.inline : { bottom },
      ]}
    >
      <Text style={styles.message} accessibilityLabel={spokenMessage}>
        {message}
      </Text>
      {actionLabel === undefined ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={styles.action}
          onPress={onAction}
        >
          <Text style={styles.actionLabel}>{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}
