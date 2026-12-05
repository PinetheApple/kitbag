import { describe, expect, it } from 'vitest';

import { HOST_API, hostApiFits } from './hostApi.ts';

const OLDEST_MINOR = 0;
const LISTENING_MINOR = 1;
const METRONOME_MINOR = 2;
const TONE_MINOR = 3;
const TOOL_DATA_MINOR = 4;
const INSTRUMENT_MINOR = 5;
const SCREEN_MINOR = 6;
const OUTPUT_ROUTE_MINOR = 7;
const PRACTICE_MINOR = 8;
const PRACTICE_DETAIL_MINOR = 9;
const NAVIGATION_MINOR = 10;
const PUBLISHED_MINORS = [
  OLDEST_MINOR,
  LISTENING_MINOR,
  METRONOME_MINOR,
  TONE_MINOR,
  TOOL_DATA_MINOR,
  INSTRUMENT_MINOR,
  SCREEN_MINOR,
  OUTPUT_ROUTE_MINOR,
  PRACTICE_MINOR,
  PRACTICE_DETAIL_MINOR,
  NAVIGATION_MINOR,
];

describe('host API', () => {
  it('is 1.10, tool navigation', () => {
    expect(HOST_API).toEqual({ major: 1, minor: NAVIGATION_MINOR });
  });

  it.each(PUBLISHED_MINORS)('loads a tool built against 1.%i', (minMinor) => {
    expect(hostApiFits({ major: HOST_API.major, minMinor }, HOST_API)).toBe(
      true,
    );
  });

  it('refuses a tool that needs a newer minor', () => {
    expect(
      hostApiFits(
        { major: HOST_API.major, minMinor: HOST_API.minor + 1 },
        HOST_API,
      ),
    ).toBe(false);
  });

  it('refuses a tool built for another major', () => {
    expect(
      hostApiFits(
        { major: HOST_API.major + 1, minMinor: OLDEST_MINOR },
        HOST_API,
      ),
    ).toBe(false);
  });
});
