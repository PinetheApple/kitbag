import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

import { downloadablePackages } from 'eslint-plugin-kitbag';

import { compiledToolOutputs } from './compiledToolLists.ts';
import { APP_SHELL_DIR, MONOREPO_DIR } from './paths.ts';

const SRC = path.join(APP_SHELL_DIR, 'src');
const PACKAGES = path.join(MONOREPO_DIR, 'packages');
const ALL_TOOLS = 'compiledTools.ts';
const GITHUB_TOOLS = 'compiledTools.github.ts';
const ALL_MANIFESTS = 'toolManifests.ts';
const GITHUB_MANIFESTS = 'toolManifests.github.ts';
const GITHUB_FILES = [GITHUB_TOOLS, GITHUB_MANIFESTS];
const VALUE_IMPORT =
  /^import (?!type )[^;]*?from '@kitbag\/(tool-[a-z-]+)(?:\/manifest)?';$/gm;

interface FixturePackage {
  readonly dir: string;
  readonly downloadable?: boolean;
  readonly registers?: boolean;
  readonly manifest?: boolean;
}

const FIXTURES: readonly FixturePackage[] = [
  { dir: 'tool-alpha', registers: true, manifest: true },
  {
    dir: 'tool-beta-gamma',
    downloadable: true,
    registers: true,
    manifest: true,
  },
  { dir: 'tool-delta', manifest: true },
  { dir: 'tool-no-entries' },
  { dir: 'core-epsilon', registers: true, manifest: true },
];

function writePackage(root: string, fixture: FixturePackage): void {
  const dir = path.join(root, fixture.dir);
  mkdirSync(path.join(dir, 'src'), { recursive: true });
  const kitbag =
    fixture.downloadable === true ? { kitbag: { downloadable: true } } : {};
  writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ name: `@kitbag/${fixture.dir}`, ...kitbag }),
  );
  if (fixture.manifest === true)
    writeFileSync(path.join(dir, 'manifest.ts'), '');
  if (fixture.registers === true)
    writeFileSync(path.join(dir, 'src', 'register.tsx'), '');
}

function fixturePackages(): string {
  const root = mkdtempSync(path.join(tmpdir(), 'kitbag-tool-lists-'));
  for (const fixture of FIXTURES) writePackage(root, fixture);
  return root;
}

function rendered(packagesDir: string): ReadonlyMap<string, string> {
  return new Map(
    compiledToolOutputs(packagesDir, SRC).map(({ file, content }) => [
      path.basename(file),
      content,
    ]),
  );
}

function importedTools(source: string | undefined): readonly string[] {
  return [...(source ?? '').matchAll(VALUE_IMPORT)].flatMap(([, dir]) =>
    dir === undefined ? [] : [dir],
  );
}

const fixtureRoot = fixturePackages();
const fixture = rendered(fixtureRoot);

afterAll(() => {
  rmSync(fixtureRoot, { recursive: true });
});

describe('compiled tool lists', () => {
  it('writes an all-tools list and a github release list of each kind', () => {
    expect([...fixture.keys()].sort()).toEqual(
      [ALL_TOOLS, GITHUB_TOOLS, ALL_MANIFESTS, GITHUB_MANIFESTS].sort(),
    );
  });

  it('compiles every registering tool into the all-tools list', () => {
    expect(new Set(importedTools(fixture.get(ALL_TOOLS)))).toEqual(
      new Set(['tool-alpha', 'tool-beta-gamma']),
    );
  });

  it('leaves the downloadable tool out of the github release tools', () => {
    expect(new Set(importedTools(fixture.get(GITHUB_TOOLS)))).toEqual(
      new Set(['tool-alpha']),
    );
  });

  it('lists every tool manifest in the all-tools manifests', () => {
    expect(new Set(importedTools(fixture.get(ALL_MANIFESTS)))).toEqual(
      new Set(['tool-alpha', 'tool-beta-gamma', 'tool-delta']),
    );
  });

  it('leaves the downloadable manifest out of the github release manifests', () => {
    expect(new Set(importedTools(fixture.get(GITHUB_MANIFESTS)))).toEqual(
      new Set(['tool-alpha', 'tool-delta']),
    );
  });

  it('types a downloadable tool as absent-able, so callers handle the github build', () => {
    expect(fixture.get(ALL_TOOLS)).toMatch(/^ {2}betaGamma\?: /m);
    expect(fixture.get(ALL_TOOLS)).toMatch(/^ {2}alpha: /m);
    expect(fixture.get(ALL_MANIFESTS)).toMatch(/^ {2}betaGamma\?: /m);
    expect(fixture.get(ALL_MANIFESTS)).toMatch(/^ {2}delta: /m);
  });
});

describe('the committed tool lists', () => {
  const downloadable = downloadablePackages(PACKAGES);

  it('ships the Ear trainer as a download', () => {
    expect(downloadable).toContain('tool-ear-trainer');
  });

  it('match what the tool packages generate', () => {
    for (const { file, content } of compiledToolOutputs(PACKAGES, SRC))
      expect(readFileSync(file, 'utf8'), file).toBe(content);
  });

  it.each(GITHUB_FILES)('keep every downloadable tool out of %s', (name) => {
    const leaked = importedTools(
      readFileSync(path.join(SRC, name), 'utf8'),
    ).filter((dir) => downloadable.includes(dir));
    expect(leaked).toEqual([]);
  });
});
