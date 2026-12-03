import type { ComponentProps } from 'react';
import { TextInput, type TextInputProps } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedReaction,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import { textRoles, type TextRoleName } from '../roles.ts';
import { textStyle } from '../textStyle.ts';
import { useTheme } from '../ThemeProvider.tsx';
import type { ColorToken } from '../tokens.ts';
import { useSheetContentLive } from './sheetContentLive.ts';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

type LiveTextStyle = ComponentProps<typeof AnimatedTextInput>['style'];

export interface LiveTextProps {
  readonly text: SharedValue<string>;
  readonly role: TextRoleName;
  readonly color?: ColorToken;
  readonly align?: 'left' | 'center' | 'right';
  readonly style?: LiveTextStyle;
}

// Hidden from screen readers: a measurement-rate value would flood them.
export function LiveText({
  text,
  role,
  color = 'text',
  align = 'center',
  style,
}: LiveTextProps) {
  const theme = useTheme();
  const live = useSheetContentLive();
  const held = useSharedValue(text.value);
  useAnimatedReaction(
    () => ({ value: text.value, live: live.value }),
    (now) => {
      if (now.live) held.value = now.value;
    },
  );
  const animatedProps = useAnimatedProps(() => {
    const value = live.value ? text.value : held.value;
    // `text` is the native prop a TextInput reads from the UI thread; it is not
    // in TextInputProps, hence the cast.
    return {
      text: value,
      defaultValue: value,
    } as unknown as Partial<TextInputProps>;
  });

  return (
    <AnimatedTextInput
      editable={false}
      focusable={false}
      caretHidden
      contextMenuHidden
      scrollEnabled={false}
      underlineColorAndroid="transparent"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        textStyle({ ...textRoles[role], tabular: true }),
        {
          color: theme.color[color],
          textAlign: align,
          padding: 0,
          // Web renders an <input>, whose intrinsic width blocks flex shrinking.
          minWidth: 0,
          pointerEvents: 'none',
        },
        style,
      ]}
      animatedProps={animatedProps}
    />
  );
}
