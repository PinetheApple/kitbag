import { describe, expect, it } from 'vitest';

import { toolIcon } from './toolIcon.ts';

describe('toolIcon', () => {
  it('uses the catalogue icon when the app has it, and a neutral one otherwise', () => {
    expect(toolIcon('mic')).toBe('mic');
    expect(toolIcon('no-such-icon')).toBe('moreTools');
    expect(toolIcon(null)).toBe('moreTools');
  });
});
