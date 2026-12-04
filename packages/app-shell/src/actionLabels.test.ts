import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const PACKAGES = join(import.meta.dirname, '..', '..');
const SOURCE_FILE = /\.tsx?$/;
const TEST_FILE = /\.test(-helper)?\.tsx?$/;
const LABELS = [
  'Back',
  'Cancel',
  'Close',
  'Delete',
  'Dismiss',
  'Done',
  'OK',
  'Remove',
  'Retry',
  'Save',
  'Try again',
  'Undo',
].join('|');
const LABEL_LITERAL = new RegExp(
  `['"\`](${LABELS})['"\`]|>\\s*(${LABELS})\\s*<`,
  'g',
);

const LABEL_DEFINITIONS: Readonly<Record<string, readonly string[]>> = {
  'core-design/src/actionLabels.ts': [
    'Back',
    'Cancel',
    'Close',
    'Delete',
    'Dismiss',
    'Done',
    'OK',
    'Remove',
    'Retry',
    'Save',
    'Try again',
    'Undo',
  ],
  'app-shell/src/practice/SessionRow.tsx': ['Delete'],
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
