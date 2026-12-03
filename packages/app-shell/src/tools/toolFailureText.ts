import type { CardText } from '@/settings/toolPageText';
import { FAILED_CHECK } from '@/settings/toolsText';

import { TOOL_FAILURE, type ToolFailure } from './toolFailure.ts';

export const BACK = 'Back';
export const OPEN_TOOL_PAGE = 'Open tool page';
export const YOUR_DATA_LABEL = 'Your data';
export const AFTER_TURN_OFF_LABEL = 'After Turn off';
export const KEPT_VALUE = 'Kept';
export const NEEDS_UPDATE_TO_RUN = 'Needs an update to run';
export const PAUSED_BY_KITBAG = 'Paused by Kitbag';

const DATA_KEPT = 'Its data is kept.';
const SETTINGS_TOOLS = 'Settings, Tools';

export interface FailedTool {
  readonly name: string;
  readonly version: string | null;
  readonly hostVersion: string | null;
}

export function turnOffLabel(name: string): string {
  return `Turn off ${name}`;
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function build({ name, version }: FailedTool): string {
  return version === null ? name : `${name} ${version}`;
}

function kitbag(hostVersion: string | null): string {
  return hostVersion === null ? 'Kitbag' : `Kitbag ${hostVersion}`;
}

export function failureText(failure: ToolFailure, tool: FailedTool): CardText {
  const { name } = tool;
  switch (failure) {
    case TOOL_FAILURE.stopped:
      return {
        tone: 'danger',
        icon: 'error',
        title: `${name} stopped working`,
        body: `Something in ${name} went wrong, so Kitbag closed it. The rest of Kitbag still works, and its data is kept.`,
      };
    case TOOL_FAILURE.failedCheck:
      return {
        tone: 'danger',
        icon: 'certificateChanged',
        title: `${name} ${lowerFirst(FAILED_CHECK)}`,
        body: `Its file on this phone is damaged or was not signed by Kitbag, so Kitbag did not open it. Remove ${name} and install it again from ${SETTINGS_TOOLS}. ${DATA_KEPT}`,
      };
    case TOOL_FAILURE.withdrawn:
      return {
        tone: 'danger',
        icon: 'failure',
        title: `${build(tool)} was withdrawn`,
        body: `Kitbag withdrew this build, so it no longer opens. ${DATA_KEPT} Get the current build from ${name}’s page in ${SETTINGS_TOOLS}.`,
      };
    case TOOL_FAILURE.needsUpdate:
      return {
        tone: 'warning',
        icon: 'analyzing',
        title: NEEDS_UPDATE_TO_RUN,
        body: `${kitbag(tool.hostVersion)} changed what tools run on, so this ${name} can’t open until you update it. ${DATA_KEPT}`,
      };
    case TOOL_FAILURE.paused:
      return {
        tone: 'warning',
        icon: 'info',
        title: PAUSED_BY_KITBAG,
        body: `Kitbag paused ${name} while a problem with it is fixed. ${DATA_KEPT} ${name} comes back by itself once the pause is lifted; checking happens when you open ${SETTINGS_TOOLS}.`,
      };
  }
}
