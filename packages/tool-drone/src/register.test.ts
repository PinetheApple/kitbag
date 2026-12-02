import { describe, expect, it } from 'vitest';

import { fakeHost } from './testing/fakeHost.test-helper.ts';
import { register } from './register.ts';

describe('register', () => {
  it('names the tool from its manifest', () => {
    const plugin = register(fakeHost().host);
    expect([plugin.id, plugin.name, plugin.icon]).toEqual([
      'drone',
      'Drone',
      'sound',
    ]);
  });

  it('gives Home the root and voicing the drone holds', () => {
    const plugin = register(fakeHost().host);
    plugin.drone.actions.setVoicing('rootFifth');
    expect(plugin.useHomeSubtext()).toBe('A3 · root + 5th');
  });

  it('keeps one drone per registration, outliving any screen', () => {
    const plugin = register(fakeHost().host);
    plugin.drone.actions.play();
    expect(plugin.drone.store.getState().on).toBe(true);
  });
});
