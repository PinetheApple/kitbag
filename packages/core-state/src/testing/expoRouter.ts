const noop = (): void => undefined;

const inertRouter = {
  canGoBack: () => false,
  back: noop,
  replace: noop,
  push: noop,
  navigate: noop,
};

export const router = inertRouter;

export function useRouter() {
  return inertRouter;
}

export function useFocusEffect(): void {
  return undefined;
}

export function useLocalSearchParams() {
  return {};
}
