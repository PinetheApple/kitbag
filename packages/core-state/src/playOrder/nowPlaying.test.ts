// react-test-renderer is deprecated, but it alone renders hooks with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it } from 'vitest';

import { songPlayerStore } from '../songPlayer/store.ts';
import type { LoopState } from '../stemPlayer/stateTypes.ts';
import { stemPlayerStore } from '../stemPlayer/store.ts';
import { useShownLoopHeld } from './nowPlaying.ts';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SONG_ID = 4;
const SET_ID = 7;
const HELD: LoopState = { kind: 'on', startSec: 1, endSec: 2 };
const OFF: LoopState = { kind: 'off' };

const songBefore = songPlayerStore.getState();
const stemBefore = stemPlayerStore.getState();
const seen: { loopHeld?: boolean } = {};
let mounted: ReactTestRenderer | undefined;

function Probe() {
  seen.loopHeld = useShownLoopHeld();
  return null;
}

function bothReady(songLoop: LoopState, stemLoop: LoopState) {
  songPlayerStore.setState({
    status: 'ready',
    songId: SONG_ID,
    loop: songLoop,
  });
  stemPlayerStore.setState({ status: 'ready', setId: SET_ID, loop: stemLoop });
  act(() => {
    mounted = create(createElement(Probe));
  });
}

afterEach(() => {
  act(() => {
    mounted?.unmount();
  });
  mounted = undefined;
  songPlayerStore.setState(songBefore, true);
  stemPlayerStore.setState(stemBefore, true);
});

describe('the shown loop with a song and a stem song both ready', () => {
  it('ignores a loop held on the song, since the stem song is shown', () => {
    bothReady(HELD, OFF);
    expect(seen.loopHeld).toBe(false);
  });

  it('follows a loop held on the stem song', () => {
    bothReady(OFF, HELD);
    expect(seen.loopHeld).toBe(true);
  });
});
