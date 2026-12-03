import { getToolsStore } from '@kitbag/core-state';
import { register } from '@kitbag/tool-drone';
import { fakeHost } from '@kitbag/tool-drone/src/testing/fakeHost.test-helper.ts';
import { afterEach, describe, expect, it } from 'vitest';

import { TOOL_ID } from '@/home/registry';
import { attachDrone, clearDrone } from '@/toolHost/droneSlot';

import { withProvidedDrone } from './providedDrone.ts';

afterEach(() => {
  clearDrone();
  getToolsStore().getState().setOff([]);
});

function registered() {
  const host = attachDrone({ ...fakeHost().host });
  const plugin = withProvidedDrone(register(host));
  return { host, plugin };
}

describe('the Drone registration', () => {
  it('registers under the id Home and the route gate use', () => {
    expect(registered().plugin.id).toBe(TOOL_ID.drone);
  });

  it('publishes its drone on the host the tools share', () => {
    const { host, plugin } = registered();
    expect(host.drone).toBe(plugin.drone);
  });

  it('hides the drone from the host while the tool is switched off', () => {
    const { host, plugin } = registered();
    getToolsStore().getState().setOff([TOOL_ID.drone]);
    expect(host.drone).toBeUndefined();
    getToolsStore().getState().setOff([]);
    expect(host.drone).toBe(plugin.drone);
  });
});
