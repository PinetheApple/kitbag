import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

interface Resolution {
  readonly type: string;
  readonly filePath?: string;
}
interface ResolutionContext {
  readonly originModulePath: string;
  readonly resolveRequest: ResolveRequest;
}
type ResolveRequest = (
  context: ResolutionContext,
  moduleName: string,
  platform: string,
) => Resolution;
interface MetroConfig {
  readonly resolver: { readonly resolveRequest: ResolveRequest };
}

const APP = join(import.meta.dirname, '..');
const APP_SRC = join(APP, 'src');
const CORE_NATIVE_SRC = join(APP, '..', 'core-native', 'src');
const DEBUG_CONFIG = './metro.config.js';
const GITHUB_CONFIG = './metro.github.config.js';
const FDROID_CONFIG = './metro.fdroid.config.js';
const DOWNLOAD_MODULES = ['toolInstaller', 'toolLoader'];
const TOOL_LISTS = ['compiledTools', 'toolManifests'];
const requireFromApp = createRequire(join(APP, 'package.json'));
const REACT_NATIVE = 'react-native';
const PLATFORM = 'android';
const GETTERS_MISSING_FROM_STAND_IN = ['AssetRegistry'];
const GETTER = /^\s*get (\w+)\(\)/gm;

const reactNativeIndex = requireFromApp.resolve(REACT_NATIVE);
const standInIndex = requireFromApp.resolve('react-native-css/components');
const expoAssetDir = dirname(requireFromApp.resolve('expo-asset/package.json'));

function getterNames(file: string): Set<string> {
  return new Set(
    Array.from(readFileSync(file, 'utf8').matchAll(GETTER)).flatMap(
      ([, name]) => (name ? [name] : []),
    ),
  );
}

function nodeResolve(
  context: ResolutionContext,
  moduleName: string,
): Resolution {
  return {
    type: 'sourceFile',
    filePath: requireFromApp.resolve(moduleName, {
      paths: [dirname(context.originModulePath)],
    }),
  };
}

function resolveReactNativeFrom(originModulePath: string): string | undefined {
  const config = requireFromApp('./metro.config.js') as MetroConfig;
  const context = { originModulePath, resolveRequest: nodeResolve };
  return config.resolver.resolveRequest(context, REACT_NATIVE, PLATFORM)
    .filePath;
}

function resolveIn(srcDir: string, configFile: string, moduleName: string) {
  const config = requireFromApp(configFile) as MetroConfig;
  const context = {
    originModulePath: join(srcDir, 'index.ts'),
    resolveRequest: nodeResolve,
  };
  return config.resolver.resolveRequest(context, moduleName, PLATFORM).filePath;
}

function resolveInCoreNative(configFile: string, moduleName: string) {
  return resolveIn(CORE_NATIVE_SRC, configFile, moduleName);
}

describe('react-native-css stand-in for react-native', () => {
  it('lacks only the AssetRegistry export of react-native', () => {
    const standIn = getterNames(standInIndex);
    const missing = [...getterNames(reactNativeIndex)].filter(
      (name) => !standIn.has(name),
    );

    expect(missing).toEqual(GETTERS_MISSING_FROM_STAND_IN);
  });
});

describe('metro resolver', () => {
  it('gives expo-asset the real react-native', () => {
    const origin = join(expoAssetDir, 'build', 'AssetSources.js');

    expect(resolveReactNativeFrom(origin)).toBe(reactNativeIndex);
  });

  it('gives app code the react-native-css stand-in', () => {
    const origin = join(APP, 'src', 'appBar.ts');

    expect(resolveReactNativeFrom(origin)).toBe(standInIndex);
  });
});

describe('fdroid metro resolver', () => {
  it.each(DOWNLOAD_MODULES)('gives the fdroid bundle the %s stub', (name) => {
    expect(resolveInCoreNative(FDROID_CONFIG, `./${name}.ts`)).toBe(
      join(CORE_NATIVE_SRC, `${name}.fdroid.ts`),
    );
  });

  it.each(DOWNLOAD_MODULES)('gives the github bundle the real %s', (name) => {
    expect(resolveInCoreNative(GITHUB_CONFIG, `./${name}.ts`)).toBe(
      join(CORE_NATIVE_SRC, `${name}.ts`),
    );
  });

  it('keeps a module that has no fdroid stub', () => {
    expect(resolveInCoreNative(FDROID_CONFIG, './distribution.ts')).toBe(
      join(CORE_NATIVE_SRC, 'distribution.ts'),
    );
  });

  it('keeps the react-native stand-in rules', () => {
    const origin = join(expoAssetDir, 'build', 'AssetSources.js');
    const config = requireFromApp(FDROID_CONFIG) as MetroConfig;
    const context = { originModulePath: origin, resolveRequest: nodeResolve };

    expect(
      config.resolver.resolveRequest(context, REACT_NATIVE, PLATFORM).filePath,
    ).toBe(reactNativeIndex);
  });
});

describe('compiled tool lists per build', () => {
  it.each(TOOL_LISTS)(
    'gives the github release bundle the github %s',
    (name) => {
      expect(resolveIn(APP_SRC, GITHUB_CONFIG, `./${name}.ts`)).toBe(
        join(APP_SRC, `${name}.github.ts`),
      );
    },
  );

  it.each([FDROID_CONFIG, DEBUG_CONFIG])(
    '%s compiles every tool in',
    (configFile) => {
      for (const name of TOOL_LISTS)
        expect(resolveIn(APP_SRC, configFile, `./${name}.ts`)).toBe(
          join(APP_SRC, `${name}.ts`),
        );
    },
  );

  it('keeps the fdroid stubs out of the github bundle', () => {
    expect(resolveInCoreNative(GITHUB_CONFIG, './toolInstaller.ts')).toBe(
      join(CORE_NATIVE_SRC, 'toolInstaller.ts'),
    );
  });
});

describe('fdroid metro resolver outside the workspace sources', () => {
  const vendored = mkdtempSync(join(APP, 'node_modules', 'fdroid-fixture-'));
  const module = join(vendored, 'index.js');
  writeFileSync(module, '');
  writeFileSync(join(vendored, 'index.fdroid.js'), '');

  afterAll(() => {
    rmSync(vendored, { recursive: true });
  });

  it('never swaps a node_modules file for its fdroid sibling', () => {
    const config = requireFromApp(FDROID_CONFIG) as MetroConfig;
    const context = {
      originModulePath: join(APP, 'src', 'appBar.ts'),
      resolveRequest: () => ({ type: 'sourceFile', filePath: module }),
    };

    expect(
      config.resolver.resolveRequest(context, 'vendored', PLATFORM).filePath,
    ).toBe(module);
  });
});
