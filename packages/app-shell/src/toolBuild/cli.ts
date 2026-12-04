import path from 'node:path';
import { parseArgs } from 'node:util';

import { downloadablePackages } from 'eslint-plugin-kitbag';

import { buildTool } from './buildTool.ts';
import { BuildError } from './paths.ts';
import { gateStatus, gateToolSet } from './gateIndex.ts';
import {
  sealBundles,
  stampManifests,
  writeIndex,
  type HostRelease,
  type SigningPair,
} from './toolSet.ts';

const EXIT_FAILED = 1;

const OPTIONS = {
  out: { type: 'string' },
  work: { type: 'string' },
  keys: { type: 'string' },
  status: { type: 'string' },
  'status-sig': { type: 'string' },
  'key-id': { type: 'string' },
  'host-version': { type: 'string' },
  'host-version-code': { type: 'string' },
  release: { type: 'boolean', default: false },
} as const;

type Values = ReturnType<
  typeof parseArgs<{ options: typeof OPTIONS; allowPositionals: true }>
>['values'];

function required(
  values: Values,
  name: Exclude<keyof typeof OPTIONS, 'release'>,
): string {
  const value = values[name];
  if (value === undefined || value === '')
    throw new BuildError(`--${name} is required`);
  return value;
}

function host(values: Values): HostRelease {
  return {
    versionName: required(values, 'host-version'),
    versionCode: Number(required(values, 'host-version-code')),
  };
}

function report(problems: readonly string[]): void {
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = EXIT_FAILED;
}

function printPairs(pairs: readonly SigningPair[]): void {
  for (const { input, output } of pairs) console.log(`${input}\t${output}`);
}

async function main(argv: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args: argv,
    options: OPTIONS,
    allowPositionals: true,
  });
  const [command, dir] = positionals;
  if (dir === undefined)
    throw new BuildError('usage: cli.ts <command> [options] <dir>');
  switch (command) {
    case 'build': {
      const { versionName, versionCode } = host(values);
      console.log(
        await buildTool({
          toolDir: dir,
          outDir: required(values, 'out'),
          hostVersion: versionName,
          hostVersionCode: versionCode,
        }),
      );
      return;
    }
    case 'stamp':
      printPairs(
        stampManifests(
          dir,
          required(values, 'key-id'),
          required(values, 'work'),
        ),
      );
      return;
    case 'seal':
      sealBundles(dir, required(values, 'work'));
      printPairs([writeIndex(dir, required(values, 'key-id'), host(values))]);
      return;
    case 'gate':
      report(
        gateToolSet({
          dir,
          keysFile: required(values, 'keys'),
          statusFile: required(values, 'status'),
          statusSigFile: values['status-sig'],
          host: host(values),
          release: values.release,
        }),
      );
      return;
    case 'status':
      report(
        gateStatus({
          keysFile: required(values, 'keys'),
          statusFile: dir,
          statusSigFile: required(values, 'status-sig'),
          release: values.release,
        }),
      );
      return;
    case 'downloadable':
      for (const name of downloadablePackages(dir))
        console.log(path.join(dir, name));
      return;
    default:
      throw new BuildError(`unknown command ${String(command)}`);
  }
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = EXIT_FAILED;
});
