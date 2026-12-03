import { describe, expect, it } from 'vitest';

import { HOME_TOOLS, TOOL_ID } from './registry.ts';

const ids = (tools: readonly { readonly id: string }[]) =>
  tools.map((tool) => tool.id);

describe('the Intonation trainer in the shell', () => {
  it('describes itself as the design does', () => {
    const entry = HOME_TOOLS.find((tool) => tool.id === TOOL_ID.intonation);
    expect(entry?.summary).toBe('Hold notes in tune over the drone');
  });

  it('follows the Drone tile', () => {
    const order = ids(HOME_TOOLS);
    expect(order.indexOf(TOOL_ID.intonation)).toBe(
      order.indexOf(TOOL_ID.drone) + 1,
    );
  });
});
