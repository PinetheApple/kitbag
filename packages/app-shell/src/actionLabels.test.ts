import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as actionLabels from '@kitbag/core-design/src/actionLabels.ts';
import { describe, expect, it } from 'vitest';

const PACKAGES = join(import.meta.dirname, '..', '..');
const SOURCE_FILE = /\.tsx?$/;
const TEST_FILE = /\.test(-helper)?\.tsx?$/;
const LABELS = Object.values(actionLabels).sort();
const ALTERNATION = LABELS.join('|');
const LABEL_LITERAL = new RegExp(
  `['"\`](${ALTERNATION})['"\`]|>\\s*(${ALTERNATION})\\s*<`,
  'g',
);

const LABEL_DEFINITIONS: Readonly<Record<string, readonly string[]>> = {
  'app-shell/src/practice/SessionRow.tsx': ['Delete'],
  'core-design/src/actionLabels.ts': LABELS,
  'tool-intonation/src/screen/SingCards.tsx': ['Done'],
  'tool-stems/src/screen/ExportNotice.tsx': ['Done'],
};

function labelLiterals(): Record<string, readonly string[]> {
  const found: Record<string, readonly string[]> = {};
  for (const pkg of readdirSync(PACKAGES)) {
    const src = join(PACKAGES, pkg, 'src');
    if (!existsSync(src)) continue;
    for (const entry of readdirSync(src, { recursive: true })) {
      const file = join(src, String(entry));
      if (!SOURCE_FILE.test(file) || TEST_FILE.test(file)) continue;
      const labels = [...readFileSync(file, 'utf8').matchAll(LABEL_LITERAL)]
        .map((match) => match[1] ?? match[2] ?? '')
        .sort();
      if (labels.length > 0) found[relative(PACKAGES, file)] = labels;
    }
  }
  return found;
}

describe('action labels', () => {
  it('are spelled out only in core-design', () => {
    expect(labelLiterals()).toEqual(LABEL_DEFINITIONS);
  });
});
