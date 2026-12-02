import type { ComponentType } from 'react';
import type { SharedValue } from 'react-native-reanimated';

export const TOOL_ID = '[a-z][a-z0-9-]{1,31}';
export const TOOL_ID_PATTERN = new RegExp(`^${TOOL_ID}$`);

// A bare string so the contract does not retype the icon set core-design owns.
export type IconName = string;

// Each screen keeps its own props until the /t/<id> route fixes them; never admits any component.
export type PluginScreen = ComponentType<never>;

export interface RouteDescriptor {
  readonly path: string;
  readonly screen: PluginScreen;
}

export interface HomeTileDescriptor {
  readonly label: string;
  readonly route: string;
}

export interface CompiledToolManifest {
  readonly id: string;
  readonly name: string;
  readonly icon: IconName;
  readonly routes: { readonly home: string } & Readonly<Record<string, string>>;
  readonly summary?: string;
}

export type SettingsSchema = Readonly<Record<string, unknown>>;

// Placeholder shape: the work that first renders the Settings section fixes it.
export type SettingsSectionContribution = PluginScreen;

export interface MiniPlayerProps {
  readonly bottomInset: number;
  readonly onOpen: () => void;
}

export interface MiniPlayerContribution {
  readonly Player: ComponentType<MiniPlayerProps>;
  readonly useShown: () => boolean;
}

export type HomeSubtextContribution = () => string | undefined;
export type MetronomeEntryDescriptor = HomeTileDescriptor;

export interface ToolPlugin {
  readonly id: string;
  readonly name: string;
  readonly icon: IconName;
  readonly routes: readonly RouteDescriptor[];
  readonly homeTile?: HomeTileDescriptor;
  readonly settingsSchema?: SettingsSchema;
  readonly requires?: readonly string[];
  readonly miniPlayer?: MiniPlayerContribution;
  readonly useHomeSubtext?: HomeSubtextContribution;
  readonly settingsSection?: SettingsSectionContribution;
  readonly metronomeEntry?: MetronomeEntryDescriptor;
}

export interface HostApiVersion {
  readonly major: number;
  readonly minor: number;
}

// Called inside a frame callback on the UI thread; the result goes to a SharedValue.
export type WorkletRead = () => number;

export interface ToolEngineReads {
  readonly barPhase: WorkletRead;
  readonly currentBeat: WorkletRead;
  readonly currentBpm: WorkletRead;
}

export interface ToolEngine {
  readonly reads: ToolEngineReads;
}

export type ToolStateUpdate<S> = Partial<S> | ((state: S) => Partial<S>);

export interface ToolStore<S> {
  <T>(selector: (state: S) => T): T;
  readonly getState: () => S;
  readonly setState: (update: ToolStateUpdate<S>) => void;
  readonly subscribe: (listener: (state: S, previous: S) => void) => () => void;
}

export interface ToolStoreFactory {
  readonly createToolStore: <S extends object>(initial: S) => ToolStore<S>;
}

export interface MixerFrameValues {
  readonly progress: SharedValue<number>;
  readonly playing: SharedValue<number>;
  readonly elapsed: SharedValue<string>;
  readonly second: SharedValue<number>;
  readonly songSec: SharedValue<number>;
  readonly hold: (fraction: number) => void;
}

export interface MixerFrameOptions {
  readonly countEndFrame?: number | null;
  readonly heldFrame?: number | null;
}

export type UseMixerFrame = (
  engineRate: number,
  durationFrames: number,
  loopEndFrames: number | null,
  options?: MixerFrameOptions,
) => MixerFrameValues;

export interface UpNextRowProps {
  readonly songSec: SharedValue<number>;
  readonly onOpenSheet: () => void;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
}

export interface PlayOrderRoutes {
  readonly onOpenStemSet: (stemSetId: number) => void;
  readonly onOpenSong: (songId: number) => void;
  readonly onOpenMetronome: () => void;
  readonly onNotice: (message: string) => void;
}

export interface QueueSheetProps<Notice, LeftSetlist> extends PlayOrderRoutes {
  readonly visible: boolean;
  readonly bottomInset: number;
  readonly playsInPlace: boolean;
  readonly onDismiss: () => void;
  readonly onLeftSetlist: (left: LeftSetlist) => void;
  readonly notice: Notice;
}

// Generic over core-design's Notice and core-state's LeftSetlist, which this package may not import.
export interface ToolListening<Notice = unknown, LeftSetlist = unknown> {
  readonly useMixerFrame: UseMixerFrame;
  readonly UpNextRow: ComponentType<UpNextRowProps>;
  readonly QueueSheet: ComponentType<QueueSheetProps<Notice, LeftSetlist>>;
}

export interface PolyRatio {
  readonly polyBeats: number;
  readonly against: number;
  readonly beatsPerBar: number;
}

export interface MetronomeCustomSound {
  readonly id: number;
  readonly sound: { readonly name: string };
  readonly available: boolean;
}

export interface ToolMetronome {
  readonly countInLabel: (bars: number) => string;
  readonly polyRatioLabel: (ratio: PolyRatio) => string;
  readonly useCustomSoundViews: () => readonly MetronomeCustomSound[];
}

export interface ToolHost<Listening = ToolListening> {
  readonly engine: ToolEngine;
  readonly store: ToolStoreFactory;
  readonly listening: Listening;
  readonly metronome: ToolMetronome;
}

export type RegisterTool = (host: ToolHost) => ToolPlugin;

export const TOOL_TYPES_IMPORT = '@kitbag/core-plugin-api';

export const DOWNLOADABLE_IMPORTS = [
  'react',
  'react/jsx-runtime',
  'react-native',
  'react-native-reanimated',
  'react-native-worklets',
  'react-native-gesture-handler',
  'react-native-svg',
  '@kitbag/core-design',
  TOOL_TYPES_IMPORT,
] as const;

export type DownloadableImport = (typeof DOWNLOADABLE_IMPORTS)[number];
export type HostModuleImport = Exclude<
  DownloadableImport,
  typeof TOOL_TYPES_IMPORT
>;

export const HOST_MODULE_IMPORTS: readonly HostModuleImport[] =
  DOWNLOADABLE_IMPORTS.filter(
    (name): name is HostModuleImport => name !== TOOL_TYPES_IMPORT,
  );

export const CURATED_REACT_NATIVE = [
  'View',
  'Text',
  'ScrollView',
  'Image',
  'Pressable',
  'FlatList',
  'SectionList',
  'StyleSheet',
  'useWindowDimensions',
  'Platform',
] as const;

export type CuratedReactNativeName = (typeof CURATED_REACT_NATIVE)[number];

export const TOOL_REGISTRY_KEY = '__kitbagTools';
export const TOOL_ENTRY_EXPORT = 'register';

export interface ToolRegistry {
  readonly module: (specifier: string) => unknown;
  readonly register: (id: string, register: RegisterTool) => void;
}
