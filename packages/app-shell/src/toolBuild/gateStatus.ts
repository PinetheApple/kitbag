import { readFileSync } from 'node:fs';

import { BUNDLE_RULES } from './bundleRules.ts';
import {
  isJsonObject,
  isText,
  isTextList,
  KEY_ID,
  signatureProblem,
} from './manifest.ts';
import { BuildError } from './paths.ts';
import { Problems } from './problems.ts';

const STATUS = BUNDLE_RULES.statusSchema;
const FIELD = STATUS.fields;
const BUILD = STATUS.revokedToolFields;
const ISSUED_AT = new RegExp(STATUS.issuedAt);
const ID = new RegExp(BUNDLE_RULES.patterns.id);
const SEMVER = new RegExp(BUNDLE_RULES.patterns.semver);
const SHA256 = new RegExp(BUNDLE_RULES.patterns.sha256);
const MILLISECONDS = /\.\d{3}Z$/;

export interface RevokedToolBuild {
  readonly id: string;
  readonly version: string;
  readonly manifestSha256: string;
}

export interface ToolStatusFile {
  readonly file: string;
  readonly signerKeyId: string;
  readonly issuedAtMs: number;
  readonly revokedKeys: ReadonlySet<string>;
  readonly revokedTools: readonly RevokedToolBuild[];
}

function isUtcSecond(value: unknown): boolean {
  if (!isText(value, ISSUED_AT)) return false;
  const time = Date.parse(value);
  return (
    !Number.isNaN(time) &&
    new Date(time).toISOString().replace(MILLISECONDS, 'Z') === value
  );
}

function isRevokedTool(value: unknown): value is RevokedToolBuild {
  return (
    isJsonObject(value) &&
    isText(value[BUILD.id], ID) &&
    isText(value[BUILD.version], SEMVER) &&
    isText(value[BUILD.manifestSha256], SHA256)
  );
}

function parse(file: string): unknown {
  const bytes = readFileSync(file);
  if (bytes.length > STATUS.maxBytes) {
    throw new BuildError(
      `${file} is larger than ${String(STATUS.maxBytes)} bytes`,
    );
  }
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    throw new BuildError(`${file} is not JSON`);
  }
}

export function readToolStatus(file: string): ToolStatusFile {
  const status = parse(file);
  if (!isJsonObject(status) || status[FIELD.schema] !== STATUS.version) {
    throw new BuildError(
      `${file} is not a schema ${String(STATUS.version)} status file`,
    );
  }
  const problems = new Problems();
  const revokedKeys = status[FIELD.revokedKeys];
  const revokedTools = status[FIELD.revokedTools];
  const signatureIssue = signatureProblem(status[FIELD.signature]);
  if (signatureIssue !== undefined) problems.add(signatureIssue);
  problems.check(
    isUtcSecond(status[FIELD.issuedAt]),
    `${FIELD.issuedAt} is not a UTC time to the second`,
  );
  problems.check(
    isTextList(revokedKeys, KEY_ID),
    `${FIELD.revokedKeys} is not a list of key ids`,
  );
  problems.check(
    Array.isArray(revokedTools) && revokedTools.every(isRevokedTool),
    `${FIELD.revokedTools} is not a list of { ${Object.values(BUILD).join(', ')} }`,
  );
  problems.check(
    isTextList(status[FIELD.disabledTools], ID),
    `${FIELD.disabledTools} is not a list of tool ids`,
  );
  if (problems.list.length > 0) {
    throw new BuildError(`${file}: ${problems.list.join('; ')}`);
  }
  return {
    file,
    signerKeyId: (status[FIELD.signature] as { keyId: string }).keyId,
    issuedAtMs: Date.parse(status[FIELD.issuedAt] as string),
    revokedKeys: new Set(revokedKeys as string[]),
    revokedTools: revokedTools as RevokedToolBuild[],
  };
}

export function checkIssuedAt(
  status: ToolStatusFile,
  nowMs: number,
  problems: Problems,
): void {
  problems.check(
    status.issuedAtMs <= nowMs + STATUS.issuedAheadMaxMs,
    `${status.file}: ${FIELD.issuedAt} is more than ${String(STATUS.issuedAheadMaxMs)} ms ahead of now`,
  );
}

export function revokesBuild(
  status: ToolStatusFile,
  build: RevokedToolBuild,
): boolean {
  return status.revokedTools.some(
    (revoked) =>
      revoked.id === build.id &&
      revoked.version === build.version &&
      revoked.manifestSha256 === build.manifestSha256,
  );
}
