import type {
  ToolHost,
  ToolPlugin,
  ToolRegistry,
} from '@kitbag/core-plugin-api';

export const TOOL_LOAD_STAGE = {
  verify: 'verify',
  eval: 'eval',
  register: 'register',
} as const;
export type ToolLoadStage =
  (typeof TOOL_LOAD_STAGE)[keyof typeof TOOL_LOAD_STAGE];

export const TOOL_LOAD_CODE = {
  unverified: 'E_TOOL_UNVERIFIED',
  noEval: 'E_TOOL_NO_EVAL',
  notRegistered: 'E_TOOL_NOT_REGISTERED',
  registerThrew: 'E_TOOL_REGISTER',
  notPlugin: 'E_TOOL_NOT_PLUGIN',
  wrongPlugin: 'E_TOOL_WRONG_PLUGIN',
} as const;

export class ToolLoadError extends Error {
  constructor(
    readonly id: string,
    readonly stage: ToolLoadStage,
    readonly code: string,
    override readonly cause?: unknown,
  ) {
    super(`${code}: tool ${id} failed at ${stage}`);
  }
}

export interface ToolLoadOptions {
  readonly host: ToolHost;
  readonly modules: ToolRegistry['module'];
  readonly onCrash: (error: ToolLoadError) => void;
}

export type ToolLoadResult =
  | { readonly ok: true; readonly plugin: ToolPlugin }
  | { readonly ok: false; readonly error: ToolLoadError };
