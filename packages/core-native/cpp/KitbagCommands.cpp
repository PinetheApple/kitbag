#include "KitbagCommands.h"

#include <array>
#include <cassert>
#include <cmath>
#include <limits>
#include <mutex>
#include <optional>
#include <utility>

#include "KitbagEngine.h"
#include "kitbag_api.h"

namespace kitbag {

namespace {
std::mutex commandMutex;

// The engine's command ring takes one producer, but commands come from both the
// JS module thread and the foreground service; the lock lives until the call returns.
struct LockedEngine {
  std::lock_guard<std::mutex> lock{commandMutex};
  kb_engine* engine = kitbagEngine();
  operator kb_engine*() const { return engine; }  // NOLINT(google-explicit-constructor)
};

LockedEngine commandEngine() {
  assert(kitbagEngine() != nullptr && "command dispatched before kitbagInstall()");
  return {};
}

bool playAlongHeld = false;

void releasePlayAlong(kb_engine* engine) {
  if (std::exchange(playAlongHeld, false)) kb_engine_release(engine);
}

int32_t flag(bool value) { return value ? 1 : 0; }

// JS numbers arrive unchecked: casting NaN or an out-of-range double is undefined behaviour.
std::optional<int32_t> wholeInt32(double value) {
  constexpr auto kMin = static_cast<double>(std::numeric_limits<int32_t>::min());
  constexpr auto kMax = static_cast<double>(std::numeric_limits<int32_t>::max());
  if (!(value >= kMin && value <= kMax)) return std::nullopt;
  const auto whole = static_cast<int32_t>(value);
  if (static_cast<double>(whole) != value) return std::nullopt;
  return whole;
}

std::optional<uint64_t> wholeFrame(double value) {
  constexpr auto kMax = static_cast<double>(KB_MAX_EXACT_FRAME);
  if (!(value >= 0.0 && value <= kMax) || std::trunc(value) != value) return std::nullopt;
  return static_cast<uint64_t>(value);
}

// Metronome first, so a refused song start rolls back a count that is queued.
int32_t queueSongCountIn(uint64_t end, double beatFrames, int32_t beatsPerBar, bool startClick) {
  const LockedEngine engine = commandEngine();
  const int32_t counted =
      kb_metronome_slot_count_in_at(engine, KB_METRONOME_SLOT_STANDALONE, end, beatFrames,
                                    beatsPerBar, flag(startClick));
  if (counted != KB_OK) return counted;
  const int32_t queued = kb_mixer_play_at(engine, end);
  if (queued != KB_OK) kb_metronome_slot_stop(engine, KB_METRONOME_SLOT_STANDALONE);
  return queued;
}

int32_t startSelectedClick(const LockedEngine& engine) {
  const int32_t started = kb_engine_start(engine);
  if (started != KB_OK) kb_metronome_pause(engine);
  return started;
}

using ToneWhole = kb_result (*)(kb_engine*, int32_t, int32_t);
using ToneReal = kb_result (*)(kb_engine*, int32_t, double);

template <typename Queue>
int32_t soundTone(double voice, Queue queue) {
  const auto wholeVoice = wholeInt32(voice);
  if (!wholeVoice) return KB_ERROR_INVALID_ARGUMENT;
  const LockedEngine engine = commandEngine();
  const int32_t queued = queue(engine, *wholeVoice);
  if (queued != KB_OK) return queued;
  const int32_t started = kb_engine_start(engine);
  if (started != KB_OK) kb_tone_stop(engine, *wholeVoice);
  return started;
}

int32_t setToneWhole(double voice, double value, ToneWhole set) {
  const auto wholeVoice = wholeInt32(voice);
  const auto wholeValue = wholeInt32(value);
  if (!wholeVoice || !wholeValue) return KB_ERROR_INVALID_ARGUMENT;
  return set(commandEngine(), *wholeVoice, *wholeValue);
}

int32_t setToneReal(double voice, double value, ToneReal set) {
  const auto wholeVoice = wholeInt32(voice);
  if (!wholeVoice || !std::isfinite(value)) return KB_ERROR_INVALID_ARGUMENT;
  return set(commandEngine(), *wholeVoice, value);
}
}  // namespace

int32_t commandStart() { return kb_engine_start(commandEngine()); }
void commandStop() { kb_engine_stop(commandEngine()); }
int32_t commandHold() { return kb_engine_hold(commandEngine()); }
void commandRelease() { kb_engine_release(commandEngine()); }
void commandResetHolders() {
  const LockedEngine engine = commandEngine();
  kb_engine_reset_holders(engine);
  playAlongHeld = false;
}
int32_t commandPlayAlongHold() {
  const LockedEngine engine = commandEngine();
  const int32_t held = kb_engine_hold(engine);
  if (std::exchange(playAlongHeld, true)) kb_engine_release(engine);
  return held;
}
void commandPlayAlongRelease() { releasePlayAlong(commandEngine()); }

// Play intent first, then the device: kitbag_engine_hold_api.h's ordering rule.
int32_t commandMetronomeStart(double anchorFrame) {
  const LockedEngine engine = commandEngine();
  kb_metronome_start_at(engine, static_cast<uint64_t>(anchorFrame));
  const int32_t started = kb_engine_start(engine);
  if (started != KB_OK) kb_metronome_stop(engine);
  return started;
}
void commandMetronomeStop() { kb_metronome_stop(commandEngine()); }
void commandMetronomePause() { kb_metronome_pause(commandEngine()); }

int32_t commandMetronomeSelectSlot(int32_t slot) {
  const LockedEngine engine = commandEngine();
  kb_metronome_select_slot(engine, slot);
  if (kb_metronome_intends_to_play(engine) == 0) return KB_OK;
  return startSelectedClick(engine);
}
int32_t commandMetronomeAnchorExternal(double songPosSec, double atFrame, double bpm) {
  const auto frame = wholeFrame(atFrame);
  if (!frame || !std::isfinite(songPosSec) || !std::isfinite(bpm)) return KB_ERROR_INVALID_ARGUMENT;
  const LockedEngine engine = commandEngine();
  kb_metronome_anchor_external(engine, songPosSec, *frame, bpm);
  return startSelectedClick(engine);
}
int32_t commandMetronomeAnchorGrid(double songPosSec, double atFrame, double rate) {
  const auto frame = wholeFrame(atFrame);
  if (!frame || !std::isfinite(songPosSec) || !std::isfinite(rate) || rate <= 0.0)
    return KB_ERROR_INVALID_ARGUMENT;
  const LockedEngine engine = commandEngine();
  kb_metronome_anchor_grid(engine, songPosSec, *frame, rate);
  return startSelectedClick(engine);
}

// start_at only takes effect while stopped, so a stale Resume cannot restart a running
// click, and unlike start it keeps an anchor the app queued, which must still land.
int32_t commandStandaloneStartNow() {
  const LockedEngine engine = commandEngine();
  kb_metronome_slot_start_at(engine, KB_METRONOME_SLOT_STANDALONE,
                             kb_engine_frames_rendered(engine));
  const int32_t started = kb_engine_start(engine);
  if (started != KB_OK) kb_metronome_slot_pause(engine, KB_METRONOME_SLOT_STANDALONE);
  return started;
}
void commandStandalonePause() {
  kb_metronome_slot_pause(commandEngine(), KB_METRONOME_SLOT_STANDALONE);
}
void commandStandaloneStop() {
  kb_metronome_slot_stop(commandEngine(), KB_METRONOME_SLOT_STANDALONE);
}
void commandStandaloneSetTempo(double bpm) {
  kb_metronome_slot_set_tempo(commandEngine(), KB_METRONOME_SLOT_STANDALONE, bpm);
}
double commandStandaloneBpm() {
  return kb_metronome_slot_current_bpm(kitbagEngine(), KB_METRONOME_SLOT_STANDALONE);
}

void commandPlayAlongClickStop() {
  kb_metronome_slot_stop(commandEngine(), KB_METRONOME_SLOT_PLAY_ALONG);
}
void commandPlayAlongEnd() {
  const LockedEngine engine = commandEngine();
  kb_metronome_slot_stop(engine, KB_METRONOME_SLOT_PLAY_ALONG);
  kb_metronome_select_slot(engine, KB_METRONOME_SLOT_STANDALONE);
  releasePlayAlong(engine);
}

int32_t commandRigClickStart(double bpm, int32_t subdivision, double startFrame) {
  constexpr double kExactFrameLimit = static_cast<double>(int64_t{1} << 53);
  constexpr int64_t kRejectedFrame = -1;
  // Casting NaN or an out-of-range double to int64_t is undefined behaviour.
  const int64_t frame = startFrame >= 0.0 && startFrame < kExactFrameLimit
                            ? static_cast<int64_t>(startFrame)
                            : kRejectedFrame;
  const int32_t queued = kb_rig_click_start(commandEngine(), bpm, subdivision, frame);
  if (queued != KB_OK) return queued;
  const int32_t started = commandStart();
  if (started != KB_OK) kb_rig_click_stop(commandEngine());
  return started;
}
void commandRigClickStop() { kb_rig_click_stop(commandEngine()); }
bool commandRigClickIsActive() { return kb_rig_click_is_active(commandEngine()) != 0; }

void commandSetTempo(double bpm) { kb_metronome_set_tempo(commandEngine(), bpm); }

int32_t commandSetGrid(const double* beatTimesSec, int32_t count, const int32_t* downbeats,
                       int32_t downbeatCount, double anchorFrame) {
  return kb_metronome_set_grid(commandEngine(), beatTimesSec, count, downbeats, downbeatCount,
                               static_cast<uint64_t>(anchorFrame));
}

void commandClearGrid() { kb_metronome_clear_grid(commandEngine()); }
int32_t commandSetGridGrouping(const int32_t* sizes, int32_t count) {
  return kb_metronome_set_grid_grouping(commandEngine(), sizes, count);
}
int32_t commandSetGridRate(int32_t rate) {
  return kb_metronome_set_grid_rate(commandEngine(), rate);
}
int32_t commandSetGridDownbeats(const int32_t* downbeats, int32_t count) {
  return kb_metronome_set_grid_downbeats(commandEngine(), downbeats, count);
}
void commandFollowMixer(bool enabled) {
  kb_metronome_follow_mixer(commandEngine(), flag(enabled));
}

void commandSetBeats(int32_t beatsPerBar, int32_t denominator) {
  kb_metronome_set_beats(commandEngine(), beatsPerBar, denominator);
}
void commandSetSubdivision(int32_t subdivision) {
  kb_metronome_set_subdivision(commandEngine(), subdivision);
}
void commandSetSubdivisionAccents(int32_t subdivision, int32_t slotMask) {
  kb_metronome_set_subdivision_accents(commandEngine(), subdivision, slotMask);
}
void commandSetAccent(int32_t beatIndex, int32_t accent) {
  kb_metronome_set_accent(commandEngine(), beatIndex, accent);
}
void commandSetPoly(bool enabled, int32_t beats) {
  kb_metronome_set_poly(commandEngine(), flag(enabled), beats);
}
void commandSetPolyAccent(int32_t beatIndex, int32_t accent) {
  kb_metronome_set_poly_accent(commandEngine(), beatIndex, accent);
}
void commandSetPolyAgainst(int32_t mainBeats) {
  kb_metronome_set_poly_against(commandEngine(), mainBeats);
}
void commandSetSounds(int32_t normalSound, int32_t accentSound) {
  kb_metronome_set_sounds(commandEngine(), normalSound, accentSound);
}
void commandPreviewSound(int32_t sound, bool accented) {
  kb_metronome_preview_sound(commandEngine(), sound, flag(accented));
}
void commandSetCountIn(int32_t bars, bool distinct, int32_t sound) {
  kb_metronome_set_count_in(commandEngine(), bars, flag(distinct), sound);
}
void commandSetVolume(double volume) {
  kb_metronome_set_volume(commandEngine(), volume);
}
void commandSetLatencyOffset(double latencyMs) {
  kb_metronome_set_latency_offset(commandEngine(), latencyMs);
}

void commandSetRamp(
    bool enabled,
    double startBpm,
    double targetBpm,
    double stepBpm,
    double interval,
    int32_t unit,
    bool loop) {
  kb_metronome_set_ramp(commandEngine(), flag(enabled), startBpm, targetBpm,
                        stepBpm, interval, unit, flag(loop));
}
void commandSetBarMute(bool enabled, int32_t playBars, int32_t muteBars) {
  kb_metronome_set_bar_mute(commandEngine(), flag(enabled), playBars, muteBars);
}

int32_t commandLoadTrack(int32_t track, const char* path) {
  return kb_mixer_load_track(commandEngine(), track, path);
}
void commandUnloadTrack(int32_t track) { kb_mixer_unload_track(commandEngine(), track); }
void commandMixerSetGain(int32_t track, double gain) {
  kb_mixer_set_gain(commandEngine(), track, static_cast<float>(gain));
}
void commandMixerSetMute(int32_t track, bool muted) {
  kb_mixer_set_mute(commandEngine(), track, flag(muted));
}
void commandMixerSetSolo(int32_t track, bool soloed) {
  kb_mixer_set_solo(commandEngine(), track, flag(soloed));
}
void commandMixerSetMasterGain(double gain) {
  kb_mixer_set_master_gain(commandEngine(), static_cast<float>(gain));
}
double commandMixerMasterGain() { return kb_mixer_master_gain(commandEngine()); }
int32_t commandMixerPlay() {
  const LockedEngine engine = commandEngine();
  kb_mixer_play(engine);
  const int32_t started = kb_engine_start(engine);
  if (started != KB_OK) kb_mixer_pause(engine);
  return started;
}
void commandMixerPause() { kb_mixer_pause(commandEngine()); }
void commandMixerStop() { kb_mixer_stop(commandEngine()); }
void commandMixerSeek(double frame) {
  kb_mixer_seek(commandEngine(), static_cast<int64_t>(frame));
}
int32_t commandSongCountIn(double endFrame, double beatFrames, int32_t beatsPerBar,
                           bool startClick) {
  const auto end = wholeFrame(endFrame);
  if (!end) return KB_ERROR_INVALID_ARGUMENT;
  const int32_t queued = queueSongCountIn(*end, beatFrames, beatsPerBar, startClick);
  if (queued != KB_OK) return queued;
  const int32_t started = commandStart();
  if (started != KB_OK) {
    const LockedEngine engine = commandEngine();
    kb_metronome_slot_stop(engine, KB_METRONOME_SLOT_STANDALONE);
    kb_mixer_pause(engine);
  }
  return started;
}
void commandSongPause() {
  const LockedEngine engine = commandEngine();
  kb_metronome_slot_pause(engine, KB_METRONOME_SLOT_STANDALONE);
  kb_mixer_pause(engine);
}
void commandSongStop() {
  const LockedEngine engine = commandEngine();
  kb_metronome_slot_stop(engine, KB_METRONOME_SLOT_STANDALONE);
  kb_mixer_stop(engine);
}
int32_t commandMixerSetLoop(double startFrame, double endFrame) {
  return kb_mixer_set_loop(commandEngine(), static_cast<int64_t>(startFrame),
                           static_cast<int64_t>(endFrame));
}
int32_t commandMixerClearLoop() { return kb_mixer_clear_loop(commandEngine()); }
int32_t commandMixerSetRate(double rate) {
  return kb_mixer_set_rate(commandEngine(), static_cast<float>(rate));
}
double commandMixerRate() { return kb_mixer_rate(commandEngine()); }
int32_t commandMixerSetTrackPitch(double track, double semitones) {
  const auto wholeTrack = wholeInt32(track);
  const auto wholeSemitones = wholeInt32(semitones);
  if (!wholeTrack || !wholeSemitones) return KB_ERROR_INVALID_ARGUMENT;
  return kb_mixer_set_track_pitch(commandEngine(), *wholeTrack, *wholeSemitones);
}
int32_t commandMixerTrackPitch(double track) {
  const auto wholeTrack = wholeInt32(track);
  return wholeTrack ? kb_mixer_track_pitch(commandEngine(), *wholeTrack) : 0;
}
double commandMixerTrackFrames(double track) {
  const auto wholeTrack = wholeInt32(track);
  if (!wholeTrack) return 0.0;
  return static_cast<double>(kb_mixer_track_frames(commandEngine(), *wholeTrack));
}

// Under the command lock: the snapshot reads app-thread mixer state a
// concurrent load or setter would be writing.
int32_t commandMixdownStart(const char* path) { return kb_mixdown_start(commandEngine(), path); }
void commandMixdownCancel() { kb_mixdown_cancel(commandEngine()); }

// Under the command lock: kitbag_click_sound_api.h forbids overlapping a start, stop or hold.
int32_t commandLoadCustomSound(double slot, const char* path) {
  const auto wholeSlot = wholeInt32(slot);
  if (!wholeSlot) return KB_ERROR_INVALID_ARGUMENT;
  return kb_metronome_load_custom_sound(commandEngine(), *wholeSlot, path);
}
void commandClearCustomSound(double slot) {
  const auto wholeSlot = wholeInt32(slot);
  if (wholeSlot) kb_metronome_clear_custom_sound(commandEngine(), *wholeSlot);
}
bool commandCustomSoundLoaded(double slot) {
  const auto wholeSlot = wholeInt32(slot);
  return wholeSlot && kb_metronome_custom_sound_loaded(commandEngine(), *wholeSlot) != 0;
}

int32_t commandTunerStart() { return kb_tuner_start(commandEngine()); }
void commandTunerStop() { kb_tuner_stop(commandEngine()); }
int32_t commandTunerSetTuning(int32_t instrument, const int32_t* stringMidis, int32_t count) {
  return kb_tuner_set_tuning(commandEngine(), instrument, stringMidis, count);
}
int32_t commandTunerSetTargetString(int32_t stringIndex) {
  return kb_tuner_set_target_string(commandEngine(), stringIndex);
}
int32_t commandTunerSetTargetNote(int32_t midi) {
  return kb_tuner_set_target_note(commandEngine(), midi);
}
int32_t commandTunerSetChromatic() { return kb_tuner_set_chromatic(commandEngine()); }
int32_t commandTunerSetA4(double a4Hz) { return kb_tuner_set_a4(commandEngine(), a4Hz); }
int32_t commandTunerResetNotePresence(double pauseMs) {
  return kb_tuner_reset_note_presence(commandEngine(), pauseMs);
}

int32_t commandToneStart(double voice) { return soundTone(voice, kb_tone_start); }
int32_t commandTonePlay(double voice, double lengthMs) {
  if (!std::isfinite(lengthMs)) return KB_ERROR_INVALID_ARGUMENT;
  return soundTone(voice, [lengthMs](kb_engine* engine, int32_t wholeVoice) {
    return kb_tone_play(engine, wholeVoice, lengthMs);
  });
}
int32_t commandToneStop(double voice) {
  const auto wholeVoice = wholeInt32(voice);
  if (!wholeVoice) return KB_ERROR_INVALID_ARGUMENT;
  return kb_tone_stop(commandEngine(), *wholeVoice);
}
int32_t commandToneSetNote(double voice, double midiNote) {
  return setToneWhole(voice, midiNote, kb_tone_set_note);
}
int32_t commandToneSetInterval(double voice, double interval) {
  return setToneWhole(voice, interval, kb_tone_set_interval);
}
int32_t commandToneSetVoicing(double voice, double voicing) {
  return setToneWhole(voice, voicing, kb_tone_set_voicing);
}
int32_t commandToneSetTimbre(double voice, double timbre) {
  return setToneWhole(voice, timbre, kb_tone_set_timbre);
}
int32_t commandToneSetFineCents(double voice, double cents) {
  return setToneReal(voice, cents, kb_tone_set_fine_cents);
}
int32_t commandToneSetLevel(double voice, double level) {
  return setToneReal(voice, level, kb_tone_set_level);
}
// Decoding stays off the command lock so other commands never wait for it; the
// publish takes the lock like every other engine mutation from the app.
int32_t commandToneLoadInstrument(double timbre, const char* directory) {
  constexpr std::array<int32_t, KB_TONE_TIMBRES> kSampled = KB_TONE_TIMBRE_SAMPLED;
  const auto wholeTimbre = wholeInt32(timbre);
  if (!wholeTimbre || directory == nullptr) return KB_ERROR_INVALID_ARGUMENT;
  if (*wholeTimbre < 0 || *wholeTimbre >= KB_TONE_TIMBRES || kSampled[*wholeTimbre] == 0) {
    return KB_ERROR_INVALID_ARGUMENT;
  }
  if (kb_tone_instrument_loaded(kitbagEngine(), *wholeTimbre) != 0) return KB_OK;
  kb_tone_bank* bank = nullptr;
  const int32_t decoded = kb_tone_decode_instrument(kitbagEngine(), directory, &bank);
  if (decoded != KB_OK) return decoded;
  return kb_tone_publish_instrument(commandEngine(), *wholeTimbre, bank);
}

}  // namespace kitbag
