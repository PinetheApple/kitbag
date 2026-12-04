import { describe, expect, it } from 'vitest';

import { openBackupDatabase, seed, unwrap } from './backup.test-helper';
import { TONE_INSTRUMENT_KEY } from './tone-instrument-preference';

const SAVED_INSTRUMENT = '6';

describe('the shared tone instrument in a backup', () => {
  it('comes back after a restore into an empty database', async () => {
    const source = openBackupDatabase();
    await seed(source);
    await source.preferences.set(TONE_INSTRUMENT_KEY, SAVED_INSTRUMENT);
    const target = openBackupDatabase();
    const plan = unwrap(await target.backup.plan(await source.backup.export()));
    expect((await target.backup.apply(plan)).ok).toBe(true);
    expect(target.preferences.get(TONE_INSTRUMENT_KEY)).toBe(SAVED_INSTRUMENT);
  });
});
