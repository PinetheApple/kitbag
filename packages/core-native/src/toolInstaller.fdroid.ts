import type * as Native from './toolInstaller.ts';

export { toolLifecycle, type ToolLifecycle } from './toolLifecycle.ts';
export type {
  NativeToolInstaller,
  ToolInstallUpdate,
} from './toolInstaller.ts';

const NO_DOWNLOADS = 'this build has no tool downloads';

export const checkToolStatus: typeof Native.checkToolStatus = () =>
  Promise.reject(new Error(NO_DOWNLOADS));

export const installBundledTool: typeof Native.installBundledTool = () =>
  Promise.reject(new Error(NO_DOWNLOADS));

export const nativeToolInstaller: typeof Native.nativeToolInstaller = () => {
  throw new Error(NO_DOWNLOADS);
};
