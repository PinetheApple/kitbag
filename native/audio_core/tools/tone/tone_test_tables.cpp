#include <cmath>
#include <cstdio>
#include <fstream>
#include <iterator>
#include <string>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr int32_t kSampled[] = KB_TONE_TIMBRE_SAMPLED;
constexpr int32_t kHoldsQuietly[] = KB_TONE_TIMBRE_HOLDS_QUIETLY;
constexpr int32_t kSuccessors[] = KB_TONE_TIMBRE_SUCCESSORS;
constexpr int32_t kPicker[] = KB_TONE_PICKER_TIMBRES;
const char* const kAssets[] = KB_TONE_TIMBRE_ASSETS;
const char* const kNames[] = KB_TONE_TIMBRE_NAMES;

void CheckAssets() {
  for (int32_t t = 0; t < KB_TONE_TIMBRES; ++t) {
    kb_engine* engine = NewEngine();
    if (engine == nullptr) return;
    const bool sampled = kSampled[t] != 0;
    const kb_result loaded =
        kb_tone_load_instrument(engine, t, InstrumentFolder(t).c_str());
    kb_engine_destroy(engine);
    const bool named = kAssets[t][0] != '\0';
    char message[160];
    std::snprintf(
        message,
        sizeof message,
        "tables: %s is %s and its asset folder agrees",
        kNames[t],
        sampled ? "sampled" : "synthesised"
    );
    Check(named == sampled && (loaded == KB_OK) == sampled, message);
  }
}

bool InPicker(int32_t timbre) {
  for (const int32_t offered : kPicker) {
    if (offered == timbre) return true;
  }
  return false;
}

void CheckSuccessors() {
  bool ok = std::size(kSuccessors) == KB_TONE_TIMBRES;
  for (int32_t t = 0; t < KB_TONE_TIMBRES && ok; ++t) {
    const int32_t next = kSuccessors[t];
    ok = InPicker(next) && (next == t) == InPicker(t);
  }
  Check(ok, "tables: every timbre maps to itself or to an offered successor");
}

double DropDb(int32_t timbre) {
  constexpr double kEarly = 0.1;
  constexpr double kHeld = 6.0;
  constexpr double kWindow = 0.5;
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return 0.0;
  LoadInstruments(engine);
  kb_tone_set_timbre(engine, kDrone, timbre);
  kb_tone_set_level(engine, kDrone, 1.0);
  kb_tone_start(engine, kDrone);
  RenderMono(engine, kEarly);
  const std::vector<float> early = RenderMono(engine, kWindow);
  RenderMono(engine, kHeld);
  const std::vector<float> held = RenderMono(engine, kWindow);
  kb_engine_destroy(engine);
  double early_power = 0.0;
  double held_power = 0.0;
  for (size_t i = 0; i < early.size(); ++i) {
    early_power += double{early[i]} * early[i];
    held_power += double{held[i]} * held[i];
  }
  return 10.0 * std::log10(early_power / held_power);
}

void CheckHoldsQuietly() {
  constexpr double kQuietDropDb = 6.0;
  for (int32_t timbre = 0; timbre < KB_TONE_TIMBRES; ++timbre) {
    const double drop = DropDb(timbre);
    const bool quiet = kHoldsQuietly[timbre] != 0;
    char message[160];
    std::snprintf(
        message,
        sizeof message,
        "tables: a held %s drone %s (falls %.1f dB)",
        kNames[timbre],
        quiet ? "settles to a quiet ring" : "holds its level",
        drop
    );
    Check((drop > kQuietDropDb) == quiet, message);
  }
}

}  // namespace

bool Sampled(int32_t timbre) {
  return kSampled[timbre] != 0;
}

std::string InstrumentFolder(int32_t timbre) {
  return std::string(KITBAG_INSTRUMENT_ASSETS) + "/" + kAssets[timbre];
}

void LoadInstrument(kb_engine* engine, int32_t timbre) {
  if (!Sampled(timbre)) return;
  kb_tone_load_instrument(engine, timbre, InstrumentFolder(timbre).c_str());
}

void LoadInstruments(kb_engine* engine) {
  for (int32_t t = 0; t < KB_TONE_TIMBRES; ++t) LoadInstrument(engine, t);
}

std::vector<Zone> Zones(int32_t timbre) {
  std::ifstream index(InstrumentFolder(timbre) + "/instrument.txt");
  std::string word;
  std::string file;
  double rate = 0.0;
  int version = 0;
  index >> word >> version >> word >> rate;
  std::vector<Zone> zones;
  Zone zone{};
  while (index >> word >> zone.root >> zone.cents >> zone.loop_start >>
         zone.loop_end >> file) {
    zone.loop_start *= kRate / rate;
    zone.loop_end *= kRate / rate;
    zones.push_back(zone);
  }
  return zones;
}

// A root note plays at 2^(-cents/1200) of the recording's speed, so its loop
// wraps land on frames the test can compute.
ZoneRender RenderZone(int32_t timbre, const Zone& zone, double past_wrap) {
  const double speed = std::exp2(-zone.cents / kCentsPerOctave);
  const auto wrap = static_cast<size_t>(std::ceil(zone.loop_end / speed));
  const auto loop =
      static_cast<size_t>((zone.loop_end - zone.loop_start) / speed);
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return {{}, wrap, loop};
  LoadInstrument(engine, timbre);
  kb_tone_set_timbre(engine, kDrone, timbre);
  kb_tone_set_note(engine, kDrone, zone.root);
  kb_tone_start(engine, kDrone);
  ZoneRender out{
      RenderMono(engine, static_cast<double>(wrap) / kRate + past_wrap),
      wrap,
      loop
  };
  kb_engine_destroy(engine);
  return out;
}

void RunTableTests() {
  CheckAssets();
  CheckSuccessors();
  CheckHoldsQuietly();
}

}  // namespace tone_test
