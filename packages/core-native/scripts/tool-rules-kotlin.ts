const KOTLIN_ESCAPES: Readonly<Record<string, string>> = {
  '\\': '\\\\',
  '"': '\\"',
  $: '\\$',
};

function renderKotlinJsonConstant(
  source: string,
  name: string,
  json: string,
): string {
  const compact = JSON.stringify(JSON.parse(json));
  const literal = compact.replace(
    /[\\"$]/g,
    (char) => KOTLIN_ESCAPES[char] ?? char,
  );
  return `// GENERATED from ${source} — DO NOT EDIT.
// Regenerate: pnpm --filter @kitbag/core-native generate
package com.kitbag.corenative.tools

internal const val ${name} = "${literal}"
`;
}

export function renderToolRulesKotlin(rulesJson: string): string {
  return renderKotlinJsonConstant(
    'packages/app-shell/tool-bundle-rules.json',
    'TOOL_BUNDLE_RULES_JSON',
    rulesJson,
  );
}

export function renderToolHostRuntimeKotlin(runtimeJson: string): string {
  return renderKotlinJsonConstant(
    'packages/app-shell/tool-host-runtime.json',
    'TOOL_HOST_RUNTIME_JSON',
    runtimeJson,
  );
}

export function renderBakedToolStatusKotlin(statusJson: string): string {
  return renderKotlinJsonConstant(
    'tools/status.json',
    'BAKED_TOOL_STATUS_JSON',
    statusJson,
  );
}
