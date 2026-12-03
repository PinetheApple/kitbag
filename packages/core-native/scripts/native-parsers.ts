import type {
  EnumMember,
  FixedOutputRoute,
  RangeBound,
  StringConstant,
  TunerField,
  TunerFields,
} from './native-types.ts';

function fail(what: string): never {
  throw new Error(
    `native-constants: could not extract ${what} from the engine source. ` +
      `The header layout changed; update the parser rather than the generated ` +
      `output (SPEC §13.7 — one owner per constant).`,
  );
}

/** `#define NAME <int>` from a C header. */
export function parseDefineInt(header: string, name: string): number {
  const match = new RegExp(`#define\\s+${name}\\s+(-?\\d+)\\b`).exec(header);
  if (match === null) fail(`#define ${name}`);
  return Number(match[1]);
}

/** `#define NAME <number>`; the value may be `(-1)` or fractional. */
export function parseDefineNumber(header: string, name: string): number {
  const match = new RegExp(
    `#define\\s+${name}\\s+(?:\\((-?\\d+(?:\\.\\d+)?)\\)|(-?\\d+(?:\\.\\d+)?))(?![\\w.])`,
  ).exec(header);
  if (match === null) fail(`#define ${name}`);
  return Number(match[1] ?? match[2]);
}

/** `static constexpr int NAME = <int>|kOther;`; kOther resolves in `source`. */
export function parseConstexprInt(
  source: string,
  name: string,
  seen: readonly string[] = [],
): number {
  if (seen.includes(name)) fail(`constexpr int ${name} (alias cycle)`);
  const match = new RegExp(
    `static\\s+constexpr\\s+int\\s+${name}\\s*=\\s*(-?\\d+|k\\w+)\\s*;`,
  ).exec(source);
  if (match === null) fail(`constexpr int ${name}`);
  const value = match[1] ?? '';
  return /^-?\d+$/.test(value)
    ? Number(value)
    : parseConstexprInt(source, value, [...seen, name]);
}

/** `static|inline constexpr double NAME = <number>;` from a C++ header. */
export function parseConstexprDouble(source: string, name: string): number {
  const match = new RegExp(
    `(?:static|inline)\\s+constexpr\\s+double\\s+${name}\\s*=\\s*(-?\\d+(?:\\.\\d+)?)\\s*;`,
  ).exec(source);
  if (match === null) fail(`constexpr double ${name}`);
  return Number(match[1]);
}

export function parseConstexprFloat(source: string, name: string): number {
  const match = new RegExp(
    `(?:static|inline)\\s+constexpr\\s+float\\s+${name}\\s*=\\s*(-?\\d+(?:\\.\\d+)?)f\\s*;`,
  ).exec(source);
  if (match === null) fail(`constexpr float ${name}`);
  return Number(match[1]);
}

/** `static constexpr int NAME[] = {a, kB, ...};`; named members resolve in `source`. */
export function parseConstexprIntArray(source: string, name: string): number[] {
  const match = new RegExp(
    `static\\s+constexpr\\s+int\\s+${name}\\s*\\[[^\\]]*\\]\\s*=\\s*\\{([^}]*)\\}`,
  ).exec(source);
  if (match === null) fail(`constexpr int ${name}[]`);
  const values = (match[1] ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  if (values.length === 0) fail(`integer members of ${name}[]`);
  return values.map((v) => {
    if (/^-?\d+$/.test(v)) return Number(v);
    const named = new RegExp(
      `static\\s+constexpr\\s+int\\s+${v}\\s*=\\s*(-?\\d+)\\s*;`,
    ).exec(source);
    if (named === null) fail(`integer member ${v} of ${name}[]`);
    return Number(named[1]);
  });
}

function defineList(header: string, name: string): string[] {
  const match = new RegExp(`#define\\s+${name}\\s+\\{([^}]*)\\}`).exec(header);
  if (match === null) fail(`#define ${name} {...}`);
  return (match[1] ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

/** `#define NAME {1, 2, ...}`. */
export function parseDefineIntList(header: string, name: string): number[] {
  const entries = defineList(header, name);
  if (entries.length === 0 || !entries.every((e) => /^-?\d+$/.test(e))) {
    fail(`the integers of ${name}`);
  }
  return entries.map(Number);
}

/** `#define NAME {0, 1, ...}` read as flags; any other value throws. */
export function parseDefineFlagList(header: string, name: string): boolean[] {
  const values = parseDefineIntList(header, name);
  if (!values.every((v) => v === 0 || v === 1))
    fail(`the 0/1 flags of ${name}`);
  return values.map((v) => v === 1);
}

/** `#define NAME {A, B, ...}`, each entry a member of `members`, as its value. */
export function parseDefineEnumList(
  header: string,
  name: string,
  members: readonly EnumMember[],
): number[] {
  const entries = defineList(header, name);
  if (entries.length === 0) fail(`the members of ${name}`);
  return entries.map((entry) => {
    const member = members.find((m) => m.name === entry);
    if (member === undefined) fail(`member ${entry} of ${name}`);
    return member.value;
  });
}

/** `#define NAME {"a", "b", ...}`. */
export function parseDefineStringList(header: string, name: string): string[] {
  const strings = defineList(header, name).flatMap((e) => {
    const value = /^"([^"]*)"$/.exec(e)?.[1];
    return value === undefined ? [] : [value];
  });
  if (
    strings.length === 0 ||
    strings.length !== defineList(header, name).length
  ) {
    fail(`the strings of ${name}`);
  }
  return strings;
}

/** Every `#define PREFIX<NAME> <int>`, in declaration order. */
export function parseDefineGroup(header: string, prefix: string): EnumMember[] {
  const pattern = new RegExp(
    `#define\\s+(${prefix}[A-Z0-9_]+)\\s+(-?\\d+)\\b`,
    'g',
  );
  const members = [...header.matchAll(pattern)].map((m) => ({
    name: m[1] ?? '',
    value: Number(m[2]),
  }));
  if (members.length === 0) fail(`#define ${prefix}*`);
  return members;
}

/** `items`, required to hold as many entries as `#define countName` says. */
export function parseCounted<T>(
  header: string,
  countName: string,
  items: T[],
): T[] {
  const count = parseDefineInt(header, countName);
  if (items.length !== count) {
    fail(
      `${String(count)} entries to match ${countName}, found ${String(items.length)}`,
    );
  }
  return items;
}

/** Members of `typedef enum NAME { A = 0, B = 1, ... }`, in declaration order. */
export function parseEnum(source: string, enumName: string): EnumMember[] {
  const block = new RegExp(`enum\\s+${enumName}\\s*\\{([^}]*)\\}`).exec(source);
  if (block === null) fail(`enum ${enumName}`);
  const body = block[1] ?? '';
  const members: EnumMember[] = [];
  const memberRe = /([A-Z_][A-Z0-9_]*)\s*=\s*(-?\d+)/g;
  let m: RegExpExecArray | null = memberRe.exec(body);
  while (m !== null) {
    members.push({ name: m[1] ?? '', value: Number(m[2]) });
    m = memberRe.exec(body);
  }
  if (members.length === 0) fail(`members of enum ${enumName}`);
  return members;
}

// `marker` must uniquely precede the `[min, max]` or `[min, max)` bracket on the
// same line, so the parser anchors to the intended comment.
export function parseRangeAfter(source: string, marker: string): RangeBound {
  const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(
    `${escaped}[^\\[]*\\[\\s*(-?\\d+)\\s*,\\s*(-?\\d+)\\s*([\\])])`,
  ).exec(source);
  if (match === null) fail(`range after "${marker}"`);
  const [, minStr, maxStr, closeStr] = match;
  return {
    min: Number(minStr),
    max: Number(maxStr),
    maxExclusive: closeStr === ')',
  };
}

/** ±`name` (a constexpr double in `source`), required to match the range `doc` states after `marker`. */
export function parseDocumentedSymmetricBound(
  source: string,
  name: string,
  doc: string,
  marker: string,
): RangeBound {
  const max = parseConstexprDouble(source, name);
  const documented = parseRangeAfter(doc, marker);
  if (
    documented.min !== -max ||
    documented.max !== max ||
    documented.maxExclusive
  ) {
    throw new Error(
      `native-constants: the range after "${marker}" is ` +
        `[${String(documented.min)}, ${String(documented.max)}] but ${name} is ` +
        `${String(max)}; update the doc comment to match the constant.`,
    );
  }
  return { min: -max, max, maxExclusive: false };
}

// The engine has no ABI string table for sound names; the owner is the trailing
// comment on each kSounds row in metronome_render.cpp.
export function parseSoundNames(
  metronomeRender: string,
  metronomeHeader: string,
): string[] {
  const expectedCount = parseConstexprInt(metronomeHeader, 'kSoundCount');
  const table =
    /constexpr\s+SoundPreset\s+kSounds\[[^\]]*\]\s*=\s*\{([\s\S]*?)\};/.exec(
      metronomeRender,
    );
  if (table === null) fail('the kSounds preset table');
  const body = table[1] ?? '';
  const names: string[] = [];
  const rowRe = /\}\s*,\s*\/\/\s*([a-z0-9-]+)/g;
  let m: RegExpExecArray | null = rowRe.exec(body);
  while (m !== null) {
    names.push(m[1] ?? '');
    m = rowRe.exec(body);
  }
  if (names.length !== expectedCount) {
    fail(
      `${String(expectedCount)} sound names to match kSoundCount, found ` +
        `${String(names.length)} (${names.join(', ')})`,
    );
  }
  return names;
}

interface TunerRow {
  offset: number;
  lastBit: number;
  signed: boolean;
  scale: number;
}

// Signedness and scale come from the same doc-comment table, so the decode in
// src/host/snapshot.ts cannot drift from Tuner::PackSnapshot.
export function parseTunerFields(apiHeader: string): TunerFields {
  const rowRe = /bits\s+(\d+)-(\d+)\s+(u?int16)\s+([^\n]*)/g;
  const rows: TunerRow[] = [];
  let m: RegExpExecArray | null = rowRe.exec(apiHeader);
  while (m !== null) {
    const [, offsetStr, lastBitStr, typeStr, rest] = m;
    const scaleMatch = /x(\d+)/.exec(rest ?? '');
    rows.push({
      offset: Number(offsetStr),
      lastBit: Number(lastBitStr),
      signed: typeStr === 'int16',
      scale: scaleMatch === null ? 1 : Number(scaleMatch[1]),
    });
    m = rowRe.exec(apiHeader);
  }
  const [note, cents, confidence] = rows;
  if (note === undefined || cents === undefined || confidence === undefined) {
    fail('the three kb_tuner_snapshot bit-layout rows');
  }
  const toField = (r: TunerRow): TunerField => ({
    offset: r.offset,
    width: r.lastBit - r.offset + 1,
    signed: r.signed,
    scale: r.scale,
  });
  return {
    note: toField(note),
    cents: toField(cents),
    confidence: toField(confidence),
  };
}

const WIRE_KIND = /val\s+wire:\s*String\s+get\(\)\s*=\s*name\.lowercase\(\)/;
const FAMILY_ENTRY =
  /\b[A-Z_]+\(\s*"([a-z0-9-]+)",\s*RouteKind\.([A-Z]+),\s*Keying\.([A-Z]+),/g;

export function parseFixedOutputRoutes(
  outputRoutes: string,
): FixedOutputRoute[] {
  if (!WIRE_KIND.test(outputRoutes))
    fail('RouteKind.wire as the lowercased name');
  const block = /enum\s+class\s+Family\b([\s\S]*?)companion\s+object/.exec(
    outputRoutes,
  );
  if (block === null) fail('the Family enum in OutputRoutes.kt');
  const routes: FixedOutputRoute[] = [];
  for (const [, id, kind, keying] of (block[1] ?? '').matchAll(FAMILY_ENTRY))
    if (keying === 'FIXED')
      routes.push({ id: id ?? '', kind: (kind ?? '').toLowerCase() });
  if (routes.length === 0) fail('Family entries keyed FIXED');
  return routes;
}

const C_STRING = String.raw`inline\s+constexpr\s+const\s+char\*\s+`;
const C_STRING_VALUE = String.raw`\s*=\s*"([^"]*)"\s*;`;

export function parseCStringConstants(
  source: string,
  prefix: string,
): StringConstant[] {
  const pattern = new RegExp(
    `${C_STRING}${prefix}(\\w+)${C_STRING_VALUE}`,
    'g',
  );
  const found = [...source.matchAll(pattern)].map((match) => ({
    name: match[1] ?? '',
    value: match[2] ?? '',
  }));
  if (found.length === 0) fail(`string constants ${prefix}*`);
  return found;
}

export function parseCString(source: string, name: string): string {
  const match = new RegExp(`${C_STRING}${name}${C_STRING_VALUE}`).exec(source);
  if (match?.[1] === undefined) fail(`string constant ${name}`);
  return match[1];
}

const KOTLIN_ENTRY = /^[A-Z][A-Z0-9_]*$/;

function pascalCase(entry: string): string {
  return entry
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}

export function parseKotlinCodeEnum(
  source: string,
  enumName: string,
  prefixName: string,
): StringConstant[] {
  const body = new RegExp(`enum class ${enumName}\\s*\\{([^;}]*);`).exec(
    source,
  )?.[1];
  const prefix = new RegExp(`const val ${prefixName} = "([^"]+)"`).exec(
    source,
  )?.[1];
  if (body === undefined || prefix === undefined) {
    fail(`enum class ${enumName} with ${prefixName}`);
  }
  const entries = body
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
  if (entries.length === 0 || !entries.every((e) => KOTLIN_ENTRY.test(e))) {
    fail(`the entries of enum class ${enumName}`);
  }
  return entries.map((entry) => ({
    name: pascalCase(entry),
    value: prefix + entry,
  }));
}
