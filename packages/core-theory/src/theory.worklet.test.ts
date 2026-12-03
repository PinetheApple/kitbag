import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { runInNewContext } from 'node:vm';

import { describe, expect, it } from 'vitest';

import * as theory from './theory.ts';

interface Babel {
  transformSync: (
    code: string,
    options: Record<string, unknown>,
  ) => { code: string } | null;
}

type Worklet = (this: { __closure: unknown[] }, ...args: unknown[]) => unknown;
type Call = (...args: unknown[]) => unknown;

const require = createRequire(import.meta.url);
const babel = require('@babel/core') as Babel;
const SOURCE = path.join(import.meta.dirname, 'theory.ts');

function compiledWorklet(name: string): Call {
  const output = babel.transformSync(readFileSync(SOURCE, 'utf8'), {
    filename: SOURCE,
    babelrc: false,
    configFile: false,
    presets: [require.resolve('@babel/preset-typescript')],
    plugins: [require.resolve('react-native-worklets/plugin')],
  })?.code;
  const code = new RegExp(
    `code: ("\\(function ${name}_(?:[^"\\\\]|\\\\.)*")`,
  ).exec(output ?? '')?.[1];
  const closure = new RegExp(`${name}\\.__closure = \\[([^\\]]*)\\]`).exec(
    output ?? '',
  )?.[1];
  if (code === undefined || closure === undefined) {
    throw new Error(`No worklet named ${name}`);
  }
  const values = closure
    .split(',')
    .map((entry) => (theory as Record<string, unknown>)[entry.trim()]);
  const worklet = runInNewContext(JSON.parse(code) as string) as Worklet;
  return (...args) => worklet.call({ __closure: values }, ...args);
}

describe('noteName on the UI thread', () => {
  it('names a note in the default spelling with no spelling passed', () => {
    expect(compiledWorklet('noteName')(63)).toBe('E♭4');
  });

  it('names a note in the spelling it is given', () => {
    expect(compiledWorklet('noteName')(63, theory.SHARP_NAMES)).toBe('D♯4');
  });
});
