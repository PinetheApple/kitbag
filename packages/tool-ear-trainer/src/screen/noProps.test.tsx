import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { flush, mount, unmountScreen } from './earTrainer.test-helper.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  unmountScreen();
  vi.useRealTimers();
});

describe('the Ear trainer route with no props', () => {
  it('takes back and the switched-off Drone from the host', async () => {
    const turnOn = vi.fn();
    const screen = await mount({
      asDownloaded: true,
      withDrone: false,
      droneAbsent: { absence: 'switchedOff', onAction: turnOn },
    });
    expect(screen.has('Drone is off')).toBe(true);
    await screen.press('Turn on Drone');
    expect(turnOn).toHaveBeenCalledOnce();
    await screen.press('Back');
    expect(screen.back).toHaveBeenCalledOnce();
  });

  it('opens afresh on the Drone once the host makes it available', async () => {
    const screen = await mount({
      asDownloaded: true,
      withDrone: false,
      droneAbsent: { absence: 'switchedOff', onAction: vi.fn() },
    });
    screen.switchDrone(true);
    screen.setDroneAbsent(null);
    await flush();
    expect(screen.has('Drone is off')).toBe(false);
    await screen.press('Start');
    expect(screen.droneActions.play).toHaveBeenCalledOnce();
  });
});
