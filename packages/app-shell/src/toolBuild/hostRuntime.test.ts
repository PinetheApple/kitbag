import { readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, it } from 'vitest';

import { hostRuntime } from './hermes';
import { APP_SHELL_DIR } from './paths';

it('commits the runtime fingerprint this checkout builds tools against', () => {
  const committed: unknown = JSON.parse(
    readFileSync(path.join(APP_SHELL_DIR, 'tool-host-runtime.json'), 'utf8'),
  );

  expect(committed).toEqual(hostRuntime());
});
