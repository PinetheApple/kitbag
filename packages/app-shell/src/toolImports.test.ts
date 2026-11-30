import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = import.meta.dirname;
const SOURCE_FILE = /\.tsx?$/;
const TEST_FILE = /\.test(-helper)?\.tsx?$/;
const ROUTE_TREE = 'app/';
const TOOL_IMPORT =
  /\b(?:from|import)\s*\(?\s*['"]@kitbag\/tool-|\brequire\(\s*['"]@kitbag\/tool-/;

const TOOL_IMPORTERS: readonly string[] = [
  'compiledTools.ts',
  'runtime/transportRuntime.ts',
  'toolManifests.ts',
];

function shellSources(): readonly string[] {
  return readdirSync(SRC, { recursive: true })
    .map((entry) => String(entry).split(sep).join('/'))
    .filter(
      (file) =>
        SOURCE_FILE.test(file) &&
        !TEST_FILE.test(file) &&
        !file.startsWith(ROUTE_TREE),
    );
}

describe('tool imports', () => {
  it('reach app-shell only through the route tree and the listed assembly files', () => {
    const importers = shellSources().filter((file) =>
      TOOL_IMPORT.test(readFileSync(join(SRC, file), 'utf8')),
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
});
