import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { lineRatio, space, textRoles } from '../roles.ts';
import { textStyle } from '../textStyle.ts';
import { createThemedStyles } from '../ThemeProvider.tsx';

const useStyles = createThemedStyles((theme) => ({
  hint: {
    ...textStyle(textRoles.sheetHint),
    lineHeight: textRoles.sheetHint.size * lineRatio.hint,
    color: theme.color.text2,
    paddingHorizontal: space.dockHintInset,
  },
}));

export interface DockHintProps {
  readonly children: ReactNode;
}

export function DockHint({ children }: DockHintProps) {
  const styles = useStyles();
  return <Text style={styles.hint}>{children}</Text>;
}
