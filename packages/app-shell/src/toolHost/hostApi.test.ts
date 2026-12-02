import { describe, expect, it } from 'vitest';

import { HOST_API, hostApiFits } from './hostApi.ts';

const TONE_MINOR = 3;
const OLDEST_MINOR = 0;
const PUBLISHED_MINORS = [OLDEST_MINOR, 1, 2, TONE_MINOR];

describe('host API', () => {
  it('is 1.3, the tone, tuner and A4 slices', () => {
    expect(HOST_API).toEqual({ major: 1, minor: TONE_MINOR });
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
