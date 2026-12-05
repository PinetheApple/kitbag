import { describe, expect, it } from 'vitest';

import { absentTools, hadTool, type ToolUseHistory } from './absent.ts';
import { BUILT, catalogue, tool } from './catalogue.test-helper.ts';

const TRACKED = 'library';
const UNTRACKED = 'ear-trainer';
const KEPT = { bytes: 40, items: 3 };

function history(
  stored: Readonly<Record<string, boolean>>,
  data: ToolUseHistory['data'] = {},
  freshInstall = false,
): ToolUseHistory {
  return {
    storedSwitch: (toolId) => stored[toolId],
    builtBeforeTracking: [TRACKED],
    freshInstall,
    data,
  };
}

describe('hadTool', () => {
  it.each([
    ['stored on', UNTRACKED, { [UNTRACKED]: true }, {}, true],
    ['stored off', TRACKED, { [TRACKED]: false }, {}, false],
    [
      'stored off with data',
      UNTRACKED,
      { [UNTRACKED]: false },
      { [UNTRACKED]: KEPT },
      false,
    ],
    ['missing and built before tracking', TRACKED, {}, {}, true],
    ['missing and never built before tracking', UNTRACKED, {}, {}, false],
    ['missing with its data kept', UNTRACKED, {}, { [UNTRACKED]: KEPT }, true],
  ] as const)('%s', (_, toolId, stored, data, had) => {
    expect(hadTool(toolId, history(stored, data))).toBe(had);
  });

  it('does not count a tool built before tracking on a fresh install', () => {
    expect(hadTool(TRACKED, history({}, {}, true))).toBe(false);
    expect(hadTool(TRACKED, history({}, { [TRACKED]: KEPT }, true))).toBe(true);
  });
});

describe('absentTools', () => {
  const listed = catalogue([
    tool(UNTRACKED),
    tool(TRACKED, '1.0.0'),
    tool('drone'),
  ]);

  it('lists a tool the user had that is not on the phone, with its data', () => {
    const found = absentTools(
      listed,
      BUILT,
      history({ [UNTRACKED]: true, drone: false }, { [UNTRACKED]: KEPT }),
    );
    expect(found.map(({ tool: t, data }) => [t.toolId, data])).toEqual([
      [UNTRACKED, KEPT],
    ]);
  });

  it('leaves out an installed tool and one the user switched off', () => {
    const found = absentTools(
      listed,
      BUILT,
      history({ [TRACKED]: true, drone: false }, { drone: KEPT }),
    );
    expect(found).toEqual([]);
  });

  it('leaves out a tool still being bridged', () => {
    const found = absentTools(listed, BUILT, history({ [UNTRACKED]: true }), [
      UNTRACKED,
    ]);
    expect(found).toEqual([]);
  });

  it('leaves out a built tool', () => {
    const found = absentTools(
      catalogue([tool('tuner')]),
      BUILT,
      history({ tuner: true }),
    );
    expect(found).toEqual([]);
  });
});
