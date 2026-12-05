import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { TOOL_ID } from '../home/toolRoutes.ts';
import {
  bridgedTools,
  parseToolBridge,
  unrecordedConversions,
  type ToolBridge,
} from './toolBridge.ts';

const WINDOW_DAYS = 180;
const FIRST_SHIP = '2027-01-10';
const LAST_SHIP = '2027-03-01';
const LAST_DAY_OPEN = '2027-08-27';
const FIRST_DAY_CLOSED = '2027-08-28';

function bridge(
  conversions: ToolBridge['conversions'],
  windowDays = WINDOW_DAYS,
): ToolBridge {
  return { windowDays, conversions };
}

function on(day: string): Date {
  return new Date(`${day}T12:00:00Z`);
}

const PART_SHIPPED = bridge([
  { toolId: 'tuner', shippedOn: FIRST_SHIP },
  { toolId: 'library' },
]);
const ALL_SHIPPED = bridge([
  { toolId: 'tuner', shippedOn: FIRST_SHIP },
  { toolId: 'library', shippedOn: LAST_SHIP },
]);

describe('bridgedTools', () => {
  it('bridges nothing before any conversion ships', () => {
    expect(
      bridgedTools(
        bridge([{ toolId: 'tuner' }, { toolId: 'library' }]),
        on(FIRST_SHIP),
      ),
    ).toEqual([]);
  });

  it('bridges each shipped conversion while others are still to come, however long ago it shipped', () => {
    expect(bridgedTools(PART_SHIPPED, on(FIRST_SHIP))).toEqual(['tuner']);
    expect(bridgedTools(PART_SHIPPED, on('2030-01-01'))).toEqual(['tuner']);
  });

  it('does not bridge a conversion recorded as shipping after today', () => {
    expect(bridgedTools(PART_SHIPPED, on('2027-01-09'))).toEqual([]);
  });

  it('bridges every conversion until the window has passed since the last one shipped', () => {
    expect(bridgedTools(ALL_SHIPPED, on(LAST_SHIP))).toEqual([
      'tuner',
      'library',
    ]);
    expect(bridgedTools(ALL_SHIPPED, on(LAST_DAY_OPEN))).toEqual([
      'tuner',
      'library',
    ]);
    expect(bridgedTools(ALL_SHIPPED, on(FIRST_DAY_CLOSED))).toEqual([]);
  });

  it('counts the window in UTC days, whatever the time of day', () => {
    expect(
      bridgedTools(ALL_SHIPPED, new Date(`${LAST_DAY_OPEN}T23:59:59Z`)),
    ).toHaveLength(2);
    expect(
      bridgedTools(ALL_SHIPPED, new Date(`${FIRST_DAY_CLOSED}T00:00:00Z`)),
    ).toEqual([]);
  });
});

describe('unrecordedConversions', () => {
  it('names a released tool whose conversion has no ship day or one after today', () => {
    const released = new Set(['tuner', 'library', 'chords']);

    expect(
      unrecordedConversions(PART_SHIPPED, on(FIRST_SHIP), released),
    ).toEqual(['library']);
    expect(
      unrecordedConversions(PART_SHIPPED, on('2027-01-09'), released),
    ).toEqual(['tuner', 'library']);
  });

  it('names nothing when every released conversion has shipped, window open or closed', () => {
    const released = new Set(['tuner', 'library']);

    expect(unrecordedConversions(ALL_SHIPPED, on(LAST_SHIP), released)).toEqual(
      [],
    );
    expect(
      unrecordedConversions(ALL_SHIPPED, on(FIRST_DAY_CLOSED), released),
    ).toEqual([]);
  });

  it('ignores conversions still compiled in', () => {
    expect(
      unrecordedConversions(PART_SHIPPED, on(FIRST_SHIP), new Set(['tuner'])),
    ).toEqual([]);
  });
});

describe('parseToolBridge', () => {
  it('reads a well-formed bridge', () => {
    expect(parseToolBridge(ALL_SHIPPED)).toEqual(ALL_SHIPPED);
  });

  it.each([
    ['no window', { conversions: [] }],
    ['a window that is not a whole number of days', bridge([], 1.5)],
    ['a window of no days', bridge([], 0)],
    ['no conversions list', { windowDays: WINDOW_DAYS }],
    ['a conversion with no tool id', bridge([{ toolId: '' }])],
    [
      'a tool converted twice',
      bridge([{ toolId: 'tuner' }, { toolId: 'tuner' }]),
    ],
    [
      'a ship date that is not a date',
      bridge([{ toolId: 'tuner', shippedOn: 'soon' }]),
    ],
    [
      'a ship date that is not a calendar day',
      bridge([{ toolId: 'tuner', shippedOn: '2027-02-30' }]),
    ],
  ])('refuses %s', (_, json) => {
    expect(() => parseToolBridge(json)).toThrow();
  });
});

describe('tool-bridge.json', () => {
  const shipped = parseToolBridge(
    JSON.parse(
      readFileSync(
        join(import.meta.dirname, '..', '..', 'tool-bridge.json'),
        'utf8',
      ),
    ),
  );

  it('names only ids in TOOL_ID', () => {
    const ids: readonly string[] = Object.values(TOOL_ID);
    for (const { toolId } of shipped.conversions) expect(ids).toContain(toolId);
  });

  it('bridges no tool yet', () => {
    expect(bridgedTools(shipped, new Date())).toEqual([]);
  });
});
