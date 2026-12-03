import {
  bodyLineHeight,
  createThemedStyles,
  radii,
  size,
  textRoles,
  textStyle,
  toolsManager,
} from '@kitbag/core-design';
import { Text, View } from 'react-native';

const useStyles = createThemedStyles((theme) => {
  const small = {
    ...textStyle(textRoles.fieldLabel),
    lineHeight: textRoles.fieldLabel.size * bodyLineHeight,
    color: theme.color.text2,
  };
  return {
    note: {
      paddingVertical: toolsManager.noteV,
      paddingHorizontal: toolsManager.noteH,
      borderRadius: radii.card,
      borderWidth: size.stroke,
      borderColor: theme.color.line,
      backgroundColor: theme.color.surface1,
    },
    noteText: small,
  };
});

export function ToolsNote({
  text,
  live = false,
}: {
  readonly text: string;
  readonly live?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={styles.note}>
      <Text
        accessibilityLiveRegion={live ? 'polite' : 'none'}
        style={styles.noteText}
      >
        {text}
      </Text>
    </View>
  );
}

