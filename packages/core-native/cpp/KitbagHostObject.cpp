#include "KitbagHostObject.h"

#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <limits>
#include <optional>
#include <string>
#include <string_view>

#include "kitbag_api.h"

namespace kitbag {

using facebook::jsi::PropNameID;
using facebook::jsi::Runtime;
using facebook::jsi::Value;

namespace {

struct TunerProp {
  const char* name;
  double (*read)(const kb_tuner_state&);
};

constexpr TunerProp kTunerProps[] = {
    {"tuner_measurement_id",
     [](const kb_tuner_state& s) { return static_cast<double>(s.measurement_id); }},
    {"tuner_can_hear_note",
     [](const kb_tuner_state& s) { return static_cast<double>(s.can_hear_note); }},
    {"tuner_current_string",
     [](const kb_tuner_state& s) { return static_cast<double>(s.current_string); }},
    {"tuner_possible_wrong_string",
     [](const kb_tuner_state& s) { return static_cast<double>(s.possible_wrong_string); }},
    {"tuner_wrong_string_direction",
     [](const kb_tuner_state& s) { return static_cast<double>(s.wrong_string_direction); }},
    {"tuner_status",
     [](const kb_tuner_state& s) { return static_cast<double>(s.tuning_status); }},
    {"tuner_target_midi",
     [](const kb_tuner_state& s) { return static_cast<double>(s.target_midi); }},
    {"tuner_measured_midi",
     [](const kb_tuner_state& s) { return s.measured_midi; }},
    {"tuner_error_cents",
     [](const kb_tuner_state& s) { return s.tuning_error_cents; }},
    {"tuner_in_tune_ratio",
     [](const kb_tuner_state& s) { return s.in_tune_ratio; }},
    {"tuner_in_tune_threshold_cents",
     [](const kb_tuner_state& s) { return s.in_tune_threshold_cents; }},
    {"tuner_listening_paused",
     [](const kb_tuner_state& s) { return static_cast<double>(s.listening_paused); }},
    {"tuner_no_sound_issue",
     [](const kb_tuner_state& s) { return static_cast<double>(s.no_sound_issue); }},
};

template <typename T, size_t N>
const T* FindProp(const T (&table)[N], const std::string& prop) {
  for (const T& entry : table) {
    if (prop == entry.name) return &entry;
  }
  return nullptr;
}

struct EngineProp {
  const char* name;
  double (*read)(const kb_engine*);
};

struct ClockReading {
  double frame;
  double monotonic_ns;
};

ClockReading ReadClockPair(const kb_engine* engine) {
  int64_t frame = 0;
  int64_t monotonic_ns = 0;
  if (kb_engine_clock_pair(engine, &frame, &monotonic_ns) != KB_OK) {
    const double none = std::numeric_limits<double>::quiet_NaN();
    return {none, none};
  }
  return {static_cast<double>(frame), static_cast<double>(monotonic_ns)};
}

using BoottimeMs = std::chrono::duration<double, std::milli>;
constexpr const char* kFrameAtBoottimeMs = "frame_at_boottime_ms";
// Half the int64 range: a double just under the full one can round past it.
constexpr BoottimeMs kCastableMs = std::chrono::nanoseconds::max() / 2;

double BoottimeNowMs(const kb_engine*) {
  return BoottimeMs(std::chrono::nanoseconds(kb_clock_boottime_ns())).count();
}

double SuspendedMs(const kb_engine*) {
  return BoottimeMs(std::chrono::nanoseconds(kb_clock_suspended_ns())).count();
}

// NaN for an instant that cannot be cast to int64 ns or a clock with no pair yet.
double FrameAtBoottimeMs(const kb_engine* engine, double boottime_ms) {
  const double none = std::numeric_limits<double>::quiet_NaN();
  if (!(boottime_ms >= 0.0 && boottime_ms < kCastableMs.count())) return none;
  const auto ns = std::chrono::duration_cast<std::chrono::nanoseconds>(BoottimeMs(boottime_ms));
  int64_t frame = 0;
  if (kb_engine_frame_at_boottime(engine, ns.count(), &frame) != KB_OK) return none;
  return static_cast<double>(frame);
}

constexpr EngineProp kEngineProps[] = {
    {"bar_muted",
     [](const kb_engine* e) { return static_cast<double>(kb_metronome_bar_muted(e)); }},
    {"bar_mute_position",
     [](const kb_engine* e) { return static_cast<double>(kb_metronome_bar_mute_position(e)); }},
    {"count_in_bar",
     [](const kb_engine* e) { return static_cast<double>(kb_metronome_count_in_bar(e)); }},
    {"count_in_bars_total",
     [](const kb_engine* e) { return static_cast<double>(kb_metronome_count_in_bars_total(e)); }},
    {"ramp_state",
     [](const kb_engine* e) { return static_cast<double>(kb_metronome_ramp_state(e)); }},
    {"ramp_next_bpm",
     [](const kb_engine* e) { return kb_metronome_ramp_next_bpm(e); }},
    {"ramp_remaining",
     [](const kb_engine* e) { return kb_metronome_ramp_remaining(e); }},
    {"ramp_step_progress",
     [](const kb_engine* e) { return kb_metronome_ramp_step_progress(e); }},
    {"clock_pair_frame",
     [](const kb_engine* e) { return ReadClockPair(e).frame; }},
    {"clock_pair_monotonic_ns",
     [](const kb_engine* e) { return ReadClockPair(e).monotonic_ns; }},
    {"boottime_ms", BoottimeNowMs},
    {"suspended_ms", SuspendedMs},
    {"mixdown_progress",
     [](const kb_engine* e) { return kb_mixdown_progress(e); }},
    {"mixdown_state",
     [](const kb_engine* e) { return static_cast<double>(kb_mixdown_current_state(e)); }},
};

// Must equal TONE_FIELD and TONE_DETUNE_CENTS_PREFIX in src/host/toneHost.ts.
struct ToneProp {
  std::string_view prefix;
  double (*read)(const kb_engine*, int32_t);
};

constexpr ToneProp kToneProps[] = {
    {"tone_sounding_",
     [](const kb_engine* e, int32_t v) { return static_cast<double>(kb_tone_is_sounding(e, v)); }},
    {"tone_note_",
     [](const kb_engine* e, int32_t v) { return static_cast<double>(kb_tone_get_note(e, v)); }},
    {"tone_interval_",
     [](const kb_engine* e, int32_t v) { return static_cast<double>(kb_tone_get_interval(e, v)); }},
    {"tone_voicing_",
     [](const kb_engine* e, int32_t v) { return static_cast<double>(kb_tone_get_voicing(e, v)); }},
    {"tone_timbre_",
     [](const kb_engine* e, int32_t v) { return static_cast<double>(kb_tone_get_timbre(e, v)); }},
    {"tone_level_", [](const kb_engine* e, int32_t v) { return kb_tone_get_level(e, v); }},
};
constexpr std::string_view kToneDetuneCents = "tone_detune_cents_";
constexpr int32_t kOneDigitVoices = 10;
static_assert(KB_TONE_VOICES <= kOneDigitVoices, "a tone property names its voice in one digit");

std::optional<int32_t> ToneVoice(const std::string& prop, std::string_view prefix) {
  if (prop.size() != prefix.size() + 1 || prop.compare(0, prefix.size(), prefix) != 0) {
    return std::nullopt;
  }
  const int32_t voice = prop.back() - '0';
  if (voice < 0 || voice >= KB_TONE_VOICES) return std::nullopt;
  return voice;
}

constexpr const char* kPropertyNames[] = {
    "bar_phase",       "current_beat",    "current_poly_beat", "counting_in",
    "current_bpm",     "frames_rendered", "tuner_snapshot",    "player_position",
    "mixer_position",  "mixer_playing",   "engine_sample_rate",
    "poly_downbeat_phase"};

double Read(kb_engine* engine, const std::string& prop, bool* found) {
  *found = true;
  if (prop == "bar_phase") return kb_metronome_bar_phase(engine);
  if (prop == "current_beat") return kb_metronome_current_beat(engine);
  if (prop == "current_poly_beat") return kb_metronome_current_poly_beat(engine);
  if (prop == "poly_downbeat_phase") {
    return kb_metronome_poly_downbeat_phase(engine);
  }
  if (prop == "counting_in") return kb_metronome_counting_in(engine);
  if (prop == "current_bpm") return kb_metronome_current_bpm(engine);
  if (prop == "frames_rendered") {
    return static_cast<double>(kb_engine_frames_rendered(engine));
  }
  if (prop == "tuner_snapshot") {
    return static_cast<double>(kb_tuner_snapshot(engine));
  }
  if (prop == "player_position") {
    return static_cast<double>(kb_player_position(engine));
  }
  if (prop == "mixer_position") {
    return static_cast<double>(kb_mixer_position(engine));
  }
  if (prop == "mixer_playing") return kb_mixer_is_playing(engine);
  if (prop == "engine_sample_rate") return kb_engine_sample_rate(engine);
  if (const EngineProp* entry = FindProp(kEngineProps, prop)) {
    return entry->read(engine);
  }
  for (const ToneProp& entry : kToneProps) {
    if (const auto voice = ToneVoice(prop, entry.prefix)) return entry.read(engine, *voice);
  }
  if (const TunerProp* tuner = FindProp(kTunerProps, prop)) {
    kb_tuner_state state{};
    kb_tuner_read_state(engine, &state);
    return tuner->read(state);
  }
  *found = false;
  return 0.0;
}

}  // namespace

Value FrameAtBoottimeFunction(Runtime& rt, const PropNameID& name, kb_engine* engine) {
  return facebook::jsi::Function::createFromHostFunction(
      rt, name, 1, [engine](Runtime&, const Value&, const Value* args, size_t count) {
        if (count < 1 || !args[0].isNumber()) return Value(std::nan(""));
        return Value(FrameAtBoottimeMs(engine, args[0].asNumber()));
      });
}

Value KitbagHostObject::get(Runtime& rt, const PropNameID& name) {
  const std::string prop = name.utf8(rt);
  if (prop == kFrameAtBoottimeMs) return FrameAtBoottimeFunction(rt, name, engine_);
  bool found = false;
  const double value = Read(engine_, prop, &found);
  return found ? Value(value) : Value::undefined();
}

void KitbagHostObject::set(Runtime& rt, const PropNameID& name, const Value& value) {
  const auto voice = ToneVoice(name.utf8(rt), kToneDetuneCents);
  if (!voice || !value.isNumber()) {
    HostObject::set(rt, name, value);
    return;
  }
  kb_tone_set_detune_cents(engine_, *voice, value.asNumber());
}

std::vector<PropNameID> KitbagHostObject::getPropertyNames(Runtime& rt) {
  std::vector<PropNameID> names;
  for (const char* prop : kPropertyNames) {
    names.push_back(PropNameID::forUtf8(rt, prop));
  }
  for (const EngineProp& entry : kEngineProps) {
    names.push_back(PropNameID::forUtf8(rt, entry.name));
  }
  for (const TunerProp& entry : kTunerProps) {
    names.push_back(PropNameID::forUtf8(rt, entry.name));
  }
  for (int32_t voice = 0; voice < KB_TONE_VOICES; ++voice) {
    const std::string digit = std::to_string(voice);
    for (const ToneProp& entry : kToneProps) {
      names.push_back(PropNameID::forUtf8(rt, std::string(entry.prefix) + digit));
    }
    names.push_back(PropNameID::forUtf8(rt, std::string(kToneDetuneCents) + digit));
  }
  names.push_back(PropNameID::forUtf8(rt, kFrameAtBoottimeMs));
  return names;
}

void installKitbagHostObject(Runtime& rt, kb_engine* engine) {
  auto host = std::make_shared<KitbagHostObject>(engine);
  rt.global().setProperty(
      rt, kHostObjectKey,
      Value(rt, facebook::jsi::Object::createFromHostObject(rt, host)));
}

}  // namespace kitbag
