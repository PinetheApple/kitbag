import type { ToolStartState } from './NativeKitbagTools';
import type * as Native from './toolLoader.ts';
import {
  TOOL_LOAD_CODE,
  TOOL_LOAD_STAGE,
  ToolLoadError,
} from './toolLoadResult.ts';

export {
  TOOL_LOAD_CODE,
  TOOL_LOAD_STAGE,
  ToolLoadError,
  type ToolLoadOptions,
  type ToolLoadResult,
  type ToolLoadStage,
} from './toolLoadResult.ts';

const NOTHING_STARTED: ToolStartState = { diedLoading: [], stopped: [] };

export const loadTool: typeof Native.loadTool = (id) =>
  Promise.resolve({
    ok: false,
    error: new ToolLoadError(
      id,
      TOOL_LOAD_STAGE.verify,
      TOOL_LOAD_CODE.unverified,
    ),
  });

export const endToolLoading: typeof Native.endToolLoading = () => undefined;

export const forgetToolDeaths: typeof Native.forgetToolDeaths = () => undefined;

export const toolStartState: typeof Native.toolStartState = () =>
  Promise.resolve(NOTHING_STARTED);
