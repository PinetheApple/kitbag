import { describe, expect, it } from 'vitest';

import { register } from './register.tsx';
import { CONSTANTS, fakeHost } from './testing/fakeHost.test-helper.ts';
import { mount } from './testing/harness.test-helper.tsx';

const INSETS = { top: 0, bottom: 0 };
const C_PITCH_CLASS = 0;
const C3 = 48;

function Read({ use }: { readonly use: () => string | number | boolean }) {
  return <>{String(use())}</>;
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

  it('publishes the drone in the host shape', () => {
    const { drone } = register(fakeHost().host);
    expect(Object.keys(drone).sort()).toEqual([
      'Sheet',
      'actions',
      'useOn',
      'useRootMidi',
      'useSummary',
      'useVoicing',
    ]);
    expect(Object.keys(drone.actions).sort()).toEqual([
      'play',
      'setRoot',
      'stop',
    ]);
  });

  it('reads the drone the panel drives', async () => {
    const plugin = register(fakeHost().host);
    const { drone } = plugin;
    const Panel = plugin.screens.panel;
    const screen = await mount(
      <>
        <Panel insets={INSETS} />
        <Read use={drone.useOn} />
        <Read use={drone.useRootMidi} />
        <Read use={drone.useSummary} />
        <Read use={drone.useVoicing} />
      </>,
    );
    const reads = () =>
      screen.root.findAllByType(Read).map((node) => node.children[0]);
    expect(reads()).toEqual([
      'false',
      String(CONSTANTS.defaultNote),
      'A3 · root + 5th · Piano',
      'Root + 5th',
    ]);
    await screen.press('Play drone');
    await screen.tap('Root');
    await screen.tap('Guitar');
    await screen.run(() => {
      drone.actions.setRoot(C_PITCH_CLASS);
    });
    expect(reads()).toEqual(['true', String(C3), 'C3 · root · Guitar', 'Root']);
  });

  it('says whether the drone is on, outside React', () => {
    const plugin = register(fakeHost().host);
    expect(plugin.isOn()).toBe(false);
    plugin.drone.actions.play();
    expect(plugin.isOn()).toBe(true);
  });

  it('gives Home the same summary', () => {
    const plugin = register(fakeHost().host);
    expect(plugin.useHomeSubtext).toBe(plugin.drone.useSummary);
  });
});
