import type {
  Bounds,
  EnumMember,
  NativeConstants,
  StringConstant,
  ToneConstants,
  TunerField,
} from './native-types.ts';

function renderEnum(name: string, members: readonly EnumMember[]): string {
  const lines = members.map((mem) => `  ${mem.name}: ${String(mem.value)},`);
  return (
    `export const ${name} = {\n${lines.join('\n')}\n} as const;\n` +
    `export type ${name} = (typeof ${name})[keyof typeof ${name}];\n`
  );
}

function renderBounds(name: string, bounds: Bounds): string {
  return (
    `export const ${name} = {\n  min: ${String(bounds.min)},\n` +
    `  max: ${String(bounds.max)},\n} as const;\n`
  );
}

function renderField(field: TunerField): string {
  return (
    `{ offset: ${String(field.offset)}, width: ${String(field.width)}, ` +
    `signed: ${String(field.signed)}, scale: ${String(field.scale)} }`
  );
}

function renderStrings(name: string, members: readonly StringConstant[]) {
  const lines = members.map(
    (m) =>
      `  ${m.name.charAt(0).toLowerCase()}${m.name.slice(1)}: '${m.value}',`,
  );
  return (
    `export const ${name} = {\n${lines.join('\n')}\n} as const;\n` +
    `export type ${name} = (typeof ${name})[keyof typeof ${name}];\n`
  );
}

function renderFixedRoutes(routes: NativeConstants['fixedOutputRoutes']) {
  return routes
    .map(({ id, kind }) => `  { id: '${id}', kind: '${kind}' },`)
    .join('\n');
}

function symmetric(max: number): Bounds {
  return { min: -max, max };
}

function list(values: readonly (number | boolean)[]): string {
  return values.map(String).join(', ');
}

function quoted(values: readonly string[]): string {
  return values.map((v) => `'${v}'`).join(', ');
}

function renderTone(t: ToneConstants): string {
  const names = quoted(t.timbreNames);
  const ratios = t.intervalRatios
    .map(
      (r) =>
        `  { numerator: ${String(r.numerator)}, denominator: ${String(r.denominator)} },`,
    )
    .join('\n');
  return `/** Tone voices (KB_TONE_VOICE_*); every kb_tone_* call names one. */
${renderEnum('KB_TONE_VOICE', t.voice)}
/** kb_tone_voicing enum: the chord over the (raised) root. */
${renderEnum('KB_TONE_VOICING', t.voicing)}
/** kb_tone_timbre enum. */
${renderEnum('KB_TONE_TIMBRE', t.timbre)}
/** Display names by KB_TONE_TIMBRE value (KB_TONE_TIMBRE_NAMES). */
export const KB_TONE_TIMBRE_NAMES = [${names}] as const;

/** Whether each KB_TONE_TIMBRE plays recordings once loaded (KB_TONE_TIMBRE_SAMPLED). */
export const KB_TONE_TIMBRE_SAMPLED = [${list(t.timbreSampled)}] as const;

/** Each sampled KB_TONE_TIMBRE's folder under the shipped instruments directory; '' when synthesised (KB_TONE_TIMBRE_ASSETS). */
export const KB_TONE_TIMBRE_ASSETS = [${quoted(t.timbreAssets)}] as const;

/** Whether each KB_TONE_TIMBRE's held note decays to a quiet ring (KB_TONE_TIMBRE_HOLDS_QUIETLY). */
export const KB_TONE_TIMBRE_HOLDS_QUIETLY = [${list(t.timbreHoldsQuietly)}] as const;

/** The KB_TONE_TIMBRE a stored setting maps to, by KB_TONE_TIMBRE value (KB_TONE_TIMBRE_SUCCESSORS). */
export const KB_TONE_TIMBRE_SUCCESSORS = [${list(t.timbreSuccessors)}] as const;

/** The KB_TONE_TIMBRE values an instrument choice offers, in order (KB_TONE_PICKER_TIMBRES). */
export const KB_TONE_PICKER_TIMBRES = [${list(t.pickerTimbres)}] as const;

/** Pure interval ratios by semitones above the root, unison to octave (KB_TONE_INTERVAL_NUMERATORS / KB_TONE_INTERVAL_DENOMINATORS). */
export const KB_TONE_INTERVAL_RATIOS = [
${ratios}
] as const;

/** Root a voice sounds until set (KB_TONE_DEFAULT_NOTE). */
export const KB_TONE_DEFAULT_NOTE = ${String(t.defaultNote)};

/** Level a voice sounds at until set (KB_TONE_DEFAULT_LEVEL). */
export const KB_TONE_DEFAULT_LEVEL = ${String(t.defaultLevel)};

/** kb_tone_get_* for a null engine or bad voice (KB_TONE_NO_SETTING). */
export const KB_TONE_NO_SETTING = ${String(t.noSetting)};

/** Tone setter calls the queue holds before KB_ERROR_BUSY (KB_TONE_QUEUE_CALLS). */
export const KB_TONE_QUEUE_CALLS = ${String(t.queueCalls)};

/** MIDI root range kb_tone_set_note accepts. */
${renderBounds('KB_TONE_NOTE_BOUNDS', t.note)}
/** Linear level range kb_tone_set_level clamps to. */
${renderBounds('KB_TONE_LEVEL_BOUNDS', t.level)}
/** Fine-tune range in cents (KB_TONE_MAX_CENTS). */
${renderBounds('KB_TONE_FINE_CENTS_BOUNDS', symmetric(t.maxFineCents))}
/** Detune range in cents (KB_TONE_MAX_DETUNE_CENTS). */
${renderBounds('KB_TONE_DETUNE_CENTS_BOUNDS', symmetric(t.maxDetuneCents))}
/** Rate a detune change glides at (KB_TONE_DETUNE_CENTS_PER_SECOND). */
export const KB_TONE_DETUNE_CENTS_PER_SECOND = ${String(t.detuneCentsPerSecond)};

/** Longest kb_tone_play note, in ms (KB_TONE_MAX_NOTE_MS). */
export const KB_TONE_MAX_NOTE_MS = ${String(t.maxNoteMs)};
`;
}

/** Deterministic, prettier-free (`.gen.ts` is prettier-ignored) TS source. */
export function renderConstants(c: NativeConstants): string {
  const soundNames = c.soundNames.map((n) => `'${n}'`).join(', ');
  return `// GENERATED — DO NOT EDIT. Owners: native/audio_core, OutputRoutes.kt, cpp/KitbagToolEval.h, ToolRejected.kt, ToolInstallCodes.kt, Distribution.kt (SPEC §13.7).
// Regenerate: pnpm --filter @kitbag/core-native generate
// Verify (CI drift guard): pnpm --filter @kitbag/core-native generate:check
//
// Every value here is extracted from its owner's source, never retyped.
// Hand-edits are reverted by the next regenerate and fail generate:check.

/** Max beats a single measured grid may carry (KB_MAX_GRID_BEATS). */
export const KB_MAX_GRID_BEATS = ${String(c.maxGridBeats)};

/** Most groups a grid bar grouping may hold (KB_MAX_GRID_GROUPS). */
export const KB_MAX_GRID_GROUPS = ${String(c.maxGridGroups)};

/** kb_grid_rate: the click rate under a grid (kb_metronome_set_grid_rate). */
${renderEnum('KB_GRID_RATE', c.gridRate)}
/** Beat tracker version stamped on each successful analysis result (KB_BEAT_ANALYSIS_VERSION). */
export const KB_BEAT_ANALYSIS_VERSION = ${String(c.beatAnalysisVersion)};

/** Mixer track count (Mixer::kMaxTracks, SPEC §7.4). */
export const KB_MAX_TRACKS = ${String(c.maxTracks)};

/** Beats per bar the engine will hold (Metronome::kMaxBeats); it clamps above this. */
export const KB_MAX_BEATS = ${String(c.maxBeats)};

/** Shortest ramp in bars (TempoRamp::kMinBars); the engine clamps below this. */
export const KB_MIN_RAMP_BARS = ${String(c.minRampBars)};

/** Longest ramp in bars (TempoRamp::kMaxBars); the engine clamps above this. */
export const KB_MAX_RAMP_BARS = ${String(c.maxRampBars)};

/** Smallest ramp step in BPM (TempoRamp::kMinStepBpm); the engine clamps below this. */
export const KB_MIN_RAMP_STEP_BPM = ${String(c.minRampStepBpm)};

/** Tempo range the engine clamps to (kMinBpm, kMaxBpm in metronome_types.h). */
${renderBounds('KB_BPM_BOUNDS', c.bpm)}
/** Subdivisions per beat (Metronome::kMinSubdivision, kMaxSubdivision); clamped. */
${renderBounds('KB_SUBDIVISION_BOUNDS', c.subdivision)}
/** Initial sound ids (Metronome::kDefaultNormalSound, kDefaultAccentSound). */
export const KB_DEFAULT_SOUNDS = {
  normal: ${String(c.defaultSounds.normal)},
  accent: ${String(c.defaultSounds.accent)},
} as const;

/** Click volume multiplier range (Metronome::kMinVolume, kMaxVolume); the engine clamps to it. */
${renderBounds('KB_VOLUME_BOUNDS', c.volume)}
/** Linear stem and master gain range (Mixer::kMinGain, kMaxGain); the engine clamps to it. */
${renderBounds('KB_MIXER_GAIN_BOUNDS', c.mixerGain)}
${renderBounds('KB_MIXER_RATE_BOUNDS', c.mixerRate)}
export const KB_MIXER_UNITY_RATE = ${String(c.mixerUnityRate)};

${renderBounds('KB_MIXER_PITCH_BOUNDS', c.mixerPitch)}
/** Longest play or mute run in bars (Metronome::kMaxMuteBars); clamped above. */
export const KB_MAX_MUTE_BARS = ${String(c.muteBars.max)};

/** Play and mute run bounds in bars (Metronome::kMinMuteBars, kMaxMuteBars); clamped. */
${renderBounds('KB_MUTE_BARS_BOUNDS', c.muteBars)}
/**
 * Time-signature denominators the engine accepts (Metronome::kDenominators,
 * SPEC §17 D1). Anything else leaves the engine's current denominator in place.
 */
export const KB_DENOMINATORS = [${c.denominators.map(String).join(', ')}] as const;
export type KbDenominator = (typeof KB_DENOMINATORS)[number];

/** Poly-row beat count the engine holds (Metronome::kMinPolyBeats..kMaxPolyBeats); it clamps outside. */
export const KB_POLY_BEATS_BOUNDS = {
  min: ${String(c.minPolyBeats)},
  max: ${String(c.maxPolyBeats)},
} as const;

/** kb_metronome_set_poly_against's default (KB_POLY_AGAINST_BAR): the cycle spans the bar and follows the meter. */
export const KB_POLY_AGAINST_BAR = ${String(c.polyAgainstBar)};

/** kb_metronome_poly_downbeat_phase when there is no poly cycle to place (KB_POLY_PHASE_NONE). */
export const KB_POLY_PHASE_NONE = ${String(c.polyPhaseNone)};

/** Explicit poly cycle lengths in main beats (Metronome::kMinPolyAgainst..kMaxPolyAgainst); the engine ignores others. */
${renderBounds('KB_POLY_AGAINST_BOUNDS', c.polyAgainst)}
/** Count-in bar choices (Metronome::kCountInBarChoices); 0 is off, anything else is ignored. */
export const KB_COUNT_IN_BARS = [${c.countInBars.map(String).join(', ')}] as const;
export type KbCountInBars = (typeof KB_COUNT_IN_BARS)[number];

/** The count-in choice that means off (Metronome::kCountInOff). */
export const KB_COUNT_IN_OFF = ${String(c.countInOff)};

/** Sound id a distinct count-in uses until set (Metronome::kDefaultCountInSound). */
export const KB_DEFAULT_COUNT_IN_SOUND = ${String(c.defaultCountInSound)};

/** Tempo-ramp time bounds the engine clamps to (TempoRamp::kMinSeconds, kMaxSeconds). */
${renderBounds('KB_RAMP_SECONDS_BOUNDS', c.rampSeconds)}
/** Denominator BPM is referenced to (Metronome::kBpmReferenceDenominator): quarter note. */
export const KB_BPM_REFERENCE_DENOMINATOR = ${String(c.bpmReferenceDenominator)};

/**
 * Metronome sound ids, indexed by native sound id (SPEC §5.3, §13.7). Lowercase
 * engine tokens; display casing is a §12 concern, not an engine constant.
 */
export const KB_SOUND_NAMES = [${soundNames}] as const;
export type KbSoundName = (typeof KB_SOUND_NAMES)[number];

/** kb_result codes. */
${renderEnum('KB_RESULT', c.result)}
/** kb_accent enum. */
${renderEnum('KB_ACCENT', c.accent)}
/** kb_ramp_unit enum. */
${renderEnum('KB_RAMP_UNIT', c.rampUnit)}
/** kb_ramp_state enum (kb_metronome_ramp_state). */
${renderEnum('KB_RAMP_STATE', c.rampState)}
/** kb_mixdown_state enum. */
${renderEnum('KB_MIXDOWN_STATE', c.mixdownState)}
/** kb_metronome_slot enum (kb_metronome_select_slot): which metronome the kb_metronome_* calls address. */
${renderEnum('KB_METRONOME_SLOT', c.metronomeSlot)}
/** Mixdown WAV channels (KB_MIXDOWN_CHANNELS); its rate is the engine's. */
export const KB_MIXDOWN_CHANNELS = ${String(c.mixdownChannels)};

/** Mixdown WAV sample width (KB_MIXDOWN_BITS_PER_SAMPLE). */
export const KB_MIXDOWN_BITS_PER_SAMPLE = ${String(c.mixdownBitsPerSample)};

/** Custom click sound slots (KB_CUSTOM_SOUND_SLOTS); slot n is sound id KB_SOUND_NAMES.length + n. */
export const KB_CUSTOM_SOUND_SLOTS = ${String(c.customSoundSlots)};

/** Longest custom click sound, in seconds (KB_MAX_CUSTOM_SOUND_SECONDS). */
export const KB_MAX_CUSTOM_SOUND_SECONDS = ${String(c.maxCustomSoundSeconds)};

/** Slowest bpm kb_fit_constant_tempo accepts (KB_CONSTANT_TEMPO_MIN_BPM). */
export const KB_CONSTANT_TEMPO_MIN_BPM = ${String(c.constantTempoBpm.min)};

/** Fastest bpm kb_fit_constant_tempo accepts (KB_CONSTANT_TEMPO_MAX_BPM). */
export const KB_CONSTANT_TEMPO_MAX_BPM = ${String(c.constantTempoBpm.max)};

/** Fewest beats kb_fit_constant_tempo fits (KB_CONSTANT_TEMPO_MIN_BEATS). */
export const KB_CONSTANT_TEMPO_MIN_BEATS = ${String(c.constantTempoMinBeats)};

/** Metronome output-latency offset range, in ms (kb_metronome_set_latency_offset). */
export const KB_LATENCY_OFFSET_MS_BOUNDS = {
  min: ${String(c.latencyOffsetMsBounds.min)},
  max: ${String(c.latencyOffsetMsBounds.max)},
} as const;

/** Output routes keyed by family alone, with no device identity (Keying.FIXED in OutputRoutes.kt). */
export const KB_FIXED_OUTPUT_ROUTES = [
${renderFixedRoutes(c.fixedOutputRoutes)}
] as const;

/** Bar-phase range for the beat sweep (kb_metronome_bar_phase). */
export const KB_BAR_PHASE_BOUNDS = {
  min: ${String(c.barPhaseBounds.min)},
  max: ${String(c.barPhaseBounds.max)},
  maxExclusive: ${String(c.barPhaseBounds.maxExclusive)},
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
  note: ${renderField(c.tunerFields.note)},
  cents: ${renderField(c.tunerFields.cents)},
  confidence: ${renderField(c.tunerFields.confidence)},
} as const;

/** Most strings a tuning may carry (KB_TUNER_MAX_STRINGS). */
export const KB_TUNER_MAX_STRINGS = ${String(c.tunerMaxStrings)};

/** kb_tuner_set_target_string argument selecting auto mode (KB_TUNER_AUTO_STRING). */
export const KB_TUNER_AUTO_STRING = ${String(c.tunerAutoString)};

/** kb_tuner_state string fields when there is none (KB_TUNER_NO_STRING). */
export const KB_TUNER_NO_STRING = ${String(c.tunerNoString)};

/** kb_tuner_state.target_midi when no note is held (KB_TUNER_NO_NOTE). */
export const KB_TUNER_NO_NOTE = ${String(c.tunerNoNote)};

/** in_tune_ratio from which the current string counts as tuned (KB_TUNER_TUNED_RATIO). */
export const KB_TUNER_TUNED_RATIO = ${String(c.tunerTunedRatio)};

/** A4 reference range and default, in Hz (TuningMode); kb_tuner_set_a4 clamps to it. */
export const KB_TUNER_A4_HZ = {
  min: ${String(c.tunerA4Hz.min)},
  max: ${String(c.tunerA4Hz.max)},
  default: ${String(c.tunerA4Hz.default)},
} as const;

/**
 * Longest the tuner's analysis thread sleeps between setter-queue drains, in
 * microseconds (Tuner::kIdleSleepMicros). A KB_ERROR_BUSY retry waits this long.
 */
export const KB_TUNER_IDLE_SLEEP_MICROS = ${String(c.tunerIdleSleepMicros)};

/** kb_tuner_instrument enum: selects the in-tune window table. */
${renderEnum('KB_TUNER_INSTRUMENT', c.tunerInstrument)}
/** kb_tuning_status enum. */
${renderEnum('KB_TUNING_STATUS', c.tuningStatus)}
/** kb_wrong_string enum: side of the target the heard string lies on. */
${renderEnum('KB_WRONG_STRING', c.wrongString)}
${renderTone(c.tone)}
/** The JSI global that evaluates a verified tool by id (kEvalVerifiedToolKey). */
export const KB_EVAL_VERIFIED_TOOL_KEY = '${c.evalVerifiedToolKey}';

/** Keys of the object __kitbagEvalVerifiedTool returns when it refuses to evaluate. */
export const KB_TOOL_REFUSAL_KEY = '${c.toolRefusalKey}';
export const KB_TOOL_REFUSAL_DETAIL_KEY = '${c.toolRefusalDetailKey}';

/** Refusal codes, returned under KB_TOOL_REFUSAL_KEY, and eval, thrown as "E_TOOL_EVAL: tool:<id> <detail>" (kToolError*). */
${renderStrings('KB_TOOL_ERROR', c.toolErrors)}
/** Codes KitbagTools rejects with and install events fail with (ToolRejection in ToolRejected.kt). */
${renderStrings('KB_TOOL_REJECTION', c.toolRejections)}
/** Stages of a KitbagTools install event (ToolInstallStage in ToolInstallCodes.kt). */
${renderStrings('KB_TOOL_INSTALL_STAGE', c.toolInstallStages)}
/** States of the Tool downloads switch (ToolDownloads in ToolInstallCodes.kt). */
${renderStrings('KB_TOOL_DOWNLOADS', c.toolDownloads)}
/** Why an installed tool is not plainly on (ToolLifecycle in ToolInstallCodes.kt). */
${renderStrings('KB_TOOL_LIFECYCLE', c.toolLifecycles)}
/** Outcomes of a tool status check (ToolStatusCheck in ToolInstallCodes.kt). */
${renderStrings('KB_TOOL_STATUS_CHECK', c.toolStatusChecks)}
/** Which build is running: GitHub downloads tools, F-Droid compiles them in (Distribution in Distribution.kt). */
${renderStrings('KB_DISTRIBUTION', c.distributions)}`;
}
