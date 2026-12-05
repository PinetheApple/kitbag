import { describe, expect, it } from 'vitest';

import { SONG_STEP } from './setlistPosition.ts';
import { ENTRY_KIND, type SetlistEntry } from './snapshot.ts';
import { stepPastAbsent } from './stepTarget.ts';

const preset = (id: number) =>
  ({
    kind: ENTRY_KIND.preset,
    item: { id },
    preset: { id, name: '' },
  }) as unknown as SetlistEntry;
const stem = (id: number) =>
  ({
    kind: ENTRY_KIND.stem,
    item: { id },
    stemSetId: id,
  }) as unknown as SetlistEntry;

const stemsGone = ['stems'] as const;
const [one, two, three, four] = [preset(1), stem(2), stem(3), preset(4)];
const gig = [one, two, three, four];

describe('stepping a setlist past entries whose tool is not installed', () => {
  it('steps over them both ways and names them in step order', () => {
    expect(
      stepPastAbsent(gig, { itemId: 1 }, SONG_STEP.next, false, stemsGone),
    ).toEqual({ entry: four, passed: [two, three] });
    expect(
      stepPastAbsent(gig, { itemId: 4 }, SONG_STEP.previous, false, stemsGone),
    ).toEqual({ entry: one, passed: [three, two] });
  });

  it('lands nowhere when only absent entries are left that way', () => {
    expect(
      stepPastAbsent(
        [one, two],
        { itemId: 1 },
        SONG_STEP.next,
        false,
        stemsGone,
      ),
    ).toEqual({ entry: undefined, passed: [two] });
  });

  it('wraps past them under Repeat all', () => {
    expect(
      stepPastAbsent(
        [one, two, four, three],
        { itemId: 4 },
        SONG_STEP.next,
        true,
        stemsGone,
      ),
    ).toEqual({ entry: one, passed: [three] });
  });

  it('lands nowhere when wrapping past them comes back to the song on stage', () => {
    expect(
      stepPastAbsent(
        [two, one, three],
        { itemId: 1 },
        SONG_STEP.next,
        true,
        stemsGone,
      ),
    ).toEqual({ entry: undefined, passed: [three, two] });
  });

  it('stops when every entry it could wrap to is absent', () => {
    expect(
      stepPastAbsent(
        [two, three],
        { itemId: 2 },
        SONG_STEP.next,
        true,
        stemsGone,
      ),
    ).toEqual({ entry: undefined, passed: [three] });
  });

  it('steps as before with every tool installed', () => {
    expect(
      stepPastAbsent(gig, { itemId: 1 }, SONG_STEP.next, false, []),
    ).toEqual({ entry: two, passed: [] });
  });
});
