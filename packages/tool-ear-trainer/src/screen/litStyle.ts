import type { Theme } from '@kitbag/core-design';

export function litStyles(theme: Theme) {
  return {
    lit: {
      borderColor: theme.color.accentDim,
      backgroundColor: theme.activeControlFill,
    },
    litInk: { color: theme.color[theme.accentInk] },
  } as const;
}
