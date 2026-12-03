import {
  KB_TOOL_REJECTION,
  TOOL_LOAD_STAGE,
  type ToolCatalogueTool,
  type ToolLoadResult,
} from '@kitbag/core-native';

export const TOOL_FAILURE = {
  stopped: 'stopped',
  failedCheck: 'failedCheck',
  withdrawn: 'withdrawn',
  needsUpdate: 'needsUpdate',
  paused: 'paused',
} as const;

export type ToolFailure = (typeof TOOL_FAILURE)[keyof typeof TOOL_FAILURE];

const BY_REJECTION: Readonly<Record<string, ToolFailure | null>> = {
  [KB_TOOL_REJECTION.notInstalled]: null,
  [KB_TOOL_REJECTION.stopped]: null,
  [KB_TOOL_REJECTION.withdrawn]: TOOL_FAILURE.withdrawn,
  [KB_TOOL_REJECTION.incompatible]: TOOL_FAILURE.needsUpdate,
  [KB_TOOL_REJECTION.paused]: TOOL_FAILURE.paused,
};

function rejectionFailure(code: string): ToolFailure | null {
  const failure = BY_REJECTION[code];
  return failure === undefined ? TOOL_FAILURE.failedCheck : failure;
}

export function brokenInstallFailure(
  tool: ToolCatalogueTool,
): ToolFailure | null {
  return tool.installedProblem === null
    ? null
    : rejectionFailure(tool.installedProblem);
}

export function loadFailure(
  result: ToolLoadResult | undefined,
): ToolFailure | null {
  if (result === undefined || result.ok) return null;
  return result.error.stage === TOOL_LOAD_STAGE.verify
    ? rejectionFailure(result.error.code)
    : null;
}

export function offersTurnOff(failure: ToolFailure): boolean {
  return (
    failure === TOOL_FAILURE.stopped || failure === TOOL_FAILURE.failedCheck
  );
}
