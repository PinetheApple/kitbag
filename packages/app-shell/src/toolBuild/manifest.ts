import type { HostApiVersion } from '@kitbag/core-plugin-api';

import type { HostApiNeed } from '../toolHost/hostApi.ts';
import { BUNDLE_RULES } from './bundleRules.ts';
import { Problems } from './problems.ts';

const { files, patterns, limits, keys } = BUNDLE_RULES;

export const SCHEMA_VERSION = BUNDLE_RULES.schemaVersion;
export const SIGNATURE_ALG = BUNDLE_RULES.signatureAlg;
export const BUNDLE_ENTRY = files.entry;
export const ASSETS_DIR = files.assetsDir;
export const MANIFEST_FILE = files.manifest;
export const MANIFEST_SIG_FILE = files.manifestSig;
export const INDEX_FILE = files.index;
export const INDEX_SIG_FILE = files.indexSig;
export const KBT_EXTENSION = files.kbtExtension;
export const TEST_KEY_PREFIX = keys.testPrefix;
export const KEY_ID = new RegExp(patterns.keyId);

const ID = new RegExp(patterns.id);
const SEMVER = new RegExp(patterns.semver);
const SHA256 = new RegExp(patterns.sha256);
const FILE_PATH = new RegExp(patterns.filePath);
const ROUTE = new RegExp(patterns.route);
const ROUTE_PREFIX = BUNDLE_RULES.routePrefix;
const { runtimeFields } = BUNDLE_RULES;
const {
  nameMax: NAME_MAX,
  summaryMax: SUMMARY_MAX,
  changelogMax: CHANGELOG_MAX,
  labelMax: LABEL_MAX,
} = limits;

export interface ManifestFile {
  readonly path: string;
  readonly sha256: string;
  readonly size: number;
}

export interface ToolSignature {
  readonly alg: typeof SIGNATURE_ALG;
  readonly keyId: string;
}

export interface RuntimePins {
  readonly hermesBytecodeVersion: number;
  readonly reactNative: string;
  readonly react: string;
  readonly reanimated: string;
  readonly worklets: string;
}

export interface ToolMetadata {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly summary?: string;
  readonly routes: readonly string[];
  readonly homeTile?: { readonly label: string; readonly route: string };
  readonly capabilities: readonly string[];
  readonly requires?: readonly string[];
  readonly changelog?: string;
}

export interface ToolManifest extends ToolMetadata {
  readonly schema: typeof SCHEMA_VERSION;
  readonly version: string;
  readonly hostApi: HostApiNeed;
  readonly host: {
    readonly minVersionCode: number;
    readonly maxVersionCode: number | null;
    readonly builtWith: string;
  };
  readonly runtime: RuntimePins;
  readonly entry: typeof BUNDLE_ENTRY;
  readonly files: readonly ManifestFile[];
  readonly size: number;
  readonly signature?: ToolSignature;
}

export interface ToolIndexEntry {
  readonly id: string;
  readonly version: string;
  readonly name: string;
  readonly icon: string;
  readonly summary?: string;
  readonly asset: string;
  readonly size: number;
  readonly unpackedSize: number;
  readonly requires: readonly string[];
  readonly kbtSha256: string;
  readonly manifestSha256: string;
  readonly capabilities: readonly string[];
  readonly hasHomeTile: boolean;
  readonly changelog?: string;
}

export interface ToolIndex {
  readonly schema: typeof SCHEMA_VERSION;
  readonly host: { readonly versionName: string; readonly versionCode: number };
  readonly hostApi: HostApiVersion;
  readonly signature: ToolSignature;
  readonly tools: readonly ToolIndexEntry[];
}

export interface PinnedKey {
  readonly keyId: string;
  readonly role: (typeof keys.roles)[number];
  readonly status?: (typeof keys.statuses)[number];
  readonly spkiBase64: string;
}

export interface ToolKeys {
  readonly schema: typeof SCHEMA_VERSION;
  readonly keys: readonly PinnedKey[];
}

const MANIFEST_KEYS = new Set<string>(BUNDLE_RULES.manifestFields);
const PERMISSIONS = new Set<string>(BUNDLE_RULES.permissions);

type Json = Readonly<Record<string, unknown>>;

export function kbtAssetName(id: string, version: string): string {
  return `tool-${id}-${version}${KBT_EXTENSION}`;
}

export function isJsonObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInt(value: unknown, min = Number.MIN_SAFE_INTEGER): value is number {
  return Number.isSafeInteger(value) && (value as number) >= min;
}

export function isText(
  value: unknown,
  pattern?: RegExp,
  max?: number,
): value is string {
  return (
    typeof value === 'string' &&
    (pattern === undefined || pattern.test(value)) &&
    (max === undefined || value.length <= max)
  );
}

export function isTextList(
  value: unknown,
  pattern?: RegExp,
): value is string[] {
  return Array.isArray(value) && value.every((item) => isText(item, pattern));
}

function optional(
  value: unknown,
  check: (present: unknown) => boolean,
): boolean {
  return value === undefined || check(value);
}

function isManifestFile(file: unknown): file is ManifestFile {
  return (
    isJsonObject(file) &&
    isText(file.path, FILE_PATH) &&
    isText(file.sha256, SHA256) &&
    isInt(file.size, 0)
  );
}

function checkFiles(files: unknown, problems: Problems): number | undefined {
  if (
    !problems.check(
      Array.isArray(files) && files.length > 0,
      'files must list at least one file',
    )
  ) {
    return undefined;
  }
  const entries = files as unknown[];
  const paths = new Set<string>();
  let total = 0;
  for (const file of entries) {
    if (!isManifestFile(file)) {
      problems.add(`files entry ${JSON.stringify(file)} is malformed`);
      continue;
    }
    const { path, size } = file;
    problems.check(!paths.has(path), `files lists ${path} twice`);
    paths.add(path);
    total += size;
  }
  problems.check(paths.has(BUNDLE_ENTRY), `files must list ${BUNDLE_ENTRY}`);
  return total;
}

function checkRoutes(m: Json, problems: Problems): void {
  const prefix = `${ROUTE_PREFIX}${String(m.id)}`;
  const routes = m.routes;
  if (
    !problems.check(
      isTextList(routes, ROUTE) && routes.length > 0,
      `routes must hold at least one ${ROUTE_PREFIX} route`,
    )
  ) {
    return;
  }
  for (const route of routes as string[]) {
    problems.check(
      route === prefix || route.startsWith(`${prefix}/`),
      `route ${route} is outside ${prefix}`,
    );
  }
  const tile = m.homeTile;
  if (tile === undefined) return;
  problems.check(
    isJsonObject(tile) &&
      isText(tile.label, undefined, LABEL_MAX) &&
      (routes as unknown[]).includes(tile.route),
    'homeTile needs a label and a route from routes',
  );
}

function checkCapabilities(capabilities: unknown, problems: Problems): void {
  if (!isTextList(capabilities)) {
    problems.add('capabilities must be a list of names');
    return;
  }
  for (const name of capabilities)
    problems.check(
      PERMISSIONS.has(name),
      `unknown permission ${name} in capabilities`,
    );
}

function checkIdentity(m: Json, problems: Problems): void {
  problems.check(
    m.schema === SCHEMA_VERSION,
    `schema must be ${String(SCHEMA_VERSION)}`,
  );
  problems.check(
    isText(m.id, ID),
    `id ${JSON.stringify(m.id)} is not a tool id`,
  );
  problems.check(
    isText(m.name, undefined, NAME_MAX),
    `name must be text of at most ${String(NAME_MAX)}`,
  );
  problems.check(
    isText(m.version, SEMVER),
    `version ${JSON.stringify(m.version)} is not semver`,
  );
  problems.check(isText(m.icon), 'icon must be text');
  problems.check(
    optional(m.summary, (s) => isText(s, undefined, SUMMARY_MAX)),
    'summary is too long',
  );
  problems.check(
    optional(m.changelog, (c) => isText(c, undefined, CHANGELOG_MAX)),
    'changelog is too long',
  );
  checkCapabilities(m.capabilities, problems);
  problems.check(
    optional(
      m.requires,
      (r) =>
        isTextList(r, ID) &&
        new Set(r).size === r.length &&
        !r.includes(String(m.id)),
    ),
    'requires must list other tool ids once each',
  );
}

function checkCompatibility(m: Json, problems: Problems): void {
  const { hostApi, host, runtime } = m;
  problems.check(
    isJsonObject(hostApi) &&
      isInt(hostApi.major, 0) &&
      isInt(hostApi.minMinor, 0),
    'hostApi needs integer major and minMinor',
  );
  problems.check(
    isJsonObject(host) &&
      isInt(host.minVersionCode, 0) &&
      (host.maxVersionCode === null || isInt(host.maxVersionCode, 0)) &&
      isText(host.builtWith, SEMVER),
    'host needs minVersionCode, maxVersionCode and builtWith',
  );
  problems.check(
    isJsonObject(runtime) &&
      isInt(runtime[runtimeFields.bytecodeVersion], 0) &&
      Object.keys(runtimeFields.packages).every((field) =>
        isText(runtime[field]),
      ),
    'runtime needs the bytecode version and the React Native, React, Reanimated and worklets versions',
  );
}

export function signatureProblem(signature: unknown): string | undefined {
  const ok =
    isJsonObject(signature) &&
    signature.alg === SIGNATURE_ALG &&
    isText(signature.keyId, KEY_ID);
  return ok ? undefined : `signature must be { alg: ${SIGNATURE_ALG}, keyId }`;
}

export function manifestProblems(
  value: unknown,
  { signed }: { readonly signed: boolean },
): string[] {
  const problems = new Problems();
  if (!problems.check(isJsonObject(value), 'manifest is not a JSON object'))
    return problems.list;
  const m = value as Json;
  for (const key of Object.keys(m))
    problems.check(MANIFEST_KEYS.has(key), `unknown manifest field ${key}`);
  checkIdentity(m, problems);
  checkCompatibility(m, problems);
  checkRoutes(m, problems);
  problems.check(m.entry === BUNDLE_ENTRY, `entry must be ${BUNDLE_ENTRY}`);
  const total = checkFiles(m.files, problems);
  problems.check(
    total === undefined || m.size === total,
    'size is not the sum of files[].size',
  );
  if (signed) {
    const problem = signatureProblem(m.signature);
    if (problem !== undefined) problems.add(problem);
  } else {
    problems.check(
      m.signature === undefined,
      'an unsigned manifest carries no signature',
    );
  }
  return problems.list;
}
