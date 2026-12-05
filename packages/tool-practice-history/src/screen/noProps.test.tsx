import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  mount,
  SESSION_UUID,
  SONG,
  unmountScreen,
} from './practiceHistory.test-helper.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const METRONOME = 'metronome';
const opensRow = (label: string) =>
  label.includes(SONG) && !label.startsWith('Actions for');

afterEach(() => {
  unmountScreen();
});

describe('the Practice history list with no props', () => {
  it('takes back from the host', async () => {
    const screen = mount('history');
    await screen.pressLabel('Back');
    expect(screen.back).toHaveBeenCalledOnce();
  });

  it('opens a session under its own route through host navigation', async () => {
    const screen = mount('history');
    await screen.press(opensRow);
    expect(screen.navigation.open).toHaveBeenCalledExactlyOnceWith('[uuid]', {
      uuid: SESSION_UUID,
    });
  });

  it('refreshes the sessions when the screen gains focus', () => {
    const screen = mount('history');
    expect(screen.history.refresh).toHaveBeenCalledOnce();
  });

  it('opens the metronome by tool id from the empty list', async () => {
    const screen = mount('history', { sessions: [] });
    await screen.pressLabel('Open metronome');
    expect(screen.navigation.openTool).toHaveBeenCalledExactlyOnceWith(
      METRONOME,
    );
  });
});

describe('the session detail with no props', () => {
  it('reads its session from the route params', () => {
    const screen = mount('session', { params: { uuid: SESSION_UUID } });
    expect(screen.useDetail).toHaveBeenCalledWith(
      SESSION_UUID,
      expect.anything(),
    );
  });

  it('goes back once deleted and to the metronome once loaded', () => {
    const screen = mount('session', { params: { uuid: SESSION_UUID } });
    const [routes] = screen.detailRoutes;
    routes?.onDeleted();
    routes?.onLoaded();
    expect(screen.back).toHaveBeenCalledOnce();
    expect(screen.navigation.openTool).toHaveBeenCalledExactlyOnceWith(
      METRONOME,
    );
  });

  it('deletes and repeats through the host detail', async () => {
    const start = vi.fn();
    const screen = mount('session', {
      detail: { repeat: { setlistName: null, start } },
    });
    await screen.pressLabel('Delete session');
    await screen.pressLabel('Repeat this session');
    expect(screen.detail.remove).toHaveBeenCalledOnce();
    expect(start).toHaveBeenCalledOnce();
  });
});
