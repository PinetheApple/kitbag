import { describe, expect, it } from 'vitest';

import { register } from './register.tsx';
import { fakeHost } from './testing/fakeHost.test-helper.ts';
import { mount } from './testing/harness.test-helper.tsx';

function Subtext({ use }: { readonly use: () => string }) {
  return <>{use()}</>;
}

describe('register', () => {
  it('names the tool from its manifest', () => {
    const plugin = register(fakeHost().host);
    expect([plugin.id, plugin.name, plugin.icon]).toEqual([
      'drone',
      'Drone',
      'sound',
    ]);
  });

  it('routes its home to the panel', () => {
    const plugin = register(fakeHost().host);
    expect(plugin.routes).toEqual([
      { path: '/drone', screen: plugin.screens.panel },
    ]);
  });

  it('gives Home the root and voicing the drone holds', async () => {
    const plugin = register(fakeHost().host);
    plugin.drone.actions.setVoicing('rootFifth');
    const home = await mount(<Subtext use={plugin.useHomeSubtext} />);
    expect(home.root.findByType(Subtext).children).toEqual(['A3 · root + 5th']);
  });

  it('keeps one drone per registration, outliving any screen', () => {
    const plugin = register(fakeHost().host);
    plugin.drone.actions.play();
    expect(plugin.drone.store.getState().on).toBe(true);
  });
});
