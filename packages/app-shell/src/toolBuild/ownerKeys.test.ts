import { describe, expect, it } from 'vitest';

import { BUNDLE_RULES } from './bundleRules';
import { checkReleasePins, readKeys } from './gateKeys';
import { Problems } from './problems';
import { OWNER_PINS } from './testSupport';

const { revocationRole, toolRole, status } = BUNDLE_RULES.keys;

const EXPECTED = [
  { keyId: 'revocation-1', role: revocationRole },
  { keyId: 'tools-1', role: toolRole, status: status.current },
  { keyId: 'tools-2', role: toolRole, status: status.next },
];

function ownerKeys() {
  const problems = new Problems();
  const keys = readKeys(OWNER_PINS, problems);
  return { keys, problems: problems.list };
}

describe("the owner's github pin file", () => {
  it('parses with the gate with no problems', () => {
    expect(ownerKeys().problems).toEqual([]);
  });

  it('pins exactly the revocation key and the current and next tool keys', () => {
    expect(ownerKeys().keys).toMatchObject(EXPECTED);
  });

  it('passes the release pin check', () => {
    const problems = new Problems();
    checkReleasePins(ownerKeys().keys, problems);
    expect(problems.list).toEqual([]);
  });
});
