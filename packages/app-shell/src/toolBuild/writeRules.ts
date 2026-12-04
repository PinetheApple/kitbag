import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { BUNDLE_RULES } from './bundleRules.ts';
import { compiledToolOutputs } from './compiledToolLists.ts';
import { hostRuntime } from './hermes.ts';
import { APP_SHELL_DIR, MONOREPO_DIR } from './paths.ts';

const EXIT_STALE = 1;

function rendered(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

const OUTPUTS: readonly (readonly [string, string, string])[] = [
  [
    path.join(APP_SHELL_DIR, 'tool-bundle-rules.json'),
    rendered(BUNDLE_RULES),
    'bundleRules.ts',
  ],
  [
    path.join(APP_SHELL_DIR, 'tool-host-runtime.json'),
    rendered(hostRuntime()),
    'the installed runtime packages and hermesc',
  ],
  ...compiledToolOutputs(
    path.join(MONOREPO_DIR, 'packages'),
    path.join(APP_SHELL_DIR, 'src'),
  ).map(({ file, content }) => [file, content, 'the tool packages'] as const),
];

if (process.argv.includes('--check')) {
  for (const [file, expected, source] of OUTPUTS) {
    const current = existsSync(file) ? readFileSync(file, 'utf8') : '';
    if (current !== expected) {
      console.error(
        `stale: ${file} does not match ${source}. Run: pnpm --filter @kitbag/app-shell generate`,
      );
      process.exitCode = EXIT_STALE;
    }
  }
} else {
  for (const [file, expected] of OUTPUTS) {
    writeFileSync(file, expected);
    console.log(`wrote ${file}`);
  }
}
