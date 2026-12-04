import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

import { BPM_SOURCE_CREDIT } from '@kitbag/core-state';

import { ATTRIBUTIONS, BPM_CREDITS } from './attributions.ts';

const THIRD_PARTY = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  '..',
  'native',
  'audio_core',
  'third_party',
);
const INSTRUMENTS = join(THIRD_PARTY, '..', 'assets', 'instruments');
const LICENCE_FILE = /^(UN)?LICEN[CS]E|^COPYING/i;
const NOTICE_NAME = /^LICEN[CS]E-(.+)\.md$/i;

const isFile = (path: string) => statSync(path).isFile();

// A single-header library carries its licence inside the header.
function vendoredLibraries(): string[] {
  const headers = readdirSync(THIRD_PARTY).filter((entry) =>
    isFile(join(THIRD_PARTY, entry)),
  );
  const licensed = readdirSync(THIRD_PARTY, { recursive: true })
    .map((entry) => join(THIRD_PARTY, String(entry)))
    .filter((path) => isFile(path) && LICENCE_FILE.test(basename(path)))
    .map((path) => relative(THIRD_PARTY, dirname(path)));
  return [...headers, ...licensed].sort();
}

describe('licence file names', () => {
  it.each([
    'LICENSE',
    'LICENCE.txt',
    'LICENSE-MIT',
    'COPYING',
    'COPYING.LESSER',
    'UNLICENSE',
  ])('recognises %s', (name) => {
    expect(LICENCE_FILE.test(name)).toBe(true);
  });

  it.each(['README.md', 'kiss_fft.h'])('ignores %s', (name) => {
    expect(LICENCE_FILE.test(name)).toBe(false);
  });
});

describe('attributions', () => {
  it('list every vendored native library and nothing that is not vendored', () => {
    expect(existsSync(THIRD_PARTY)).toBe(true);
    const listed = ATTRIBUTIONS.flatMap((a) =>
      a.vendoredAt === undefined ? [] : [a.vendoredAt],
    ).sort();
    expect(listed).toEqual(vendoredLibraries());
  });
});

describe('instrument recordings', () => {
  it('credit every licence notice shipped with them', () => {
    const files = readdirSync(INSTRUMENTS, { recursive: true }).map((entry) =>
      basename(String(entry)),
    );
    expect(files).toContain('manifest.json');
    const notices = files
      .map((name) => NOTICE_NAME.exec(name)?.[1])
      .filter((name) => name !== undefined);
    const named = ATTRIBUTIONS.map((a) => a.name);
    for (const notice of notices) expect(named).toContain(notice);
  });
});

describe('BPM credits', () => {
  it('credit every BPM data source with its link', () => {
    expect(BPM_CREDITS).toEqual([BPM_SOURCE_CREDIT.getsongbpm]);
  });
});
