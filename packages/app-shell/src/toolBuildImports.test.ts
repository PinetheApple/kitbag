import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = import.meta.dirname;
const TOOL_BUILD = 'toolBuild/';
const SOURCE_FILE = /\.tsx?$/;
const TEST_FILE = /\.test(-helper)?\.tsx?$/;
const IMPORT_OF_TOOL_BUILD =
  /\b(?:from|import|require)\s*\(?\s*['"](?:@\/|[./]+\/)(?:[\w.-]+\/)*toolBuild\//;

function runtimeSources(): readonly string[] {
  return readdirSync(SRC, { recursive: true })
    .map((entry) => String(entry).split(sep).join('/'))
    .filter(
      (file) =>
        SOURCE_FILE.test(file) &&
        !TEST_FILE.test(file) &&
        !file.startsWith(TOOL_BUILD),
    );
}

describe('toolBuild imports', () => {
  it('stay out of the app runtime sources', () => {
    const importers = runtimeSources().filter((file) =>
      IMPORT_OF_TOOL_BUILD.test(readFileSync(join(SRC, file), 'utf8')),
    );
    expect(importers).toEqual([]);
  });

  it('scans the settings screens and the tool host', () => {
    expect(runtimeSources()).toEqual(
      expect.arrayContaining([
        'settings/about.ts',
        'toolHost/releaseSource.ts',
      ]),
    );
  });
});
