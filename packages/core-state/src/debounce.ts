export interface Debounced<A extends unknown[], R = void> {
  (...args: A): void;
  readonly flush: () => R | undefined;
  readonly cancel: () => void;
}

export function debounce<A extends unknown[], R = void>(
  run: (...args: A) => R,
  delayMs: number,
): Debounced<A, R> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: A | undefined;
  const cancel = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pending = undefined;
  };
  const flush = () => {
    const args = pending;
    cancel();
    return args === undefined ? undefined : run(...args);
  };
  const call = (...args: A) => {
    if (timer !== undefined) clearTimeout(timer);
    pending = args;
    timer = setTimeout(flush, delayMs);
  };
  return Object.assign(call, { flush, cancel });
}
