import { describe, expect, it } from 'vitest';

import { HOST_API } from '../toolHost/hostApi.ts';
import { BUNDLE_RULES } from './bundleRules.ts';
import { manifestProblems, type ToolManifest } from './manifest.ts';

const SHA256_HEX_CHARS = 64;
const BYTECODE_BYTES = 100;
const HERMES_BYTECODE_VERSION = 96;
const PACKAGE_VERSION = '1.0.0';
const UNKNOWN_PERMISSION = 'bluetooth';

function manifest(capabilities: readonly string[]): ToolManifest {
  return {
    schema: BUNDLE_RULES.schemaVersion,
    id: 'sample',
    name: 'Sample',
    version: '1.2.3',
    icon: 'metronome',
    hostApi: { major: HOST_API.major, minMinor: 0 },
    host: { minVersionCode: 0, maxVersionCode: null, builtWith: '0.101.0' },
    runtime: {
      hermesBytecodeVersion: HERMES_BYTECODE_VERSION,
      reactNative: PACKAGE_VERSION,
      react: PACKAGE_VERSION,
      reanimated: PACKAGE_VERSION,
      worklets: PACKAGE_VERSION,
    },
    entry: BUNDLE_RULES.files.entry,
    files: [
      {
        path: BUNDLE_RULES.files.entry,
        sha256: '0'.repeat(SHA256_HEX_CHARS),
        size: BYTECODE_BYTES,
      },
    ],
    size: BYTECODE_BYTES,
    routes: [`${BUNDLE_RULES.routePrefix}sample`],
    capabilities,
  };
}

describe('the capabilities a manifest declares', () => {
  it('may name every permission this Kitbag knows', () => {
    expect(
      manifestProblems(manifest(BUNDLE_RULES.permissions), { signed: false }),
    ).toEqual([]);
  });

  it('may not name a permission this Kitbag does not know', () => {
    expect(
      manifestProblems(manifest(['mic', UNKNOWN_PERMISSION]), {
        signed: false,
      }),
    ).toEqual([`unknown permission ${UNKNOWN_PERMISSION} in capabilities`]);
  });
});
