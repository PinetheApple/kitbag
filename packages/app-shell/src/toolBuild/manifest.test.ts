import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { HOST_API } from '../toolHost/hostApi.ts';
import { BUNDLE_RULES } from './bundleRules.ts';
import {
  isJsonObject,
  manifestProblems,
  type ToolManifest,
  type ToolMetadata,
} from './manifest.ts';
import { APP_SHELL_DIR, MONOREPO_DIR } from './paths.ts';
import { HOST_VERSION } from './testSupport.ts';

const SHA256_HEX_CHARS = 64;
const BYTECODE_BYTES = 100;
const HERMES_BYTECODE_VERSION = 96;
const PACKAGE_VERSION = '1.0.0';
const UNKNOWN_PERMISSION = 'bluetooth';

const TOOL_PACKAGE_DIRS = [
  path.join(MONOREPO_DIR, 'packages'),
  path.join(APP_SHELL_DIR, 'src/toolBuild/fixtures'),
];

function manifest(tool: Partial<ToolMetadata>): ToolManifest {
  return {
    schema: BUNDLE_RULES.schemaVersion,
    id: 'sample',
    name: 'Sample',
    version: '1.2.3',
    icon: 'metronome',
    hostApi: { major: HOST_API.major, minMinor: 0 },
    host: { minVersionCode: 0, maxVersionCode: null, builtWith: HOST_VERSION },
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
    capabilities: [],
    ...tool,
  };
}

function inRepoTools(): Record<string, Partial<ToolMetadata>> {
  const tools: Record<string, Partial<ToolMetadata>> = {};
  for (const dir of TOOL_PACKAGE_DIRS) {
    for (const name of readdirSync(dir)) {
      const file = path.join(dir, name, 'package.json');
      if (!existsSync(file)) continue;
      const pkg: unknown = JSON.parse(readFileSync(file, 'utf8'));
      const kitbag = isJsonObject(pkg) ? pkg.kitbag : undefined;
      if (isJsonObject(kitbag) && isJsonObject(kitbag.tool))
        tools[path.relative(MONOREPO_DIR, file)] = kitbag.tool;
    }
  }
  return tools;
}

describe('the capabilities a manifest declares', () => {
  it('may name every permission this Kitbag knows', () => {
    expect(
      manifestProblems(manifest({ capabilities: BUNDLE_RULES.permissions }), {
        signed: false,
      }),
    ).toEqual([]);
  });

  it('may not name a permission this Kitbag does not know', () => {
    expect(
      manifestProblems(
        manifest({ capabilities: ['mic', UNKNOWN_PERMISSION] }),
        {
          signed: false,
        },
      ),
    ).toEqual([`unknown permission ${UNKNOWN_PERMISSION} in capabilities`]);
  });

  it('in every tool package that declares a manifest name only known permissions', () => {
    const tools = inRepoTools();
    expect(
      Object.keys(tools),
      'no in-repo tool manifests found',
    ).not.toHaveLength(0);
    const problems = Object.fromEntries(
      Object.entries(tools).map(([file, tool]) => [
        file,
        manifestProblems(manifest(tool), { signed: false }),
      ]),
    );
    expect(problems).toEqual(
      Object.fromEntries(Object.keys(tools).map((file) => [file, []])),
    );
  });
});
