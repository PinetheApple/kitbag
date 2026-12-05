// GENERATED — DO NOT EDIT. Owners: native/audio_core, OutputRoutes.kt, cpp/KitbagToolEval.h, ToolRejected.kt, ToolInstallCodes.kt, Distribution.kt (SPEC §13.7).
// Regenerate: pnpm --filter @kitbag/core-native generate
// Verify (CI drift guard): pnpm --filter @kitbag/core-native generate:check
//
// Every value here is extracted from its owner's source, never retyped.
// Hand-edits are reverted by the next regenerate and fail generate:check.

/** Max beats a single measured grid may carry (KB_MAX_GRID_BEATS). */
export const KB_MAX_GRID_BEATS = 65536;

/** Most groups a grid bar grouping may hold (KB_MAX_GRID_GROUPS). */
export const KB_MAX_GRID_GROUPS = 8;

/** kb_grid_rate: the click rate under a grid (kb_metronome_set_grid_rate). */
export const KB_GRID_RATE = {
  KB_GRID_RATE_SINGLE: 0,
  KB_GRID_RATE_DOUBLE: 1,
  KB_GRID_RATE_HALF: 2,
} as const;
export type KB_GRID_RATE = (typeof KB_GRID_RATE)[keyof typeof KB_GRID_RATE];

/** Beat tracker version stamped on each successful analysis result (KB_BEAT_ANALYSIS_VERSION). */
export const KB_BEAT_ANALYSIS_VERSION = 7;

/** Mixer track count (Mixer::kMaxTracks, SPEC §7.4). */
export const KB_MAX_TRACKS = 16;

/** Beats per bar the engine will hold (Metronome::kMaxBeats); it clamps above this. */
export const KB_MAX_BEATS = 16;

/** Shortest ramp in bars (TempoRamp::kMinBars); the engine clamps below this. */
export const KB_MIN_RAMP_BARS = 1;

/** Longest ramp in bars (TempoRamp::kMaxBars); the engine clamps above this. */
export const KB_MAX_RAMP_BARS = 64;

/** Smallest ramp step in BPM (TempoRamp::kMinStepBpm); the engine clamps below this. */
export const KB_MIN_RAMP_STEP_BPM = 1;

/** Tempo range the engine clamps to (kMinBpm, kMaxBpm in metronome_types.h). */
export const KB_BPM_BOUNDS = {
  min: 20,
  max: 400,
} as const;

/** Subdivisions per beat (Metronome::kMinSubdivision, kMaxSubdivision); clamped. */
export const KB_SUBDIVISION_BOUNDS = {
  min: 1,
  max: 16,
} as const;

/** Initial sound ids (Metronome::kDefaultNormalSound, kDefaultAccentSound). */
export const KB_DEFAULT_SOUNDS = {
  normal: 4,
  accent: 4,
} as const;

/** Click volume multiplier range (Metronome::kMinVolume, kMaxVolume); the engine clamps to it. */
export const KB_VOLUME_BOUNDS = {
  min: 0,
  max: 2,
} as const;

/** Linear stem and master gain range (Mixer::kMinGain, kMaxGain); the engine clamps to it. */
export const KB_MIXER_GAIN_BOUNDS = {
  min: 0,
  max: 2,
} as const;

export const KB_MIXER_RATE_BOUNDS = {
  min: 0.5,
  max: 1,
} as const;

export const KB_MIXER_UNITY_RATE = 1;

export const KB_MIXER_PITCH_BOUNDS = {
  min: -6,
  max: 6,
} as const;

/** Longest play or mute run in bars (Metronome::kMaxMuteBars); clamped above. */
export const KB_MAX_MUTE_BARS = 16;

/** Play and mute run bounds in bars (Metronome::kMinMuteBars, kMaxMuteBars); clamped. */
export const KB_MUTE_BARS_BOUNDS = {
  min: 1,
  max: 16,
} as const;

/**
 * Time-signature denominators the engine accepts (Metronome::kDenominators,
 * SPEC §17 D1). Anything else leaves the engine's current denominator in place.
 */
export const KB_DENOMINATORS = [2, 4, 8, 16] as const;
export type KbDenominator = (typeof KB_DENOMINATORS)[number];

/** Poly-row beat count the engine holds (Metronome::kMinPolyBeats..kMaxPolyBeats); it clamps outside. */
export const KB_POLY_BEATS_BOUNDS = {
  min: 2,
  max: 16,
} as const;

/** kb_metronome_set_poly_against's default (KB_POLY_AGAINST_BAR): the cycle spans the bar and follows the meter. */
export const KB_POLY_AGAINST_BAR = 0;

/** kb_metronome_poly_downbeat_phase when there is no poly cycle to place (KB_POLY_PHASE_NONE). */
export const KB_POLY_PHASE_NONE = -1;

/** Explicit poly cycle lengths in main beats (Metronome::kMinPolyAgainst..kMaxPolyAgainst); the engine ignores others. */
export const KB_POLY_AGAINST_BOUNDS = {
  min: 1,
  max: 16,
} as const;

/** Count-in bar choices (Metronome::kCountInBarChoices); 0 is off, anything else is ignored. */
export const KB_COUNT_IN_BARS = [0, 1, 2, 4] as const;
export type KbCountInBars = (typeof KB_COUNT_IN_BARS)[number];

/** The count-in choice that means off (Metronome::kCountInOff). */
export const KB_COUNT_IN_OFF = 0;

/** Sound id a distinct count-in uses until set (Metronome::kDefaultCountInSound). */
export const KB_DEFAULT_COUNT_IN_SOUND = 1;

/** Tempo-ramp time bounds the engine clamps to (TempoRamp::kMinSeconds, kMaxSeconds). */
export const KB_RAMP_SECONDS_BOUNDS = {
  min: 1,
  max: 3600,
} as const;

/** Denominator BPM is referenced to (Metronome::kBpmReferenceDenominator): quarter note. */
export const KB_BPM_REFERENCE_DENOMINATOR = 4;

/**
 * Metronome sound ids, indexed by native sound id (SPEC §5.3, §13.7). Lowercase
 * engine tokens; display casing is a §12 concern, not an engine constant.
 */
export const KB_SOUND_NAMES = ['beep', 'woodblock', 'click', 'tom', 'tick', 'cowbell'] as const;
export type KbSoundName = (typeof KB_SOUND_NAMES)[number];

/** kb_result codes. */
export const KB_RESULT = {
  KB_OK: 0,
  KB_ERROR_INVALID_ARGUMENT: 1,
  KB_ERROR_DEVICE_INIT_FAILED: 2,
  KB_ERROR_DEVICE_START_FAILED: 3,
  KB_ERROR_BUSY: 4,
  KB_ERROR_INTERNAL: 5,
  KB_ERROR_NO_SPACE: 6,
  KB_ERROR_TOO_LONG: 7,
  KB_ERROR_SILENT: 8,
} as const;
export type KB_RESULT = (typeof KB_RESULT)[keyof typeof KB_RESULT];

/** kb_accent enum. */
export const KB_ACCENT = {
  KB_ACCENT_MUTED: 0,
  KB_ACCENT_NORMAL: 1,
  KB_ACCENT_ACCENTED: 2,
} as const;
export type KB_ACCENT = (typeof KB_ACCENT)[keyof typeof KB_ACCENT];

/** kb_ramp_unit enum. */
export const KB_RAMP_UNIT = {
  KB_RAMP_BARS: 0,
  KB_RAMP_SECONDS: 1,
  KB_RAMP_MINUTES: 2,
} as const;
export type KB_RAMP_UNIT = (typeof KB_RAMP_UNIT)[keyof typeof KB_RAMP_UNIT];

/** kb_ramp_state enum (kb_metronome_ramp_state). */
export const KB_RAMP_STATE = {
  KB_RAMP_STATE_OFF: 0,
  KB_RAMP_STATE_STEPPING: 1,
  KB_RAMP_STATE_AT_TARGET: 2,
} as const;
export type KB_RAMP_STATE = (typeof KB_RAMP_STATE)[keyof typeof KB_RAMP_STATE];

/** kb_mixdown_state enum. */
export const KB_MIXDOWN_STATE = {
  KB_MIXDOWN_STATE_IDLE: 0,
  KB_MIXDOWN_STATE_RUNNING: 1,
  KB_MIXDOWN_STATE_DONE: 2,
  KB_MIXDOWN_STATE_FAILED: 3,
  KB_MIXDOWN_STATE_CANCELLED: 4,
} as const;
export type KB_MIXDOWN_STATE = (typeof KB_MIXDOWN_STATE)[keyof typeof KB_MIXDOWN_STATE];

/** kb_metronome_slot enum (kb_metronome_select_slot): which metronome the kb_metronome_* calls address. */
export const KB_METRONOME_SLOT = {
  KB_METRONOME_SLOT_STANDALONE: 0,
  KB_METRONOME_SLOT_PLAY_ALONG: 1,
} as const;
export type KB_METRONOME_SLOT = (typeof KB_METRONOME_SLOT)[keyof typeof KB_METRONOME_SLOT];

/** Mixdown WAV channels (KB_MIXDOWN_CHANNELS); its rate is the engine's. */
export const KB_MIXDOWN_CHANNELS = 2;

/** Mixdown WAV sample width (KB_MIXDOWN_BITS_PER_SAMPLE). */
export const KB_MIXDOWN_BITS_PER_SAMPLE = 16;

/** Custom click sound slots (KB_CUSTOM_SOUND_SLOTS); slot n is sound id KB_SOUND_NAMES.length + n. */
export const KB_CUSTOM_SOUND_SLOTS = 2;

/** Longest custom click sound, in seconds (KB_MAX_CUSTOM_SOUND_SECONDS). */
export const KB_MAX_CUSTOM_SOUND_SECONDS = 2;

/** Slowest bpm kb_fit_constant_tempo accepts (KB_CONSTANT_TEMPO_MIN_BPM). */
export const KB_CONSTANT_TEMPO_MIN_BPM = 30;

/** Fastest bpm kb_fit_constant_tempo accepts (KB_CONSTANT_TEMPO_MAX_BPM). */
export const KB_CONSTANT_TEMPO_MAX_BPM = 300;

/** Fewest beats kb_fit_constant_tempo fits (KB_CONSTANT_TEMPO_MIN_BEATS). */
export const KB_CONSTANT_TEMPO_MIN_BEATS = 2;

/** Metronome output-latency offset range, in ms (kb_metronome_set_latency_offset). */
export const KB_LATENCY_OFFSET_MS_BOUNDS = {
  min: -300,
  max: 300,
} as const;

/** Output routes keyed by family alone, with no device identity (Keying.FIXED in OutputRoutes.kt). */
export const KB_FIXED_OUTPUT_ROUTES = [
  { id: 'speaker', kind: 'speaker' },
  { id: 'earpiece', kind: 'other' },
  { id: 'wired', kind: 'wired' },
  { id: 'bt-le-broadcast', kind: 'bluetooth' },
] as const;

/** Bar-phase range for the beat sweep (kb_metronome_bar_phase). */
export const KB_BAR_PHASE_BOUNDS = {
  min: 0,
  max: 1,
  maxExclusive: true,
} as const;

/** One packed field of kb_tuner_snapshot. */
export interface KbTunerField {
  readonly offset: number;
  readonly width: number;
  readonly signed: boolean;
  readonly scale: number;
}

/**
 * kb_tuner_snapshot bit layout (SPEC §13.2). LSB-first packed fields; decode in
 * src/host/snapshot.ts reads these so it cannot drift from Tuner::PackSnapshot.
 */
export const KB_TUNER_SNAPSHOT_FIELDS = {
  note: { offset: 0, width: 16, signed: true, scale: 1 },
  cents: { offset: 16, width: 16, signed: true, scale: 100 },
  confidence: { offset: 32, width: 16, signed: false, scale: 10000 },
} as const;

/** Most strings a tuning may carry (KB_TUNER_MAX_STRINGS). */
export const KB_TUNER_MAX_STRINGS = 12;

/** kb_tuner_set_target_string argument selecting auto mode (KB_TUNER_AUTO_STRING). */
export const KB_TUNER_AUTO_STRING = -1;

/** kb_tuner_state string fields when there is none (KB_TUNER_NO_STRING). */
export const KB_TUNER_NO_STRING = -1;

/** kb_tuner_state.target_midi when no note is held (KB_TUNER_NO_NOTE). */
export const KB_TUNER_NO_NOTE = -1;

/** in_tune_ratio from which the current string counts as tuned (KB_TUNER_TUNED_RATIO). */
export const KB_TUNER_TUNED_RATIO = 0.95;

/** A4 reference range and default, in Hz (TuningMode); kb_tuner_set_a4 clamps to it. */
export const KB_TUNER_A4_HZ = {
  min: 415,
  max: 466,
  default: 440,
} as const;

/**
 * Longest the tuner's analysis thread sleeps between setter-queue drains, in
 * microseconds (Tuner::kIdleSleepMicros). A KB_ERROR_BUSY retry waits this long.
 */
export const KB_TUNER_IDLE_SLEEP_MICROS = 2000;

/** kb_tuner_instrument enum: selects the in-tune window table. */
export const KB_TUNER_INSTRUMENT = {
  KB_TUNER_INSTRUMENT_GUITAR: 0,
  KB_TUNER_INSTRUMENT_BASS: 1,
  KB_TUNER_INSTRUMENT_UKULELE: 2,
  KB_TUNER_INSTRUMENT_OTHER: 3,
} as const;
export type KB_TUNER_INSTRUMENT = (typeof KB_TUNER_INSTRUMENT)[keyof typeof KB_TUNER_INSTRUMENT];

/** kb_tuning_status enum. */
export const KB_TUNING_STATUS = {
  KB_TUNING_NOT_MEASURED: 0,
  KB_TUNING_TOO_LOW: 1,
  KB_TUNING_IN_TUNE: 2,
  KB_TUNING_TOO_HIGH: 3,
} as const;
export type KB_TUNING_STATUS = (typeof KB_TUNING_STATUS)[keyof typeof KB_TUNING_STATUS];

/** kb_wrong_string enum: side of the target the heard string lies on. */
export const KB_WRONG_STRING = {
  KB_WRONG_STRING_NONE: 0,
  KB_WRONG_STRING_BELOW: 1,
  KB_WRONG_STRING_ABOVE: 2,
} as const;
export type KB_WRONG_STRING = (typeof KB_WRONG_STRING)[keyof typeof KB_WRONG_STRING];

/** Tone voices (KB_TONE_VOICE_*); every kb_tone_* call names one. */
export const KB_TONE_VOICE = {
  KB_TONE_VOICE_DRONE: 0,
  KB_TONE_VOICE_NOTE: 1,
} as const;
export type KB_TONE_VOICE = (typeof KB_TONE_VOICE)[keyof typeof KB_TONE_VOICE];

/** kb_tone_voicing enum: the chord over the (raised) root. */
export const KB_TONE_VOICING = {
  KB_TONE_VOICING_ROOT: 0,
  KB_TONE_VOICING_ROOT_FIFTH: 1,
  KB_TONE_VOICING_MAJOR: 2,
  KB_TONE_VOICING_MINOR: 3,
  KB_TONE_VOICING_DIMINISHED: 4,
} as const;
export type KB_TONE_VOICING = (typeof KB_TONE_VOICING)[keyof typeof KB_TONE_VOICING];

/** kb_tone_timbre enum. */
export const KB_TONE_TIMBRE = {
  KB_TONE_TIMBRE_SINE: 0,
  KB_TONE_TIMBRE_SOFT: 1,
  KB_TONE_TIMBRE_REED: 2,
  KB_TONE_TIMBRE_ORGAN: 3,
  KB_TONE_TIMBRE_PIANO: 4,
  KB_TONE_TIMBRE_PAD: 5,
  KB_TONE_TIMBRE_GUITAR: 6,
  KB_TONE_TIMBRE_STRINGS: 7,
} as const;
export type KB_TONE_TIMBRE = (typeof KB_TONE_TIMBRE)[keyof typeof KB_TONE_TIMBRE];

/** Display names by KB_TONE_TIMBRE value (KB_TONE_TIMBRE_NAMES). */
export const KB_TONE_TIMBRE_NAMES = ['Sine', 'Soft', 'Reed', 'Organ', 'Piano', 'Pad', 'Guitar', 'Strings'] as const;

/** Whether each KB_TONE_TIMBRE plays recordings once loaded (KB_TONE_TIMBRE_SAMPLED). */
export const KB_TONE_TIMBRE_SAMPLED = [false, false, false, false, true, false, true, true] as const;

/** Each sampled KB_TONE_TIMBRE's folder under the shipped instruments directory; '' when synthesised (KB_TONE_TIMBRE_ASSETS). */
export const KB_TONE_TIMBRE_ASSETS = ['', '', '', '', 'piano', '', 'guitar', 'strings'] as const;

/** Whether each KB_TONE_TIMBRE's held note decays to a quiet ring (KB_TONE_TIMBRE_HOLDS_QUIETLY). */
export const KB_TONE_TIMBRE_HOLDS_QUIETLY = [false, false, false, false, true, false, true, false] as const;

/** The KB_TONE_TIMBRE a stored setting maps to, by KB_TONE_TIMBRE value (KB_TONE_TIMBRE_SUCCESSORS). */
export const KB_TONE_TIMBRE_SUCCESSORS = [0, 5, 7, 5, 4, 5, 6, 7] as const;

/** The KB_TONE_TIMBRE values an instrument choice offers, in order (KB_TONE_PICKER_TIMBRES). */
export const KB_TONE_PICKER_TIMBRES = [4, 5, 6, 7, 0] as const;

/** Pure interval ratios by semitones above the root, unison to octave (KB_TONE_INTERVAL_NUMERATORS / KB_TONE_INTERVAL_DENOMINATORS). */
export const KB_TONE_INTERVAL_RATIOS = [
  { numerator: 1, denominator: 1 },
  { numerator: 16, denominator: 15 },
  { numerator: 9, denominator: 8 },
  { numerator: 6, denominator: 5 },
  { numerator: 5, denominator: 4 },
  { numerator: 4, denominator: 3 },
  { numerator: 45, denominator: 32 },
  { numerator: 3, denominator: 2 },
  { numerator: 8, denominator: 5 },
  { numerator: 5, denominator: 3 },
  { numerator: 16, denominator: 9 },
  { numerator: 15, denominator: 8 },
  { numerator: 2, denominator: 1 },
] as const;

/** Root a voice sounds until set (KB_TONE_DEFAULT_NOTE). */
export const KB_TONE_DEFAULT_NOTE = 57;

/** Level a voice sounds at until set (KB_TONE_DEFAULT_LEVEL). */
export const KB_TONE_DEFAULT_LEVEL = 0.5;

/** kb_tone_get_* for a null engine or bad voice (KB_TONE_NO_SETTING). */
export const KB_TONE_NO_SETTING = -1;

/** Tone setter calls the queue holds before KB_ERROR_BUSY (KB_TONE_QUEUE_CALLS). */
export const KB_TONE_QUEUE_CALLS = 63;

/** MIDI root range kb_tone_set_note accepts. */
export const KB_TONE_NOTE_BOUNDS = {
  min: 0,
  max: 127,
} as const;

/** Linear level range kb_tone_set_level clamps to. */
export const KB_TONE_LEVEL_BOUNDS = {
  min: 0,
  max: 1,
} as const;

/** Fine-tune range in cents (KB_TONE_MAX_CENTS). */
export const KB_TONE_FINE_CENTS_BOUNDS = {
  min: -50,
  max: 50,
} as const;

/** Detune range in cents (KB_TONE_MAX_DETUNE_CENTS). */
export const KB_TONE_DETUNE_CENTS_BOUNDS = {
  min: -100,
  max: 100,
} as const;

/** Rate a detune change glides at (KB_TONE_DETUNE_CENTS_PER_SECOND). */
export const KB_TONE_DETUNE_CENTS_PER_SECOND = 1000;

/** Longest kb_tone_play note, in ms (KB_TONE_MAX_NOTE_MS). */
export const KB_TONE_MAX_NOTE_MS = 10000;

/** The JSI global that evaluates a verified tool by id (kEvalVerifiedToolKey). */
export const KB_EVAL_VERIFIED_TOOL_KEY = '__kitbagEvalVerifiedTool';

/** Keys of the object __kitbagEvalVerifiedTool returns when it refuses to evaluate. */
export const KB_TOOL_REFUSAL_KEY = 'refused';
export const KB_TOOL_REFUSAL_DETAIL_KEY = 'detail';

/** Refusal codes, returned under KB_TOOL_REFUSAL_KEY, and eval, thrown as "E_TOOL_EVAL: tool:<id> <detail>" (kToolError*). */
export const KB_TOOL_ERROR = {
  argument: 'E_TOOL_ARGUMENT',
  notVerified: 'E_TOOL_NOT_VERIFIED',
  runtimeVersion: 'E_TOOL_RUNTIME_VERSION',
  notBytecode: 'E_TOOL_NOT_BYTECODE',
  manifestVersion: 'E_TOOL_MANIFEST_VERSION',
  bytecodeVersion: 'E_TOOL_BYTECODE_VERSION',
  eval: 'E_TOOL_EVAL',
} as const;
export type KB_TOOL_ERROR = (typeof KB_TOOL_ERROR)[keyof typeof KB_TOOL_ERROR];

/** Codes KitbagTools rejects with and install events fail with (ToolRejection in ToolRejected.kt). */
export const KB_TOOL_REJECTION = {
  badId: 'E_TOOL_BAD_ID',
  notInstalled: 'E_TOOL_NOT_INSTALLED',
  zip: 'E_TOOL_ZIP',
  manifest: 'E_TOOL_MANIFEST',
  untrustedKey: 'E_TOOL_UNTRUSTED_KEY',
  signature: 'E_TOOL_SIGNATURE',
  files: 'E_TOOL_FILES',
  wrongTool: 'E_TOOL_WRONG_TOOL',
  pins: 'E_TOOL_PINS',
  io: 'E_TOOL_IO',
  handoff: 'E_TOOL_HANDOFF',
  internal: 'E_TOOL_INTERNAL',
  cancelled: 'E_TOOL_CANCELLED',
  index: 'E_TOOL_INDEX',
  otherRelease: 'E_TOOL_OTHER_RELEASE',
  notInIndex: 'E_TOOL_NOT_IN_INDEX',
  notBundled: 'E_TOOL_NOT_BUNDLED',
  notAsIndexed: 'E_TOOL_NOT_AS_INDEXED',
  downloadsOff: 'E_TOOL_DOWNLOADS_OFF',
  rollback: 'E_TOOL_ROLLBACK',
  incompatible: 'E_TOOL_INCOMPATIBLE',
  noSpace: 'E_TOOL_NO_SPACE',
  offline: 'E_TOOL_OFFLINE',
  download: 'E_TOOL_DOWNLOAD',
  notHttps: 'E_TOOL_NOT_HTTPS',
  tooManyRedirects: 'E_TOOL_TOO_MANY_REDIRECTS',
  tooLarge: 'E_TOOL_TOO_LARGE',
  status: 'E_TOOL_STATUS',
  revoked: 'E_TOOL_REVOKED',
  stopped: 'E_TOOL_STOPPED',
  paused: 'E_TOOL_PAUSED',
  withdrawn: 'E_TOOL_WITHDRAWN',
} as const;
export type KB_TOOL_REJECTION = (typeof KB_TOOL_REJECTION)[keyof typeof KB_TOOL_REJECTION];

/** Stages of a KitbagTools install event (ToolInstallStage in ToolInstallCodes.kt). */
export const KB_TOOL_INSTALL_STAGE = {
  downloading: 'TOOL_STAGE_DOWNLOADING',
  retrying: 'TOOL_STAGE_RETRYING',
  checking: 'TOOL_STAGE_CHECKING',
  installing: 'TOOL_STAGE_INSTALLING',
  installed: 'TOOL_STAGE_INSTALLED',
  failed: 'TOOL_STAGE_FAILED',
  cancelled: 'TOOL_STAGE_CANCELLED',
} as const;
export type KB_TOOL_INSTALL_STAGE = (typeof KB_TOOL_INSTALL_STAGE)[keyof typeof KB_TOOL_INSTALL_STAGE];

/** States of the Tool downloads switch (ToolDownloads in ToolInstallCodes.kt). */
export const KB_TOOL_DOWNLOADS = {
  unasked: 'TOOL_DOWNLOADS_UNASKED',
  on: 'TOOL_DOWNLOADS_ON',
  off: 'TOOL_DOWNLOADS_OFF',
} as const;
export type KB_TOOL_DOWNLOADS = (typeof KB_TOOL_DOWNLOADS)[keyof typeof KB_TOOL_DOWNLOADS];

/** Why an installed tool is not plainly on (ToolLifecycle in ToolInstallCodes.kt). */
export const KB_TOOL_LIFECYCLE = {
  needsUpdate: 'TOOL_LIFECYCLE_NEEDS_UPDATE',
  pausedByKitbag: 'TOOL_LIFECYCLE_PAUSED_BY_KITBAG',
  withdrawn: 'TOOL_LIFECYCLE_WITHDRAWN',
  stopped: 'TOOL_LIFECYCLE_STOPPED',
} as const;
export type KB_TOOL_LIFECYCLE = (typeof KB_TOOL_LIFECYCLE)[keyof typeof KB_TOOL_LIFECYCLE];

/** Outcomes of a tool status check (ToolStatusCheck in ToolInstallCodes.kt). */
export const KB_TOOL_STATUS_CHECK = {
  accepted: 'TOOL_STATUS_CHECK_ACCEPTED',
  unchanged: 'TOOL_STATUS_CHECK_UNCHANGED',
  rejected: 'TOOL_STATUS_CHECK_REJECTED',
  offline: 'TOOL_STATUS_CHECK_OFFLINE',
} as const;
export type KB_TOOL_STATUS_CHECK = (typeof KB_TOOL_STATUS_CHECK)[keyof typeof KB_TOOL_STATUS_CHECK];

/** Which build is running: GitHub downloads tools, F-Droid compiles them in (Distribution in Distribution.kt). */
export const KB_DISTRIBUTION = {
  github: 'DISTRIBUTION_GITHUB',
  fdroid: 'DISTRIBUTION_FDROID',
} as const;
export type KB_DISTRIBUTION = (typeof KB_DISTRIBUTION)[keyof typeof KB_DISTRIBUTION];
