import { describe, expect, it } from 'vitest';

import { readClickFrame, writeIfChanged } from './clickFrame.ts';

function countingValue(initial: number) {
  let current = initial;
  let writes = 0;
  return {
    get value() {
      return current;
    },
    set value(next: number) {
      writes += 1;
      current = next;
    },
    get writes() {
      return writes;
    },
  };
}

const HOST = { bar_phase: 0.75, current_beat: 2 };

describe('click-frame reads', () => {
  it('write bar_phase and current_beat from the host', () => {
    const barPhase = countingValue(0);
    const currentBeat = countingValue(-1);
    readClickFrame(HOST, barPhase, currentBeat);
    expect([barPhase.value, currentBeat.value]).toEqual([0.75, 2]);
  });

  it('write bar_phase every frame but current_beat only when it moves', () => {
    const barPhase = countingValue(0.75);
    const currentBeat = countingValue(2);
    readClickFrame(HOST, barPhase, currentBeat);
    expect([barPhase.writes, currentBeat.writes]).toEqual([1, 0]);
  });

  it('skip an unchanged write', () => {
    const target = countingValue(3);
    writeIfChanged(target, 3);
    writeIfChanged(target, 4);
    expect([target.value, target.writes]).toEqual([4, 1]);
  });

  it.each([readClickFrame, writeIfChanged])('%o is worklet-marked', (read) => {
    expect(String(read)).toMatch(/^function \w+\([^)]*\) \{\s*['"]worklet['"]/);
  });
});
