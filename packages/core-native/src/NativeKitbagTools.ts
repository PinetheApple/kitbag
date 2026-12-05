import type { CodegenTypes, TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export type ToolInstallEvent = Readonly<{
  toolId: string;
  stage: string;
  receivedBytes: CodegenTypes.Double;
  totalBytes: CodegenTypes.Double;
  attempt: CodegenTypes.Int32;
  failure: string | null;
  detail: string | null;
  neededBytes: CodegenTypes.Double;
  freeBytes: CodegenTypes.Double;
}>;

export type ToolInstalledManifest = Readonly<{
  name: string;
  icon: string;
  summary: string | null;
  routes: readonly string[];
  homeTile: Readonly<{ label: string; route: string }> | null;
  requires: readonly string[];
  capabilities: readonly string[];
  unpackedBytes: CodegenTypes.Double;
  builtWith: string;
  changelog: string | null;
}>;

export type ToolCatalogueTool = Readonly<{
  toolId: string;
  name: string | null;
  icon: string | null;
  summary: string | null;
  version: string | null;
  sizeBytes: CodegenTypes.Double;
  capabilities: readonly string[];
  unpackedBytes: CodegenTypes.Double;
  requires: readonly string[];
  hasHomeTile?: boolean | null;
  installedVersion: string | null;
  installedManifestSha256: string | null;
  installedBytes: CodegenTypes.Double;
  installedProblem: string | null;
  highWaterVersion: string | null;
  installedManifest: ToolInstalledManifest | null;
  lifecycle?: string | null;
  replacementAvailable?: boolean;
}>;

export type ToolCatalogue = Readonly<{
  hostVersionName: string | null;
  indexProblem: string | null;
  highWaterProblem: string | null;
  tools: readonly ToolCatalogueTool[];
}>;

export type ToolStatusCheckResult = Readonly<{
  outcome: string;
  newerKitbag: string | null;
}>;

export type ToolStartState = Readonly<{
  diedLoading: readonly string[];
  stopped: readonly string[];
}>;

export interface Spec extends TurboModule {
  verifyInstalled(toolId: string): Promise<void>;
  toolStartState(): Promise<ToolStartState>;
  endToolLoading(toolId: string): void;
  forgetToolDeaths(toolId: string): void;
  toolDownloads(): Promise<string>;
  setToolDownloads(downloads: string): Promise<void>;
  toolCatalogue(): Promise<ToolCatalogue>;
  installTool(toolId: string, allowOlder: boolean): Promise<boolean>;
  installBundledTool(toolId: string): Promise<void>;
  cancelToolInstall(toolId: string): void;
  removeTool(toolId: string): Promise<void>;
  checkToolStatus(): Promise<ToolStatusCheckResult>;
  readonly onToolInstall: CodegenTypes.EventEmitter<ToolInstallEvent>;
}

export function getKitbagTools(): Spec {
  return TurboModuleRegistry.getEnforcing<Spec>('KitbagTools');
}
