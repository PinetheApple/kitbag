import { KEBAB_ID, TOOL_ID as ID } from '@kitbag/core-plugin-api';

import {
  ROUTE_PARAM_SEGMENT,
  TOOL_PERMISSIONS,
  TOOL_ROUTE_PREFIX,
} from '../toolHost/bundleContract.ts';
import { HOST_API } from '../toolHost/hostApi.ts';
import { RELEASE_SOURCE } from '../toolHost/releaseSource.ts';

const PATH_SEGMENT = '[A-Za-z0-9_-][A-Za-z0-9._-]*';
const ROUTE_SEGMENT = `(${PATH_SEGMENT}|${ROUTE_PARAM_SEGMENT})`;
const TOOL_ROLE = 'tools';
const REVOCATION_ROLE = 'revocation';
const STATUS = {
  current: 'current',
  next: 'next',
  retired: 'retired',
} as const;
const MIB = 1_048_576;
const MAX_INFLATED_MIB = 64;
const KIB = 1_024;
const STATUS_MAX_KIB = 32;
const INDEX_MAX_KIB = 128;
const ES256_DER_SIGNATURE_MAX_BYTES = 72;
const DAY_MS = 86_400_000;

export const BUNDLE_RULES = {
  schemaVersion: 1,
  signatureAlg: 'ES256',
  files: {
    manifest: 'manifest.json',
    manifestSig: 'manifest.sig',
    entry: 'bundle.hbc',
    assetsDir: 'assets',
    index: 'tools-index.json',
    indexSig: 'tools-index.json.sig',
    status: 'tools-status.json',
    statusSig: 'tools-status.json.sig',
    kbtExtension: '.kbt',
    keyPins: 'tool-keys.json',
  },
  patterns: {
    id: `^${ID}$`,
    keyId: `^${KEBAB_ID}$`,
    semver: '^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$',
    sha256: '^[0-9a-f]{64}$',
    filePath: `^(bundle\\.hbc|assets(/${PATH_SEGMENT})+)$`,
    route: `^${TOOL_ROUTE_PREFIX}${ID}(/${ROUTE_SEGMENT})*$`,
  },
  routePrefix: TOOL_ROUTE_PREFIX,
  hostApi: HOST_API,
  release: {
    host: RELEASE_SOURCE.host,
    repo: RELEASE_SOURCE.repo,
    downloadPath: 'releases/download',
    latestDownloadPath: 'releases/latest/download',
    tagPrefix: 'v',
  },
  hbc: {
    magic: 'c61fbc03c103191f',
    versionBytes: 4,
  },
  runtimeFields: {
    bytecodeVersion: 'hermesBytecodeVersion',
    packages: {
      reactNative: 'react-native',
      react: 'react',
      reanimated: 'react-native-reanimated',
      worklets: 'react-native-worklets',
    },
  },
  statusSchema: {
    version: 1,
    maxBytes: STATUS_MAX_KIB * KIB,
    sigMaxBytes: ES256_DER_SIGNATURE_MAX_BYTES,
    issuedAheadMaxMs: DAY_MS,
    issuedAt: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z$',
    fields: {
      schema: 'schema',
      issuedAt: 'issuedAt',
      signature: 'signature',
      revokedKeys: 'revokedKeys',
      revokedTools: 'revokedTools',
      disabledTools: 'disabledTools',
    },
    revokedToolFields: {
      id: 'id',
      version: 'version',
      manifestSha256: 'manifestSha256',
    },
  },
  pinFields: {
    schema: 'schema',
    keys: 'keys',
    keyId: 'keyId',
    role: 'role',
    status: 'status',
    spki: 'spkiBase64',
  },
  manifestFields: [
    'schema',
    'id',
    'name',
    'version',
    'icon',
    'summary',
    'hostApi',
    'host',
    'runtime',
    'entry',
    'files',
    'size',
    'routes',
    'homeTile',
    'capabilities',
    'requires',
    'changelog',
    'signature',
  ],
  permissions: TOOL_PERMISSIONS,
  limits: {
    nameMax: 40,
    summaryMax: 80,
    changelogMax: 500,
    labelMax: 40,
    inflatedMaxBytes: MAX_INFLATED_MIB * MIB,
    indexMaxBytes: INDEX_MAX_KIB * KIB,
    indexSigMaxBytes: ES256_DER_SIGNATURE_MAX_BYTES,
  },
  keys: {
    testPrefix: 'test-',
    toolRole: TOOL_ROLE,
    revocationRole: REVOCATION_ROLE,
    roles: [TOOL_ROLE, REVOCATION_ROLE],
    status: STATUS,
    statuses: [STATUS.current, STATUS.next, STATUS.retired],
    signingStatuses: [STATUS.current, STATUS.next],
    spkiBytes: 91,
  },
} as const;
