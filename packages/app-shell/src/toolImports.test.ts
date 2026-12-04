import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = import.meta.dirname;
const PACKAGES = join(SRC, '..', '..');
const SOURCE_FILE = /\.tsx?$/;
const TEST_FILE = /\.test(-helper)?\.tsx?$/;
const ROUTE_TREE = 'app/';
const IMPORT_FROM_TOOL =
  /\b(?:from|import)\s*\(?\s*['"]@kitbag\/(tool-[a-z-]+)/;
const REQUIRE_OF_TOOL = /\brequire\(\s*['"]@kitbag\/(tool-[a-z-]+)/;
const IMPORT_FROM_TUNER_DIR =
  /\b(?:from|import)\s*\(?\s*['"](?:\.{1,2}\/)+tuner\//;
const CORE_STATE_SRC = join(PACKAGES, 'core-state', 'src');
const CORE_STATE_BARREL = 'index.ts';
const TOOL_IMPORT_PATTERNS = [IMPORT_FROM_TOOL, REQUIRE_OF_TOOL];

const TOOL_IMPORTERS: readonly string[] = [
  'compiledTools.github.ts',
  'compiledTools.ts',
  'compiledToolsAssembly.ts',
  'runtime/transportRuntime.ts',
  'toolManifests.github.ts',
  'toolManifests.ts',
];

const MOVED_CORE_STATE_DIRS: Readonly<Record<string, string>> = {
  mediaSessions: 'tool-sync',
  playAlong: 'tool-sync',
  stemDeck: 'tool-stems',
  tempoLadder: 'tool-sync',
  tuner: 'tool-tuner',
};

function filesUnder(root: string): readonly string[] {
  return readdirSync(root, { recursive: true })
    .map((entry) => String(entry).split(sep).join('/'))
    .filter((file) => SOURCE_FILE.test(file));
}

function sourcesUnder(root: string): readonly string[] {
  return filesUnder(root).filter((file) => !TEST_FILE.test(file));
}

function inMovedDir(file: string): boolean {
  const [dir = ''] = file.split('/');
  return Object.hasOwn(MOVED_CORE_STATE_DIRS, dir);
}

function shellSources(): readonly string[] {
  return sourcesUnder(SRC).filter((file) => !file.startsWith(ROUTE_TREE));
}

function importsATool(source: string): boolean {
  return TOOL_IMPORT_PATTERNS.some((pattern) => pattern.test(source));
}

function importedTools(source: string): readonly string[] {
  return TOOL_IMPORT_PATTERNS.flatMap((pattern) =>
    [...source.matchAll(new RegExp(pattern, 'g'))]
      .map((match) => match[1])
      .filter((tool) => tool !== undefined),
  );
}

function foreignToolImports(root: string, owner: string): readonly string[] {
  return sourcesUnder(root).flatMap((file) =>
    importedTools(readFileSync(join(root, file), 'utf8'))
      .filter((tool) => tool !== owner)
      .map((tool) => `${owner}: ${file} imports ${tool}`),
  );
}

function toolPackages(): readonly string[] {
  return readdirSync(PACKAGES).filter((name) => name.startsWith('tool-'));
}

describe('tool imports', () => {
  it('reach app-shell only through the route tree and the listed assembly files', () => {
    const importers = shellSources().filter((file) =>
      importsATool(readFileSync(join(SRC, file), 'utf8')),
    );
    expect(importers.sort()).toEqual(TOOL_IMPORTERS);
  });

  it('scans the listening UI and the Home screen', () => {
    const scanned = shellSources();
    expect(scanned).toContain('home/HomeScreen.tsx');
    expect(scanned.filter((file) => file.startsWith('listening/'))).not.toEqual(
      [],
    );
  });

  it("never reach a tool package or moved core-state directory from another tool's", () => {
    const fromPackages = toolPackages().flatMap((tool) =>
      foreignToolImports(join(PACKAGES, tool, 'src'), tool),
    );
    const fromMovedDirs = Object.entries(MOVED_CORE_STATE_DIRS).flatMap(
      ([dir, owner]) =>
        foreignToolImports(join(PACKAGES, 'core-state', 'src', dir), owner),
    );
    expect([...fromPackages, ...fromMovedDirs]).toEqual([]);
  });

  it('never reach core-state/tuner from a core-state directory that stays core', () => {
    const importers = filesUnder(CORE_STATE_SRC).filter(
      (file) =>
        file !== CORE_STATE_BARREL &&
        !inMovedDir(file) &&
        IMPORT_FROM_TUNER_DIR.test(
          readFileSync(join(CORE_STATE_SRC, file), 'utf8'),
        ),
    );
    expect(importers).toEqual([]);
  });

  it('scans every tool package', () => {
    expect(toolPackages()).toEqual(
      expect.arrayContaining([
        'tool-library',
        'tool-metronome',
        'tool-stems',
        'tool-sync',
        'tool-tuner',
      ]),
    );
  });
});
