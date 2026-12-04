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
import { KB_TOOL_DOWNLOADS } from '@kitbag/core-native';
import { useToolInstall, useToolUpdateCheck } from '@kitbag/core-state';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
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

function NewerKitbagCard({ version }: { readonly version: string }) {
  const styles = useStyles();
  return (
    <Card emphasis="activeGroup">
      <View style={styles.row}>
        <View style={styles.icon}>
          <Icon name="info" size="title" color="accent" />
        </View>
        <View style={styles.text}>
          <Text style={styles.title}>{newerKitbagTitle(version)}</Text>
          <Text style={styles.body}>{NEWER_KITBAG_BODY}</Text>
        </View>
      </View>
    </Card>
  );
}

export function UpdatesSection() {
  const checkOnFocus = useToolUpdateCheck((s) => s.checkOnFocus);
  const newerKitbag = useToolUpdateCheck((s) => s.newerKitbag);
  const downloads = useToolInstall((s) => s.downloads);
  useFocusEffect(
    useCallback(() => {
      checkOnFocus();
    }, [checkOnFocus]),
  );
  if (newerKitbag === null || downloads !== KB_TOOL_DOWNLOADS.on) return null;
  return (
    <>
      <SectionHeader label={UPDATES_LABEL} />
      <NewerKitbagCard version={newerKitbag} />
    </>
  );
}
