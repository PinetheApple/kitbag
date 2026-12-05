// core-native — the ONLY package that touches JSI/TurboModules (SPEC §13.1,
// §13.2). It installs the JSI HostObject once, holds the single kb_engine*,
// and is the only thing in the codebase that holds it.
//
// Constants are GENERATED from the engine source, never hand-mirrored (§13.7);
// see src/generated/nativeConstants.gen.ts.

// --- #29 (P2-A2) TurboModule command path (SPEC §13.2) -----------------------
// Lazy accessor, not an eager default: resolving the native module throws until
// #31, so importing this barrel must not resolve it at load time.
export { getKitbagCommands } from './NativeKitbagCommands';
export type { Spec as KitbagCommandsSpec } from './NativeKitbagCommands';
export { getKitbagLibrary } from './NativeKitbagLibrary';
export type {
  AnalysisResult,
  AnalysisTempo,
  DatabaseUsage,
  ImportedAudio,
  LibraryAudioUsage,
  ImportedStem,
  ImportedStemBundle,
  DataFolderVolume,
  DataFolderVolumes,
  IntakeEvent,
  LibraryAvailability,
  LibraryConstants,
  MoveErrors,
  MoveFinished,
  MoveOutcomes,
  MovePhases,
  MoveStatus,
  VolumeStates,
  PickedBackup,
  PickedDocument,
  PickedFolder,
  StemBundleBar,
  StemBundleCheck,
  StemBundleLyrics,
  StemBundleTempo,
  StemBundleSection,
  StemSetUsage,
  StorageReport,
} from './NativeKitbagLibrary';
export { getKitbagStemDeck } from './NativeKitbagStemDeck';
export {
  checkToolStatus,
  installBundledTool,
  nativeToolInstaller,
  toolLifecycle,
  type NativeToolInstaller,
  type ToolInstallUpdate,
  type ToolLifecycle,
  type ToolStatusReport,
} from './toolInstaller.ts';
export type {
  ToolCatalogue,
  ToolCatalogueTool,
  ToolInstallEvent,
  ToolInstalledManifest,
  ToolStartState,
} from './NativeKitbagTools';
export {
  endToolLoading,
  forgetToolDeaths,
  loadTool,
  ToolLoadError,
  toolStartState,
  TOOL_LOAD_CODE,
  TOOL_LOAD_STAGE,
  type ToolLoadOptions,
  type ToolLoadResult,
  type ToolLoadStage,
} from './toolLoader.ts';
export type {
  Spec as KitbagStemDeckSpec,
  StemDeckConstants,
  StemDeckImportItem,
  StemDeckImportRequest,
  StemDeckImportSnapshot,
  StemDeckProbe,
  StemDeckScan,
  StemDeckScanLook,
  StemDeckServer,
  StemDeckText,
} from './NativeKitbagStemDeck';
export {
  fileAvailability,
  storageReport,
  watchDataFolder,
} from './libraryStorage';
export {
  cancelMove,
  dataFolderCodes,
  listVolumes,
  moveStatus,
  releaseOldCopies,
  resumeMove,
  startCardReturn,
  startMove,
  undoMove,
  switchToInternalStorage,
  watchMove,
  type DataFolderCodes,
  type MoveListeners,
} from './dataFolder';
export {
  backupFilesAvailable,
  pickBackup,
  saveBackup,
  saveDatabaseCopy,
  shareBackup,
} from './backupFiles';
export { readSharedBackup, takeLaunchIntake, watchIntake } from './intake';
export {
  databaseFreeBytes,
  removeDatabaseCopy,
  replaceDatabaseCopy,
} from './migrationCopies';
export {
  mixdownCancel,
  mixdownProgress,
  mixdownStart,
  mixdownState,
  shareExport,
  type MixdownStart,
} from './mixdown';
export {
  clearCustomSound,
  customSoundLoaded,
  clearClickSoundPartials,
  deleteClickSound,
  listClickSounds,
  loadCustomSound,
  prepareClickSound,
  readClickSound,
  writeClickSound,
  type LoadCustomSoundResult,
  type PrepareClickSoundResult,
} from './clickSound';
export {
  customSoundId,
  isCustomSoundId,
  isCustomSoundSlot,
} from './customSoundIds.ts';

// --- #30 (P2-A3) JSI HostObject: polled realtime reads (§13.2, §13.3) --------
export {
  type KitbagHostObject,
  KITBAG_HOST_OBJECT_KEY,
  KB_STOPPED_BEAT,
  getKitbagHostObject,
  installedHostOrUndefined,
  publishHost,
} from './host/KitbagHostObject.ts';
export {
  syncClickFrame,
  writeIfChanged,
  type WritableFrameValue,
} from './host/clickFrame.ts';
export {
  readBarPhase,
  readCurrentBeat,
  readCurrentBpm,
} from './host/workletReads.ts';
export {
  readTunerCanHear,
  readTunerCents,
  readTunerMeasuredNote,
  readTunerNoSound,
  readTunerTargetNote,
} from './host/tunerReads.ts';
export {
  readToneField,
  readToneSounding,
  TONE_DETUNE_CENTS_PREFIX,
  TONE_FIELD,
  writeToneDetune,
} from './host/toneHost.ts';
export {
  countPending,
  hostStarted,
  playingOrCounting,
} from './host/countIn.ts';
export {
  type TunerReading,
  unpackTunerSnapshot,
  tunerNote,
  tunerCents,
  tunerConfidence,
} from './host/snapshot.ts';
export {
  type EngineClockPair,
  renderedFrameToMonotonicMs,
} from './host/engineClock.ts';
export {
  boottimeNowMs,
  engineFrameAtBoottimeMs,
  getEngineClockPair,
  uptimeToBoottimeMs,
} from './engineClock';
export * from './generated/nativeConstants.gen.ts';

export {
  confirmHaptic,
  rejectHaptic,
  setHapticsEnabled,
  tickHaptic,
} from './haptics.ts';
export {
  getAppVersion,
  setAppNightMode,
  setSystemBarAppearance,
} from './appChrome';
export type { AppNightMode, AppVersion } from './appChromeTypes.ts';
export { downloadsTools, getDistribution } from './distribution';
export { getOutputRoute, watchOutputRoute } from './outputRoute';
export {
  isNotificationListenerEnabled,
  mediaSessionCommand,
  openNotificationListenerSettings,
  rearmMediaSessions,
  subscribeMediaSessions,
} from './mediaSessions/source';
export type {
  MediaSessionCommand,
  MediaSessionSnapshot,
  MediaSessionsListener,
  MediaSessionStep,
} from './mediaSessions/types.ts';
export type { OutputRoute, OutputRouteKind } from './outputRouteTypes.ts';
export { acquireEngineHold, type EngineHoldCommands } from './engineHold.ts';
export { setTrackKey, type TrackKeyCommands } from './mixerKey.ts';
export type {
  ConstantTempoFit,
  KitbagCommandsConstants,
  PlayAlongCardRequest,
  PlayAlongCardShowState,
  SongTransportOrder,
  SongTransportRequest,
  SongTransportShowState,
  TransportEvent,
  TransportSetlist,
  TransportShowState,
} from './NativeKitbagCommands';
export { focusReaderNode } from './readerFocus';
export {
  PLAY_ALONG_CARD_ACTION,
  TRANSPORT_PLAYBACK,
  transportActionNamed,
  transportPlaybackNamed,
  type TransportPlayback,
} from './transportActions';
