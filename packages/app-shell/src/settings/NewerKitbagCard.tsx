import {
  bodyLineHeight,
  Card,
  createThemedStyles,
  Icon,
  iconSizes,
  rowLineHeight,
  SectionHeader,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { useToolUpdateCheck } from '@kitbag/core-state';
import { Text, View } from 'react-native';

import {
  NEWER_KITBAG_BODY,
  newerKitbagTitle,
  UPDATES_LABEL,
} from './toolsText.ts';

const useStyles = createThemedStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.rowGap },
  icon: { marginTop: (rowLineHeight.title - iconSizes.title) / 2 },
  text: { flex: 1, minWidth: 0 },
  title: {
    ...textStyle(textRoles.rowTitle),
    lineHeight: rowLineHeight.title,
    color: theme.color.text,
  },
  body: {
    ...textStyle(textRoles.fieldLabel),
    lineHeight: textRoles.fieldLabel.size * bodyLineHeight,
    color: theme.color.text2,
  },
}));

export function NewerKitbagCard() {
  const styles = useStyles();
  const newerKitbag = useToolUpdateCheck((s) => s.newerKitbag);
  if (newerKitbag === null) return null;
  return (
    <>
      <SectionHeader label={UPDATES_LABEL} />
      <Card emphasis="activeGroup">
        <View style={styles.row}>
          <View style={styles.icon}>
            <Icon name="info" size="title" color="accent" />
          </View>
          <View style={styles.text}>
            <Text style={styles.title}>{newerKitbagTitle(newerKitbag)}</Text>
            <Text style={styles.body}>{NEWER_KITBAG_BODY}</Text>
          </View>
        </View>
      </Card>
    </>
  );
}
