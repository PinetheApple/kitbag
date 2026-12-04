import type { ReactNode } from 'react';

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

export function useSafeAreaInsets() {
  return NO_INSETS;
}

export function SafeAreaProvider({
  children,
}: {
  readonly children?: ReactNode;
}) {
  return children;
}

export const SafeAreaView = SafeAreaProvider;
