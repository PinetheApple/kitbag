import { describe, expect, it } from 'vitest';

import { HOME_TOOLS, TOOL_ID } from './registry.ts';

const ids = (tools: readonly { readonly id: string }[]) =>
  tools.map((tool) => tool.id);

describe('the Ear trainer in the shell', () => {
  it('describes itself as the design does', () => {
    const entry = HOME_TOOLS.find((tool) => tool.id === TOOL_ID.earTrainer);
    expect(entry?.summary).toBe('Name notes and chords by degree');
  });

  it('follows the Intonation trainer tile', () => {
    const order = ids(HOME_TOOLS);
    expect(order.indexOf(TOOL_ID.earTrainer)).toBe(
      order.indexOf(TOOL_ID.intonation) + 1,
    );
  });
});
