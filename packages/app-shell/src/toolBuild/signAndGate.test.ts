import { copyFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { HOST_API } from '../toolHost/hostApi';
import { BUNDLE_RULES } from './bundleRules';
import type { ToolIndex, ToolManifest } from './manifest';
import { sha256 } from './signature';
import {
  ASSET,
  buildTool,
  copyTree,
  EXIT_NO_KEY,
  EXIT_OK,
  EXIT_REJECTED,
  FIXTURE,
  flipByte,
  HOST_VERSION,
  HOST_VERSION_CODE,
  makeScratch,
  opensslSign,
  OTHER_HOST_VERSION,
  OWNER_PINS,
  readManifest,
  REVOKED_TOOL_FIELD,
  run,
  scratchDir,
  STATUS_FIELD,
  testKey,
  toolStatus,
  TWO_SCRIPT_TIMEOUT_MS,
  type Run,
  type TestKey,
} from './testSupport';
import { writeIndex } from './toolSet';
import { readZip, writeZip, type ZipEntry } from './zip';

const scratch = makeScratch('kbt-sign-');
const keysDir = scratchDir(scratch, 'keys');

interface Pin {
  readonly key: TestKey;
  readonly role: string;
  readonly status?: string;
  readonly keyId?: string;
}

function pinFile(name: string, pins: readonly Pin[]): string {
  const file = path.join(scratchDir(scratch, 'pins'), name);
  const keys = pins.map(({ key, role, status, keyId }) => ({
    keyId: keyId ?? key.keyId,
    role,
    ...(status === undefined ? {} : { status }),
    spkiBase64: key.spkiBase64,
  }));
  writeFileSync(file, JSON.stringify({ schema: 1, keys }));
  return file;
}

function sign(dir: string, key: TestKey): Run {
  return run('sign-tools.sh', [
    '--key',
    key.key,
    '--key-id',
    key.keyId,
    '--host-version',
    HOST_VERSION,
    dir,
  ]);
}

function gate(dir: string, keys: string, ...extra: string[]): Run {
  return run('tools-gate.sh', [
    '--keys',
    keys,
    '--host-version',
    HOST_VERSION,
    ...extra,
    dir,
  ]);
}

function statusFile(name: string, overrides: Record<string, unknown>): string {
  const file = path.join(scratchDir(scratch, 'status'), name);
  writeFileSync(file, JSON.stringify(toolStatus(overrides)));
  return file;
}

function readIndex(dir: string): ToolIndex {
  return JSON.parse(
    readFileSync(path.join(dir, 'tools-index.json'), 'utf8'),
  ) as ToolIndex;
}

function rewriteKbt(
  kbt: string,
  change: (entries: ZipEntry[]) => ZipEntry[],
): void {
  writeFileSync(kbt, writeZip(change(readZip(readFileSync(kbt)))));
}

function rewriteManifest(
  entries: ZipEntry[],
  change: (manifest: ToolManifest) => ToolManifest,
): ZipEntry[] {
  return entries.map((entry) => {
    if (entry.name !== 'manifest.json') return entry;
    const manifest = JSON.parse(entry.data.toString('utf8')) as ToolManifest;
    return {
      name: entry.name,
      data: Buffer.from(JSON.stringify(change(manifest))),
    };
  });
}

const tools = testKey(keysDir, 'test-tools-1');
const stranger = testKey(keysDir, 'test-tools-9');
const revocation = testKey(keysDir, 'test-revocation-1');
const p384 = testKey(keysDir, 'test-tools-p384', 'P-384');
const pins = pinFile('tool-keys.json', [
  { key: revocation, role: 'revocation' },
  { key: tools, role: 'tools', status: 'current' },
]);

let built = '';
let signed = '';

function copySet(from: string, name: string): string {
  return copyTree(from, path.join(scratch, name));
}

beforeAll(() => {
  built = scratchDir(scratch, 'built');
  const build = buildTool(built);
  expect(build.status, build.output).toBe(EXIT_OK);
  signed = copySet(built, 'signed');
  const signing = sign(signed, tools);
  expect(signing.status, signing.output).toBe(EXIT_OK);
}, TWO_SCRIPT_TIMEOUT_MS);

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe('sign-tools.sh', () => {
  it('signs every bundle and the index so the gate passes', () => {
    const result = gate(signed, pins);
    expect(result.status, result.output).toBe(EXIT_OK);
  });

  it('writes an index that names the bundle by its hashes', () => {
    const index = readIndex(signed);
    expect(index).toMatchObject({
      schema: 1,
      host: { versionName: HOST_VERSION, versionCode: HOST_VERSION_CODE },
      hostApi: HOST_API,
      signature: { alg: 'ES256', keyId: 'test-tools-1' },
    });
    expect(index.tools.map((t) => t.asset)).toEqual([ASSET]);
  });

  it('copies the unpacked size and requires from each manifest into the index', () => {
    const dir = copySet(built, 'requires');
    rewriteKbt(path.join(dir, ASSET), (entries) =>
      rewriteManifest(entries, (m) => ({ ...m, requires: ['chords'] })),
    );
    sign(dir, tools);
    const manifest = readManifest(readFileSync(path.join(dir, ASSET)));
    const index = readIndex(dir);
    expect(manifest.size).toBeGreaterThan(0);
    expect(index.tools[0]).toMatchObject({
      unpackedSize: manifest.size,
      requires: ['chords'],
    });
    expect(gate(dir, pins).status).toBe(EXIT_OK);
  });

  it('records whether each manifest adds a Home tile', () => {
    expect(readIndex(signed).tools[0]?.hasHomeTile).toBe(true);
    const dir = copySet(built, 'no-home-tile');
    rewriteKbt(path.join(dir, ASSET), (entries) =>
      rewriteManifest(
        entries,
        (m) =>
          Object.fromEntries(
            Object.entries(m).filter(([key]) => key !== 'homeTile'),
          ) as ToolManifest,
      ),
    );
    sign(dir, tools);
    expect(readIndex(dir).tools[0]?.hasHomeTile).toBe(false);
    expect(gate(dir, pins).status).toBe(EXIT_OK);
  });

  it('lists no requirements for a manifest that has none', () => {
    expect(readIndex(signed).tools[0]?.requires).toEqual([]);
  });

  it('stamps the key id into the signed manifest bytes', () => {
    const manifest = readManifest(readFileSync(path.join(signed, ASSET)));
    expect(manifest.signature).toEqual({ alg: 'ES256', keyId: 'test-tools-1' });
  });

  it('signs with a key given through the environment', () => {
    const dir = copySet(built, 'signed-env');
    const result = run('sign-tools.sh', ['--host-version', HOST_VERSION, dir], {
      TOOLS_SIGNING_KEY: readFileSync(tools.key).toString('base64'),
      TOOLS_SIGNING_KEY_ID: tools.keyId,
    });
    expect(result.status, result.output).toBe(EXIT_OK);
    expect(gate(dir, pins).status).toBe(EXIT_OK);
  });

  it('refuses to sign with no key', () => {
    const result = run(
      'sign-tools.sh',
      ['--host-version', HOST_VERSION, copySet(built, 'no-key')],
      {
        TOOLS_SIGNING_KEY: '',
        TOOLS_SIGNING_KEY_ID: '',
      },
    );
    expect(result.status).toBe(EXIT_NO_KEY);
  });

  it('refuses a key id that is not a key id', () => {
    const result = run('sign-tools.sh', [
      '--key',
      tools.key,
      '--key-id',
      'Tools 1',
      '--host-version',
      HOST_VERSION,
      copySet(built, 'bad-id'),
    ]);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain("key id 'Tools 1' is not a key id");
  });

  it('keeps the unsigned bundle untouched when signing fails', () => {
    const dir = copySet(built, 'bad-key');
    const bad = path.join(scratch, 'not-a-key.key');
    copyFileSync(path.join(FIXTURE, 'package.json'), bad);
    const before = readFileSync(path.join(dir, ASSET));
    const result = run('sign-tools.sh', [
      '--key',
      bad,
      '--key-id',
      'test-tools-1',
      '--host-version',
      HOST_VERSION,
      dir,
    ]);
    expect(result.status).toBe(EXIT_NO_KEY);
    expect(readFileSync(path.join(dir, ASSET)).equals(before)).toBe(true);
  });
});

describe('tools-gate.sh', () => {
  it('rejects a bundle with one byte changed', () => {
    const dir = copySet(signed, 'tampered-kbt');
    const kbt = path.join(dir, ASSET);
    writeFileSync(kbt, flipByte(readFileSync(kbt), 1));
    const result = gate(dir, pins);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain('kbtSha256');
  });

  it('rejects a manifest with one byte changed even when the index is re-signed', () => {
    const dir = copySet(signed, 'tampered-manifest');
    rewriteKbt(path.join(dir, ASSET), (entries) =>
      entries.map((e) =>
        e.name === 'manifest.json'
          ? {
              name: e.name,
              data: Buffer.from(
                e.data.toString('utf8').replace('"Sample"', '"Sampla"'),
              ),
            }
          : e,
      ),
    );
    const { input, output } = writeIndex(dir, tools.keyId, {
      versionName: HOST_VERSION,
      versionCode: HOST_VERSION_CODE,
    });
    opensslSign(tools.key, input, output);
    const result = gate(dir, pins);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain('manifest.sig does not verify');
  });

  it('rejects a signed manifest that lists a path escaping assets/', () => {
    const dir = copySet(built, 'zip-slip');
    const data = Buffer.from('{}');
    const slip = {
      path: 'assets/../x',
      sha256: sha256(data),
      size: data.length,
    };
    rewriteKbt(path.join(dir, ASSET), (entries) => [
      ...rewriteManifest(entries, (m) => ({
        ...m,
        files: [...m.files, slip],
        size: m.size + slip.size,
      })),
      { name: slip.path, data },
    ]);
    sign(dir, tools);
    const result = gate(dir, pins);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain('"path":"assets/../x"');
    expect(result.output).toContain('is malformed');
  });

  it('rejects a bytecode file that no longer matches its manifest hash', () => {
    const dir = copySet(built, 'tampered-hbc');
    rewriteKbt(path.join(dir, ASSET), (entries) =>
      entries.map((e) =>
        e.name === 'bundle.hbc'
          ? { name: e.name, data: Buffer.concat([e.data, Buffer.from([0])]) }
          : e,
      ),
    );
    sign(dir, tools);
    const result = gate(dir, pins);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain('bundle.hbc sha256 does not match');
  });

  it('rejects a bundle carrying a file its manifest does not list', () => {
    const dir = copySet(built, 'extra-entry');
    rewriteKbt(path.join(dir, ASSET), (entries) => [
      ...entries,
      { name: 'assets/extra.json', data: Buffer.from('{}') },
    ]);
    sign(dir, tools);
    const result = gate(dir, pins);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain(
      'assets/extra.json is not listed in the manifest',
    );
  });

  it('rejects a bundle carrying the same entry twice', () => {
    const dir = copySet(built, 'duplicate-entry');
    rewriteKbt(path.join(dir, ASSET), (entries) => [
      ...entries,
      ...entries.filter((e) => e.name === 'assets/notes.json'),
    ]);
    sign(dir, tools);
    const result = gate(dir, pins);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain('assets/notes.json appears twice');
  });

  it('rejects a set signed by a key that is not pinned', () => {
    const dir = copySet(built, 'stranger');
    sign(dir, stranger);
    const result = gate(dir, pins);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain(
      'signed by test-tools-9, which is not a pinned current or next tool key',
    );
  });

  it('rejects a set signed by the revocation key', () => {
    const dir = copySet(built, 'revocation-signed');
    sign(dir, revocation);
    expect(gate(dir, pins).status).toBe(EXIT_REJECTED);
  });

  it('rejects a set signed by a retired tool key', () => {
    const retired = pinFile('retired.json', [
      { key: tools, role: 'tools', status: 'retired' },
    ]);
    expect(gate(signed, retired).status).toBe(EXIT_REJECTED);
  });

  it('refuses a release whose pin file holds a test- key', () => {
    const result = gate(signed, pins, '--release');
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain('the pin file holds test-revocation-1');
  });

  it("blames only the test signer when a test-signed set is gated as a release against the owner's pins", () => {
    const result = gate(signed, OWNER_PINS, '--release');
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain(
      'tools-index.json is signed by test-tools-1, which is not a pinned current or next tool key',
    );
    expect(result.output).toContain('a release is signed by no test- key');
  });

  it('rejects an index whose host version is not this release', () => {
    const result = run('tools-gate.sh', [
      '--keys',
      pins,
      '--host-version',
      OTHER_HOST_VERSION,
      signed,
    ]);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain(`not ${OTHER_HOST_VERSION}`);
  });

  it.each([
    ['unpackedSize', 'index unpackedSize differs from the manifest size'],
    ['requires', 'index requires differ from the manifest'],
    ['hasHomeTile', 'index hasHomeTile differs from the manifest'],
  ] as const)(
    'rejects a re-signed index entry missing %s',
    (field, message) => {
      const dir = copySet(signed, `no-${field}`);
      const file = path.join(dir, 'tools-index.json');
      const index = readIndex(dir);
      const stripped = index.tools.map((entry) =>
        Object.fromEntries(
          Object.entries(entry).filter(([key]) => key !== field),
        ),
      );
      writeFileSync(file, JSON.stringify({ ...index, tools: stripped }));
      opensslSign(tools.key, file, path.join(dir, 'tools-index.json.sig'));
      const result = gate(dir, pins);
      expect(result.status).toBe(EXIT_REJECTED);
      expect(result.output).toContain(message);
    },
  );

  function resignedAtSize(name: string, bytes: number): string {
    const dir = copySet(signed, name);
    const file = path.join(dir, 'tools-index.json');
    const index = readIndex(dir);
    const unpadded = Buffer.byteLength(
      JSON.stringify({ ...index, padding: '' }),
    );
    const padding = 'x'.repeat(bytes - unpadded);
    writeFileSync(file, JSON.stringify({ ...index, padding }));
    opensslSign(tools.key, file, path.join(dir, 'tools-index.json.sig'));
    return dir;
  }

  it('passes a re-signed index of exactly the size an installed Kitbag reads', () => {
    const { indexMaxBytes } = BUNDLE_RULES.limits;
    const result = gate(resignedAtSize('max-index', indexMaxBytes), pins);
    expect(result.status, result.output).toBe(EXIT_OK);
  });

  it('rejects a re-signed index one byte over the size an installed Kitbag reads', () => {
    const { indexMaxBytes } = BUNDLE_RULES.limits;
    const result = gate(resignedAtSize('big-index', indexMaxBytes + 1), pins);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain(`larger than ${String(indexMaxBytes)}`);
  });

  it('rejects a set with no index', () => {
    const dir = copySet(signed, 'no-index');
    rmSync(path.join(dir, 'tools-index.json'));
    expect(gate(dir, pins).status).toBe(EXIT_REJECTED);
  });
});

describe('tools-gate.sh pin file', () => {
  const current = { key: tools, role: 'tools', status: 'current' } as const;
  it.each([
    [
      'a key id pinned twice',
      [
        current,
        { key: stranger, role: 'tools', status: 'next', keyId: 'test-tools-1' },
      ],
      'pin test-tools-1: keyId is pinned twice',
    ],
    [
      'a tool key with no status',
      [current, { key: stranger, role: 'tools' }],
      'pin test-tools-9: a tool key needs a status',
    ],
    [
      'a revocation key with a status',
      [current, { key: revocation, role: 'revocation', status: 'current' }],
      'pin test-revocation-1: only a tool key has a status',
    ],
    [
      'an unknown role',
      [current, { key: stranger, role: 'owner', status: 'next' }],
      'pin test-tools-9: role must be one of',
    ],
    [
      'a key that is not P-256',
      [current, { key: p384, role: 'tools', status: 'next' }],
      'pin test-tools-p384: spkiBase64 is not a P-256',
    ],
    [
      'a malformed key id',
      [
        current,
        { key: stranger, role: 'tools', status: 'next', keyId: 'Tools 9' },
      ],
      'pin Tools 9: keyId is not a key id',
    ],
  ] as const)('rejects %s', (_name, entries, message) => {
    const file = pinFile(
      `${message.slice(4, 20).replace(/\W/g, '_')}.json`,
      entries,
    );
    const result = gate(signed, file);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain(message);
  });
});

describe('tools-gate.sh status file', () => {
  const indexKey = stranger;
  const twoKeys = pinFile('two-keys.json', [
    { key: revocation, role: 'revocation' },
    { key: tools, role: 'tools', status: 'current' },
    { key: indexKey, role: 'tools', status: 'next' },
  ]);
  let split = '';

  beforeAll(() => {
    split = copySet(signed, 'split-signers');
    const { input, output } = writeIndex(split, indexKey.keyId, {
      versionName: HOST_VERSION,
      versionCode: HOST_VERSION_CODE,
    });
    opensslSign(indexKey.key, input, output);
  });

  function gateWithStatus(revokedKeys: readonly string[]): Run {
    const status = statusFile(`${revokedKeys.join('_') || 'none'}.json`, {
      [STATUS_FIELD.revokedKeys]: revokedKeys,
    });
    return gate(split, twoKeys, '--status', status);
  }

  function gateRevokingBuild(name: string, manifestSha256: string): Run {
    const [entry] = readIndex(split).tools;
    const build = {
      [REVOKED_TOOL_FIELD.id]: entry?.id,
      [REVOKED_TOOL_FIELD.version]: entry?.version,
      [REVOKED_TOOL_FIELD.manifestSha256]: manifestSha256,
    };
    const status = statusFile(name, { [STATUS_FIELD.revokedTools]: [build] });
    return gate(split, twoKeys, '--status', status);
  }

  it('rejects a set whose index lists a build the status file revokes', () => {
    const sha = readIndex(split).tools[0]?.manifestSha256 ?? '';
    const result = gateRevokingBuild('revoked-build.json', sha);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain(`${ASSET} is a build `);
  });

  it('passes a set when the status file revokes another build of the same version', () => {
    const result = gateRevokingBuild('other-build.json', '0'.repeat(64));
    expect(result.status, result.output).toBe(EXIT_OK);
  });

  it('passes a set whose signers the status file does not revoke', () => {
    const result = gateWithStatus(['test-tools-7']);
    expect(result.status, result.output).toBe(EXIT_OK);
  });

  it('rejects a manifest signed by a key the status file revokes', () => {
    const result = gateWithStatus([tools.keyId]);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain(
      `${ASSET}: manifest.sig is signed by test-tools-1, which`,
    );
    expect(result.output).not.toContain('tools-index.json is signed by');
  });

  it('rejects an index signed by a key the status file revokes', () => {
    const result = gateWithStatus([indexKey.keyId]);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain(
      'tools-index.json is signed by test-tools-9, which',
    );
    expect(result.output).not.toContain('manifest.sig is signed by');
  });

  it('refuses a malformed status file before checking the set', () => {
    const file = statusFile('bad-keys.json', {
      [STATUS_FIELD.revokedKeys]: ['Tools 1'],
    });
    const result = gate(split, twoKeys, '--status', file);
    expect(result.status).toBe(EXIT_REJECTED);
    expect(result.output).toContain('revokedKeys is not a list of key ids');
  });
});
