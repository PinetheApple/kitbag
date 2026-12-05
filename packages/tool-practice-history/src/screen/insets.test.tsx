import { practiceHistory, space } from '@kitbag/core-design';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  INSETS,
  mount,
  unmountScreen,
} from './practiceHistory.test-helper.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  unmountScreen();
});

describe('Practice history safe-area insets', () => {
  it('pads the host insets on the frame, not the scrolling list', () => {
    const screen = mount('history');
    expect(screen.frame()?.paddingBottom).toBe(INSETS.bottom);
    expect(screen.scrollContent().paddingTop ?? 0).toBe(0);
    expect(screen.scrollContent().paddingBottom).toBe(space.screenInset);
  });

  it('pads the navigation bar on the detail frame when no action sits below', () => {
    const screen = mount('session');
    expect(screen.frame()?.paddingBottom).toBe(INSETS.bottom);
  });

  it('pads the navigation bar once when the action sits below the list', () => {
    const screen = mount('session', {
      detail: { repeat: { setlistName: null, start: vi.fn() } },
    });
    const foot = screen.views().find((s) => s.borderTopWidth !== undefined);
    expect(screen.frame()?.paddingBottom).toBe(INSETS.bottom);
    expect(foot?.paddingBottom).toBe(practiceHistory.footBottom);
  });
});
