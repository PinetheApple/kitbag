import {
  KB_TOOL_LIFECYCLE,
  KB_TOOL_REJECTION,
  TOOL_LOAD_STAGE,
  toolLifecycle,
  type ToolCatalogueTool,
  type ToolLoadResult,
} from '@kitbag/core-native';

export const TOOL_FAILURE = {
  stopped: 'stopped',
  failedCheck: 'failedCheck',
  withdrawn: 'withdrawn',
  withdrawnNoReplacement: 'withdrawnNoReplacement',
  needsUpdate: 'needsUpdate',
  paused: 'paused',
} as const;

export type ToolFailure = (typeof TOOL_FAILURE)[keyof typeof TOOL_FAILURE];

const FAILED_CHECK_CODES: readonly string[] = [
  KB_TOOL_REJECTION.zip,
  KB_TOOL_REJECTION.manifest,
  KB_TOOL_REJECTION.untrustedKey,
  KB_TOOL_REJECTION.signature,
  KB_TOOL_REJECTION.files,
  KB_TOOL_REJECTION.wrongTool,
  KB_TOOL_REJECTION.pins,
];

const BY_LOAD_REJECTION: Readonly<Record<string, ToolFailure>> = {
  [KB_TOOL_REJECTION.withdrawn]: TOOL_FAILURE.withdrawn,
  [KB_TOOL_REJECTION.incompatible]: TOOL_FAILURE.needsUpdate,
  [KB_TOOL_REJECTION.paused]: TOOL_FAILURE.paused,
};

function checkFailure(code: string): ToolFailure | null {
  return FAILED_CHECK_CODES.includes(code) ? TOOL_FAILURE.failedCheck : null;
}

function withdrawnFailure(
  tool: ToolCatalogueTool,
  replacementAvailable: boolean,
): ToolFailure | null {
  if (replacementAvailable) return TOOL_FAILURE.withdrawn;
  return tool.installedProblem === null
    ? null
    : TOOL_FAILURE.withdrawnNoReplacement;
}

export function catalogueFailure(tool: ToolCatalogueTool): ToolFailure | null {
  const lifecycle = toolLifecycle(tool);
  switch (lifecycle?.state) {
    case KB_TOOL_LIFECYCLE.withdrawn:
      return withdrawnFailure(tool, lifecycle.replacementAvailable);
    case KB_TOOL_LIFECYCLE.needsUpdate:
      return TOOL_FAILURE.needsUpdate;
    case KB_TOOL_LIFECYCLE.pausedByKitbag:
      return TOOL_FAILURE.paused;
    default:
      return tool.installedProblem === null
        ? null
        : checkFailure(tool.installedProblem);
  }
}

export function loadFailure(
  result: ToolLoadResult | undefined,
): ToolFailure | null {
  if (result === undefined || result.ok) return null;
  if (result.error.stage !== TOOL_LOAD_STAGE.verify) return null;
  const { code } = result.error;
  return BY_LOAD_REJECTION[code] ?? checkFailure(code);
}

export function offersTurnOff(failure: ToolFailure): boolean {
  return (
    failure === TOOL_FAILURE.stopped || failure === TOOL_FAILURE.failedCheck
  );
}
