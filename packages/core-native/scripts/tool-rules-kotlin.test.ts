import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  renderBakedToolStatusKotlin,
  renderToolHostRuntimeKotlin,
  renderToolRulesKotlin,
} from './tool-rules-kotlin.ts';

const RULES_FILE = join(
  import.meta.dirname,
  '..',
  '..',
  'app-shell',
  'tool-bundle-rules.json',
);
const HOST_RUNTIME_FILE = join(
  import.meta.dirname,
  '..',
  '..',
  'app-shell',
  'tool-host-runtime.json',
);
const STATUS_FILE = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  'tools',
  'status.json',
);
const KOTLIN_STRING = /internal const val \w+ = "((?:[^"\\]|\\.)*)"/;

function unescapeKotlin(literal: string): string {
  return literal.replace(/\\(.)/g, (_, char: string) =>
    char === 'n' ? '\n' : char,
  );
}

function embedded(kotlin: string): unknown {
  const literal = KOTLIN_STRING.exec(kotlin)?.[1];
  if (literal === undefined) throw new Error('no JSON string constant');
  return JSON.parse(unescapeKotlin(literal));
}

describe('renderToolRulesKotlin', () => {
  it('embeds the rules JSON unchanged, so Kotlin parses the same rules', () => {
    const json = readFileSync(RULES_FILE, 'utf8');
    expect(embedded(renderToolRulesKotlin(json))).toEqual(JSON.parse(json));
  });

  it('escapes the characters a Kotlin string would read as a template or an end quote', () => {
    const kotlin = renderToolRulesKotlin('{"a":"^\\\\d$","b":"say \\"hi\\""}');
    expect(kotlin).toContain('\\$');
    expect(embedded(kotlin)).toEqual({ a: '^\\d$', b: 'say "hi"' });
  });

  it('refuses text that is not JSON', () => {
    expect(() => renderToolRulesKotlin('{')).toThrow();
  });
});

describe('renderToolHostRuntimeKotlin', () => {
  it('embeds the host runtime JSON unchanged as the fingerprint Kotlin compares', () => {
    const json = readFileSync(HOST_RUNTIME_FILE, 'utf8');
    const kotlin = renderToolHostRuntimeKotlin(json);
    expect(kotlin).toContain('internal const val TOOL_HOST_RUNTIME_JSON = "');
    expect(embedded(kotlin)).toEqual(JSON.parse(json));
  });
});

describe('renderBakedToolStatusKotlin', () => {
  it('embeds tools/status.json unchanged as the baked-in status', () => {
    const json = readFileSync(STATUS_FILE, 'utf8');
    const kotlin = renderBakedToolStatusKotlin(json);
    expect(kotlin).toContain('internal const val BAKED_TOOL_STATUS_JSON = "');
    expect(embedded(kotlin)).toEqual(JSON.parse(json));
  });
});
