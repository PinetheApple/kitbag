import { describe, expect, it } from 'vitest';

import {
  accumulateHold,
  HOLD_GRACE_MS,
  holdSummary,
  isHoldSessionDone,
  startHoldSession,
  type HoldSession,
  type PitchSample,
} from './holdSession.ts';

const FRAME_SECONDS = 0.25;

function feed(
  session: HoldSession,
  cents: number | null,
  seconds: number,
): HoldSession {
  const sample: PitchSample = {
    centsFromPure: cents,
    dtSeconds: FRAME_SECONDS,
  };
  let next = session;
  for (let t = 0; t < Math.round(seconds / FRAME_SECONDS); t += 1) {
    next = accumulateHold(next, sample);
  }
  return next;
}

describe('Sing or play time in band', () => {
  it('defaults to ±15 ¢, a 3 s hold and an open session', () => {
    const session = startHoldSession();
    expect([session.band, session.holdSeconds, session.limit]).toEqual([
      15,
      3,
      'open',
    ]);
  });

  it('counts time in band only while inside it', () => {
    const session = feed(feed(startHoldSession(), 3, 1), 30, 2);
    expect(session.inBandSeconds).toBeCloseTo(1);
    expect(session.sessionSeconds).toBeCloseTo(3);
    expect(holdSummary(session).inBandRatio).toBeCloseTo(1 / 3);
  });

  it('tightens after holding the band for the hold time and restarts the hold', () => {
    const before = feed(startHoldSession(), 3, 2.75);
    expect(before.band).toBe(15);
    const after = feed(before, 3, FRAME_SECONDS);
    expect(after.band).toBe(10);
    expect(after.holdProgressSeconds).toBe(0);
  });

  it('resets the hold when the pitch leaves the band', () => {
    const left = feed(feed(startHoldSession(), 3, 2.5), 20, FRAME_SECONDS);
    expect(left.holdProgressSeconds).toBe(0);
    expect(feed(left, 3, 2.5).band).toBe(15);
  });

  it('resets the hold when no pitch is heard', () => {
    const silent = feed(feed(startHoldSession(), 3, 2.5), null, FRAME_SECONDS);
    expect(silent.holdProgressSeconds).toBe(0);
    expect(silent.inBandSeconds).toBeCloseTo(2.5);
  });

  it('honours the chosen hold time', () => {
    const quick = feed(startHoldSession({ holdSeconds: 2 }), 0, 2);
    expect(quick.band).toBe(10);
    const slow = feed(startHoldSession({ holdSeconds: 5 }), 0, 4.75);
    expect(slow.band).toBe(15);
  });

  it('stays at ±5 ¢ and counts each further clean hold', () => {
    const atFive = feed(startHoldSession(), 0, 6);
    expect(atFive.band).toBe(5);
    expect(atFive.cleanHolds).toBe(0);
    const held = feed(feed(atFive, 0, 3), 40, FRAME_SECONDS);
    expect(held.band).toBe(5);
    expect(held.cleanHolds).toBe(1);
    expect(feed(held, 0, 6).cleanHolds).toBe(3);
  });

  it('measures the longest unbroken stretch in band across a tightening', () => {
    const session = feed(feed(feed(startHoldSession(), 2, 4), 30, 1), 2, 1);
    expect(session.band).toBe(10);
    expect(session.longestHoldSeconds).toBeCloseTo(4);
  });

  it('averages the signed reading over heard time only', () => {
    const session = feed(feed(feed(startHoldSession(), 6, 1), -2, 1), null, 2);
    expect(holdSummary(session).lean).toEqual({
      direction: 'sharp',
      cents: expect.closeTo(2, 9) as number,
    });
    expect(holdSummary(session).pitchedSeconds).toBeCloseTo(2);
  });

  it('ends a 2 minute session at 2 minutes and ignores later samples', () => {
    const done = feed(startHoldSession({ limit: 2 }), 0, 120);
    expect(isHoldSessionDone(done)).toBe(true);
    expect(accumulateHold(done, { centsFromPure: 0, dtSeconds: 1 })).toBe(done);
    expect(
      isHoldSessionDone(feed(startHoldSession({ limit: 5 }), 0, 120)),
    ).toBe(false);
  });

  it('reports the tightest band that had time in it as the band reached', () => {
    const summary = holdSummary(feed(startHoldSession({ band: 10 }), 0, 3.25));
    expect(summary.bandReached).toBe(5);
    expect(holdSummary(startHoldSession()).inBandRatio).toBeNull();
    expect(holdSummary(startHoldSession()).lean).toBeNull();
    expect(holdSummary(startHoldSession()).leanCents).toBeNull();
  });

  it('falls back to the start band when never in band', () => {
    const session = feed(startHoldSession({ band: 5 }), 30, 2);
    expect(holdSummary(session).bandReached).toBe(5);
  });

  it('does not credit a band tightened into but never held in', () => {
    const session = feed(feed(startHoldSession(), 0, 3), 30, 2);
    expect(session.band).toBe(10);
    expect(holdSummary(session).bandReached).toBe(15);
  });

  it('exposes the signed mean as leanCents', () => {
    const session = feed(feed(startHoldSession(), 6, 1), -2, 1);
    expect(holdSummary(session).leanCents).toBeCloseTo(2);
  });
});

describe('Sing or play hold grace', () => {
  const MS_PER_SECOND = 1000;
  const GRACE_STEP_MS = 10;
  const BELOW_GRACE_MS = 140;
  const ABOVE_GRACE_MS = 160;

  function away(
    session: HoldSession,
    cents: number | null,
    ms: number,
  ): HoldSession {
    let next = session;
    for (let elapsed = 0; elapsed < ms; elapsed += GRACE_STEP_MS) {
      next = accumulateHold(next, {
        centsFromPure: cents,
        dtSeconds: GRACE_STEP_MS / MS_PER_SECOND,
      });
    }
    return next;
  }

  const holding = feed(startHoldSession(), 0, 1.5);

  it('names the grace as 150 ms', () => {
    expect(HOLD_GRACE_MS).toBe(150);
  });

  it.each([
    ['out of band', 30],
    ['silent', null],
  ])('keeps the hold through a %s exit under the grace', (_, cents) => {
    const wobbled = away(holding, cents, BELOW_GRACE_MS);
    expect(wobbled.holdProgressSeconds).toBe(holding.holdProgressSeconds);
    expect(feed(wobbled, 0, 1.5).band).toBe(10);
  });

  it.each([
    ['out of band', 30],
    ['silent', null],
  ])('resets the hold after a %s exit past the grace', (_, cents) => {
    const left = away(holding, cents, ABOVE_GRACE_MS);
    expect(left.holdProgressSeconds).toBe(0);
    expect(feed(left, 0, 1.5).band).toBe(15);
  });

  it('does not count grace time toward the hold or the in-band time', () => {
    const wobbled = away(holding, 30, BELOW_GRACE_MS);
    expect(wobbled.holdProgressSeconds).toBeCloseTo(1.5);
    expect(wobbled.inBandSeconds).toBeCloseTo(1.5);
    expect(wobbled.sessionSeconds).toBeCloseTo(
      1.5 + BELOW_GRACE_MS / MS_PER_SECOND,
    );
  });

  it('gives every wobble a fresh grace once back in band', () => {
    let session = holding;
    for (let wobble = 0; wobble < 3; wobble += 1) {
      session = feed(away(session, 30, BELOW_GRACE_MS), 0, FRAME_SECONDS);
    }
    expect(session.holdProgressSeconds).toBeCloseTo(1.5 + 3 * FRAME_SECONDS);
  });

  it('counts the longest hold through a wobble under the grace', () => {
    const wobbled = feed(away(holding, 30, BELOW_GRACE_MS), 0, 1);
    expect(wobbled.longestHoldSeconds).toBeCloseTo(2.5);
    const left = feed(away(holding, 30, ABOVE_GRACE_MS), 0, 1);
    expect(left.longestHoldSeconds).toBeCloseTo(1.5);
  });

  it('resets when consecutive out-of-band frames add up past the grace', () => {
    const left = away(away(holding, 30, BELOW_GRACE_MS), null, GRACE_STEP_MS);
    expect(left.holdProgressSeconds).toBe(0);
  });
});

describe('Sing or play sample timing', () => {
  const inBand = startHoldSession();
  const started = feed(inBand, 0, 1);

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 0])(
    'ignores a sample with dt %s',
    (dtSeconds) => {
      expect(accumulateHold(started, { centsFromPure: 0, dtSeconds })).toBe(
        started,
      );
    },
  );

  it('clamps an overshooting sample to the time left', () => {
    const nearEnd = feed(startHoldSession({ limit: 2 }), 0, 119.5);
    const done = accumulateHold(nearEnd, { centsFromPure: 0, dtSeconds: 2 });
    expect(done.sessionSeconds).toBe(120);
    expect(done.inBandSeconds).toBe(120);
    expect(done.pitchedSeconds).toBe(120);
  });

  it('ends a 5 minute session at exactly 300 s', () => {
    const sample: PitchSample = { centsFromPure: 0, dtSeconds: 1 / 60 };
    let session = startHoldSession({ limit: 5 });
    for (let frame = 0; frame < 301 * 60; frame += 1) {
      session = accumulateHold(session, sample);
    }
    expect(isHoldSessionDone(session)).toBe(true);
    expect(session.sessionSeconds).toBe(300);
    expect(session.inBandSeconds).toBe(300);
  });
});
