import { afterEach, describe, expect, it } from 'vitest';

import { ADVANCE } from './order.ts';
import {
  closeDatabases,
  queuedSongs,
  setup,
  song,
  stems,
} from './store.test-helper.ts';

afterEach(closeDatabases);

const NO_WRITE = () => Promise.resolve();

describe('play order with a tool not installed', () => {
  it('plays past an absent queued song and keeps it queued', async () => {
    const { order, single, c } = await setup(NO_WRITE, ['song']);
    await order.getState().enqueue(song(single));
    await order.getState().enqueue(stems(c));
    const step = await order.getState().peekNext();
    expect(step).toMatchObject({
      advance: { kind: ADVANCE.stems, stemSetId: c },
      passedAbsent: [song(single)],
    });
    await order.getState().commitNext(step.advance);
    expect(queuedSongs(order)).toEqual([song(single)]);
  });

  it('puts the played song back in its place on undo', async () => {
    const { order, single, c } = await setup(NO_WRITE, ['song']);
    await order.getState().enqueue(song(single));
    await order.getState().enqueue(stems(c));
    const step = await order.getState().peekNext();
    const undo = await order.getState().commitNext(step.advance);
    await undo?.();
    expect(queuedSongs(order)).toEqual([song(single), stems(c)]);
  });

  it('keeps the absent songs a tapped queued song steps over', async () => {
    const { order, single, c } = await setup(NO_WRITE, ['song']);
    await order.getState().enqueue(song(single));
    await order.getState().enqueue(stems(c));
    await order.getState().playQueued(stems(c));
    expect(queuedSongs(order)).toEqual([song(single)]);
  });

  it('does nothing when the tapped queued song is absent', async () => {
    const { order, single, c } = await setup(NO_WRITE, ['song']);
    await order.getState().enqueue(stems(c));
    await order.getState().enqueue(song(single));
    await order.getState().playQueued(song(single));
    expect(queuedSongs(order)).toEqual([stems(c), song(single)]);
  });

  it('does not start the setlist from an absent entry', async () => {
    const { order, first, entries, onStage } = await setup(NO_WRITE, ['stems']);
    const entry = entries().find((each) => each.item.id === first.id);
    if (entry === undefined)
      throw new Error('the setlist lost its first entry');
    await order.getState().openEntry(entry);
    expect(onStage()).toBeNull();
  });
});
