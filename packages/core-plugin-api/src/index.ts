import type { ComponentType, EffectCallback } from 'react';
import type { SharedValue } from 'react-native-reanimated';

export const KEBAB_ID = '[a-z][a-z0-9-]{1,31}';
// Closed: compiled-in ids from before the kebab rule; their prefs and core-owned tables stay put.
export const LEGACY_TOOL_IDS = ['practiceHistory'] as const;
export const TOOL_ID = `(?:${KEBAB_ID}|${LEGACY_TOOL_IDS.join('|')})`;
export const TOOL_ID_PATTERN = new RegExp(`^${TOOL_ID}$`);
export const KEBAB_ID_PATTERN = new RegExp(`^${KEBAB_ID}$`);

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

export type Json =
  | null
  | boolean
  | number
  | string
  | readonly Json[]
  | { readonly [key: string]: Json };

export interface ToolData {
  get<T extends Json>(key: string): Promise<T | null>;
  set(key: string, value: Json): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface PersistedToolStore<S> extends ToolStore<S> {
  readonly hydrated: Promise<void>;
}

export interface PersistedToolStoreOptions {
  readonly persist: { readonly key: string };
}

export interface CreateToolStore {
  <S extends object>(
    initial: S,
    options: PersistedToolStoreOptions,
  ): PersistedToolStore<S>;
  <S extends object>(initial: S): ToolStore<S>;
}

export interface ToolStoreFactory {
  readonly createToolStore: CreateToolStore;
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

export type ToneVoice = number;
export type ToneField =
  'sounding' | 'note' | 'interval' | 'voicing' | 'timbre' | 'level';
export type ToneCommand = (voice: ToneVoice) => Promise<number>;
export type ToneValueCommand = (
  voice: ToneVoice,
  value: number,
) => Promise<number>;
export type WorkletFlagRead = () => boolean;
export type WorkletVoiceFlagRead = (voice: ToneVoice) => boolean;
export type WorkletVoiceFieldRead = (
  field: ToneField,
  voice: ToneVoice,
) => number;
export type WorkletVoiceWrite = (voice: ToneVoice, value: number) => void;

export interface Bounds {
  readonly min: number;
  readonly max: number;
}

export interface ToneTimbre {
  readonly id: number;
  readonly name: string;
}

export interface ToneInstrument {
  readonly id: number;
  readonly name: string;
  readonly fadesToHold: boolean;
}

export interface ToneInterval {
  readonly numerator: number;
  readonly denominator: number;
  readonly centsFromEqual: number;
}

export interface ToneConstants {
  readonly voices: { readonly drone: ToneVoice; readonly note: ToneVoice };
  readonly voicings: {
    readonly root: number;
    readonly rootFifth: number;
    readonly major: number;
    readonly minor: number;
    readonly diminished: number;
  };
  readonly timbres: readonly ToneTimbre[];
  readonly instruments: readonly ToneInstrument[];
  readonly noteBounds: Bounds;
  readonly levelBounds: Bounds;
  readonly fineCentsBounds: Bounds;
  readonly detuneCentsBounds: Bounds;
  readonly intervalCount: number;
  readonly intervals: readonly ToneInterval[];
  readonly defaultNote: number;
  readonly defaultLevel: number;
  readonly maxNoteMs: number;
  readonly noSetting: number;
  readonly ok: number;
}

export interface ToneReads {
  readonly sounding: WorkletVoiceFlagRead;
  readonly field: WorkletVoiceFieldRead;
}

export interface ToolToneInstrument {
  readonly use: () => ToneInstrument;
  readonly get: () => ToneInstrument;
  readonly set: (id: number) => void;
  readonly audition: (rootMidi: number) => void;
}

// Commands stay off the UI thread: a setter can wait on the engine lock.
export interface ToolTone {
  readonly start: ToneCommand;
  readonly play: ToneValueCommand;
  readonly stop: ToneCommand;
  readonly setNote: ToneValueCommand;
  readonly setInterval: ToneValueCommand;
  readonly setVoicing: ToneValueCommand;
  readonly setTimbre: ToneValueCommand;
  readonly setFineCents: ToneValueCommand;
  readonly setLevel: ToneValueCommand;
  readonly instrument: ToolToneInstrument;
  readonly reads: ToneReads;
  readonly writeDetune: WorkletVoiceWrite;
  readonly constants: ToneConstants;
}

export interface ToolTunerReads {
  readonly cents: WorkletRead;
  readonly measuredNote: WorkletRead;
  readonly targetNote: WorkletRead;
  readonly canHear: WorkletFlagRead;
  readonly noSound: WorkletFlagRead;
}

// Commands stay off the UI thread: a setter can wait on the engine lock.
export interface ToolTuner {
  readonly start: () => Promise<number>;
  readonly stop: () => Promise<void>;
  readonly setChromatic: () => Promise<number>;
  readonly setTargetNote: (midiNote: number) => Promise<number>;
  readonly reads: ToolTunerReads;
  readonly noNote: number;
  readonly micDenied: number;
}

export interface A4Range extends Bounds {
  readonly default: number;
}

export interface ToolA4 {
  readonly useHz: () => number;
  readonly getHz: () => number;
  readonly setHz: (hz: number) => void;
  readonly range: A4Range;
}

export interface DroneSheetProps {
  readonly onClose: () => void;
}

export interface DroneActions {
  readonly play: () => void;
  readonly stop: () => void;
  readonly setRoot: (pitchClass: number) => void;
}

export interface ToolDrone {
  readonly Sheet: ComponentType<DroneSheetProps>;
  readonly actions: DroneActions;
  readonly useOn: () => boolean;
  readonly useRootMidi: () => number;
  readonly useVoicing?: () => string;
  readonly useSummary: () => string;
}

export type DroneAbsence = 'switchedOff' | 'notInstalled';

export interface DroneAbsent {
  readonly absence: DroneAbsence;
  readonly onAction: () => void;
}

export interface ScreenInsets {
  readonly top: number;
  readonly bottom: number;
}

export interface ToolScreen {
  readonly useInsets: () => ScreenInsets;
  readonly useBack: () => () => void;
}

export type ToolRouteParams = Readonly<Record<string, string>>;

export interface ToolNavigation {
  readonly open: (path: string, params?: ToolRouteParams) => void;
  readonly openTool: (id: string) => void;
  readonly useParams: () => Readonly<Partial<Record<string, string>>>;
  readonly useFocus: (effect: EffectCallback) => void;
}

export interface ToolHaptics {
  readonly confirm: () => void;
  readonly reject: () => void;
}

export interface ToolOutputRoute {
  readonly useOnSpeaker: () => boolean;
}

export type PracticeGrouping = 'day' | 'week' | 'month';
export type PracticeSwipeDirection = 'left' | 'right';

export interface PracticeListing {
  readonly uuid: string;
  readonly startedAt: Date;
  readonly durationSeconds: number;
  readonly avgBpm: number;
  readonly setlistId: number | null;
  readonly setlistName: string | null;
  readonly songUuids: readonly string[];
}

export interface PracticeTotals {
  readonly sessions: number;
  readonly totalSeconds: number;
  readonly avgBpm: number | null;
}

export interface PracticeHistory {
  readonly ready: boolean;
  readonly failed: boolean;
  readonly sessions: readonly PracticeListing[];
  readonly stats: PracticeTotals | null;
  readonly deleted: { readonly session: PracticeListing } | null;
  readonly refresh: () => Promise<void>;
  readonly remove: (uuid: string) => Promise<void>;
  readonly undo: () => Promise<void>;
  readonly dismissDeleted: () => void;
}

export interface PracticePrefs {
  readonly grouping: PracticeGrouping;
  readonly swipeDirection: PracticeSwipeDirection;
  readonly setGrouping: (grouping: PracticeGrouping) => void;
}

export interface PracticeGroup {
  readonly start: Date;
  readonly sessions: readonly PracticeListing[];
  readonly totalSeconds: number;
}

export interface PracticeGraphBar {
  readonly start: Date;
  readonly seconds: number;
  readonly current: boolean;
}

export interface PracticeNames {
  readonly song: (uuid: string) => string | undefined;
  readonly setlist: (setlistId: number) => string | undefined;
}

export interface ClockParts {
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
}

export interface ToolClock {
  readonly parts: (totalSeconds: number) => ClockParts;
  readonly time: (at: Date) => string;
  readonly format: (totalSeconds: number) => string;
  readonly pad: (value: number) => string;
}

export interface PracticeStretchRow {
  readonly kind: 'stretch';
  readonly time: string;
  readonly title: string | null;
  readonly place: string | null;
  readonly facts: string;
  readonly badges: readonly string[];
  readonly length: string;
}

export interface PracticePauseRow {
  readonly kind: 'pause';
  readonly text: string;
}

export type PracticeTimelineRow = PracticeStretchRow | PracticePauseRow;

export interface PracticeRepeat {
  readonly setlistName: string | null;
  readonly start: () => void;
}

export interface PracticeLoad {
  readonly name: string;
  readonly isSong: boolean;
  readonly start: () => void;
}

export interface PracticeDetail {
  readonly session: PracticeListing | null;
  readonly now: Date;
  readonly timeline: readonly PracticeTimelineRow[] | null;
  readonly repeat: PracticeRepeat | null;
  readonly load: PracticeLoad | null;
  readonly remove: () => void;
}

export interface PracticeDetailRoutes {
  readonly onLoaded: () => void;
  readonly onDeleted: () => void;
}

export interface PracticeSummaryText {
  readonly lead: string | null;
  readonly detail: string;
}

export interface PracticeDates {
  readonly weekdayName: (at: Date) => string;
  readonly monthName: (at: Date) => string;
  readonly fullMonthName: (at: Date) => string;
  readonly dayMonth: (at: Date) => string;
  readonly weekdayDate: (at: Date) => string;
  readonly daysBetween: (earlier: Date, later: Date) => number;
  readonly daysAgoText: (at: Date, now: Date) => string | null;
}

export interface PracticeText {
  readonly separator: string;
  readonly formatDuration: (totalSeconds: number) => string;
  readonly formatSummary: (totals: PracticeTotals) => PracticeSummaryText;
  readonly dates: PracticeDates;
}

export interface ToolPractice {
  readonly useHistory: <T>(selector: (history: PracticeHistory) => T) => T;
  readonly usePrefs: <T>(selector: (prefs: PracticePrefs) => T) => T;
  readonly useNames: () => PracticeNames;
  readonly grouping: Readonly<Record<PracticeGrouping, PracticeGrouping>>;
  readonly groupSessions: (
    sessions: readonly PracticeListing[],
    grouping: PracticeGrouping,
  ) => readonly PracticeGroup[];
  readonly historyGraph: (
    sessions: readonly PracticeListing[],
    grouping: PracticeGrouping,
    now: Date,
  ) => readonly PracticeGraphBar[];
  readonly periodStart: (at: Date, grouping: PracticeGrouping) => Date;
  readonly longestBar: (bars: readonly PracticeGraphBar[]) => number;
  readonly clock: ToolClock;
  readonly useDetail: (
    uuid: string,
    routes: PracticeDetailRoutes,
  ) => PracticeDetail;
  readonly text: PracticeText;
}

export interface ToolHost<Listening = ToolListening> {
  readonly engine: ToolEngine;
  readonly store: ToolStoreFactory;
  readonly data: ToolData;
  readonly listening: Listening;
  readonly metronome: ToolMetronome;
  readonly practice: ToolPractice;
  readonly tone: ToolTone;
  readonly tuner: ToolTuner;
  readonly a4: ToolA4;
  readonly haptics: ToolHaptics;
  readonly outputRoute: ToolOutputRoute;
  readonly drone?: ToolDrone;
  readonly screen: ToolScreen;
  readonly navigation: ToolNavigation;
  readonly useDroneAbsent: () => DroneAbsent | null;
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
  '@kitbag/core-theory',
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
