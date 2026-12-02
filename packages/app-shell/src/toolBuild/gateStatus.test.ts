import { rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { BUNDLE_RULES } from './bundleRules';
import { readToolStatus } from './gateStatus';
import { BuildError, MONOREPO_DIR } from './paths';
import {
  makeScratch,
  REVOKED_TOOL_FIELD,
  STATUS_FIELD,
  toolStatus,
} from './testSupport';

const scratch = makeScratch('kbt-status-');
const COMMITTED = path.join(MONOREPO_DIR, 'tools', 'status.json');
const { version, maxBytes } = BUNDLE_RULES.statusSchema;

const build = {
  [REVOKED_TOOL_FIELD.id]: 'sample',
  [REVOKED_TOOL_FIELD.version]: '1.2.3',
  [REVOKED_TOOL_FIELD.manifestSha256]: 'a'.repeat(64),
};

function written(name: string, content: string): string {
  const file = path.join(scratch, name);
  writeFileSync(file, content);
  return file;
}

function withStatus(name: string, overrides: Record<string, unknown>): string {
  return written(name, JSON.stringify(toolStatus(overrides)));
}

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe('readToolStatus', () => {
  it('reads the revoked keys and builds of a well-formed file', () => {
    const status = readToolStatus(
      withStatus('ok.json', {
        [STATUS_FIELD.revokedKeys]: ['test-tools-1'],
        [STATUS_FIELD.revokedTools]: [build],
        [STATUS_FIELD.disabledTools]: ['sample'],
      }),
    );
    expect([...status.revokedKeys]).toEqual(['test-tools-1']);
    expect(status.revokedTools).toEqual([build]);
  });

  it('reads the committed tools/status.json', () => {
    expect(() => readToolStatus(COMMITTED)).not.toThrow();
  });

  it('ignores a field it does not know, as the device does', () => {
    const file = withStatus('extra.json', { pausedRoutes: [] });
    expect(() => readToolStatus(file)).not.toThrow();
  });

  it.each([
    [
      'another schema',
      { [STATUS_FIELD.schema]: version + 1 },
      'is not a schema',
    ],
    ['no schema', { [STATUS_FIELD.schema]: undefined }, 'is not a schema'],
    [
      'a date with no time',
      { [STATUS_FIELD.issuedAt]: '2026-11-30' },
      'issuedAt',
    ],
    [
      'month 13',
      { [STATUS_FIELD.issuedAt]: '2026-13-01T00:00:00Z' },
      'issuedAt',
    ],
    [
      '30 February',
      { [STATUS_FIELD.issuedAt]: '2026-02-30T00:00:00Z' },
      'issuedAt',
    ],
    [
      'an offset',
      { [STATUS_FIELD.issuedAt]: '2026-11-30T00:00:00+05:30' },
      'issuedAt',
    ],
    [
      'milliseconds',
      { [STATUS_FIELD.issuedAt]: '2026-11-30T00:00:00.000Z' },
      'issuedAt',
    ],
    [
      'no signature',
      { [STATUS_FIELD.signature]: undefined },
      'signature must be',
    ],
    [
      'another algorithm',
      {
        [STATUS_FIELD.signature]: { alg: 'RS256', keyId: 'test-revocation-1' },
      },
      'signature must be',
    ],
    [
      'a signer that is not a key id',
      {
        [STATUS_FIELD.signature]: {
          alg: BUNDLE_RULES.signatureAlg,
          keyId: 'Not A Key',
        },
      },
      'signature must be',
    ],
    [
      'a revoked key that is not a key id',
      { [STATUS_FIELD.revokedKeys]: ['Tools 1'] },
      'revokedKeys',
    ],
    [
      'no revokedKeys list',
      { [STATUS_FIELD.revokedKeys]: undefined },
      'revokedKeys',
    ],
    [
      'a revoked build with no hash',
      {
        [STATUS_FIELD.revokedTools]: [
          { ...build, [REVOKED_TOOL_FIELD.manifestSha256]: undefined },
        ],
      },
      'revokedTools',
    ],
    [
      'a revoked build with a bad version',
      {
        [STATUS_FIELD.revokedTools]: [
          { ...build, [REVOKED_TOOL_FIELD.version]: '1.2' },
        ],
      },
      'revokedTools',
    ],
    [
      'a disabled tool that is not an id',
      { [STATUS_FIELD.disabledTools]: [3] },
      'disabledTools',
    ],
  ])('refuses %s', (name, overrides, problem) => {
    const file = withStatus(`${name.replaceAll(' ', '-')}.json`, overrides);
    expect(() => readToolStatus(file)).toThrow(BuildError);
    expect(() => readToolStatus(file)).toThrow(problem);
  });

  it('refuses a file over the size cap', () => {
    const file = withStatus('big.json', { padding: 'x'.repeat(maxBytes) });
    expect(() => readToolStatus(file)).toThrow(
      `larger than ${String(maxBytes)} bytes`,
    );
  });

  it('refuses text that is not JSON', () => {
    expect(() => readToolStatus(written('broken.json', '{'))).toThrow(
      'is not JSON',
    );
  });

  it('refuses JSON that is not an object', () => {
    expect(() => readToolStatus(written('list.json', '[]'))).toThrow(
      'is not a schema',
    );
  });
});
