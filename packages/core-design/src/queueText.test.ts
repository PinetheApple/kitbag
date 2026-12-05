import { describe, expect, it, vi } from 'vitest';

import {
  openToolNotice,
  PAUSED,
  PLAYING,
  playStateLabel,
  QUEUE_TEXT,
  QUEUE_VERB,
  queueNotice,
} from './queueText.ts';

const TITLE = 'Night Bus';

describe('the snackbar after queueing a song', () => {
  it('says which verb happened to a song not yet queued, with Open', () => {
    const openQueue = vi.fn();
    const playNext = queueNotice(QUEUE_VERB.playNext, TITLE, false, openQueue);
    const added = queueNotice(QUEUE_VERB.addToQueue, TITLE, false, openQueue);
    expect(playNext.message).toBe('Night Bus plays next');
    expect(added.message).toBe('Added to queue: Night Bus');
    expect(added.action?.label).toBe(QUEUE_TEXT.open);
    added.action?.onPress();
    expect(openQueue).toHaveBeenCalledOnce();
  });

  it('says where a queued song moved, with no Open', () => {
    const openQueue = vi.fn();
    expect(queueNotice(QUEUE_VERB.playNext, TITLE, true, openQueue)).toEqual({
      message: 'Moved to play next',
    });
    expect(queueNotice(QUEUE_VERB.addToQueue, TITLE, true, openQueue)).toEqual({
      message: 'Moved to end of queue',
    });
  });

  it('offers no Open where no queue sheet can be shown', () => {
    expect(queueNotice(QUEUE_VERB.playNext, TITLE, false, null)).toEqual({
      message: 'Night Bus plays next',
    });
  });
});

describe('the snackbar after a skip', () => {
  it('opens the tool page of the skipped kind', () => {
    const openTool = vi.fn();
    const notice = openToolNotice('Skipped Promises', 'song', openTool);
    expect(notice.message).toBe('Skipped Promises');
    expect(notice.action?.label).toBe(QUEUE_TEXT.open);
    notice.action?.onPress();
    expect(openTool).toHaveBeenCalledExactlyOnceWith('song');
  });

  it('offers no Open without a kind or a way to open it', () => {
    expect(openToolNotice('Skipped', null, vi.fn())).toEqual({
      message: 'Skipped',
    });
    expect(openToolNotice('Skipped', 'song', undefined)).toEqual({
      message: 'Skipped',
    });
  });
});

describe('the play state of the current track', () => {
  it('reads Playing while it plays and Paused while it does not', () => {
    expect(playStateLabel(true)).toBe(PLAYING);
    expect(playStateLabel(false)).toBe(PAUSED);
  });
});
