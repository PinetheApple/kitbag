import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

const pkgRoot = join(import.meta.dirname, '..');
const repoRoot = join(pkgRoot, '..', '..');
const cppDir = join(pkgRoot, 'cpp');
const audioCore = join(repoRoot, 'native', 'audio_core');
const buildDir = join(pkgRoot, 'node_modules', '.cache', 'command-args-test');
const COMPILE_AND_RUN_TIMEOUT_MS = 120_000;

function compileAndRun(test: string): void {
  const binary = join(buildDir, test);
  mkdirSync(buildDir, { recursive: true });
  // gc-sections drops every command the test never calls, so only the ABI it stubs is linked.
  execFileSync('c++', [
    '-std=c++20',
    '-ffunction-sections',
    '-Wl,--gc-sections',
    `-I${cppDir}`,
    `-I${join(audioCore, 'include')}`,
    `-I${join(repoRoot, 'node_modules', 'react-native', 'ReactCommon', 'jsi')}`,
    join(cppDir, 'KitbagCommands.cpp'),
    join(cppDir, 'test', `${test}.cpp`),
    '-o',
    binary,
  ]);
  execFileSync(binary, { stdio: 'pipe' });
}

it(
  'the command layer refuses what a cast would corrupt',
  () => {
    expect(() => {
      compileAndRun('commandArgsTest');
    }).not.toThrow();
  },
  COMPILE_AND_RUN_TIMEOUT_MS,
);

it(
  'the tone commands start the device after the voice and undo a refused start',
  () => {
    expect(() => {
      compileAndRun('toneCommandTest');
    }).not.toThrow();
  },
  COMPILE_AND_RUN_TIMEOUT_MS,
);

it(
  'the command layer reports a start the device refuses and undoes it',
  () => {
    expect(() => {
      compileAndRun('commandStartTest');
    }).not.toThrow();
  },
  COMPILE_AND_RUN_TIMEOUT_MS,
);
