#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr int32_t kA3 = 57;
constexpr double kPrimeSeconds[] = {0.0, 0.0037, 0.0061};

struct Instrument {
  int32_t timbre;
  const char* name;
  const char* folder;
  bool sustained;
};

const Instrument kInstruments[] = {
    {KB_TONE_TIMBRE_PIANO, "Piano", "/piano", false},
    {KB_TONE_TIMBRE_GUITAR, "Guitar", "/guitar", false},
    {KB_TONE_TIMBRE_STRINGS, "Strings", "/strings", true},
    {KB_TONE_TIMBRE_PAD, "Pad", nullptr, true},
    {KB_TONE_TIMBRE_SINE, "Sine", nullptr, true},
};

void Report(bool ok, const char* format, const char* name, double value) {
  char message[200];
  std::snprintf(message, sizeof message, format, name, value);
  Check(ok, message);
}

kb_engine* Loaded(const Instrument& instrument, int32_t voice) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return nullptr;
  if (instrument.folder != nullptr) {
    const std::string folder =
        std::string(KITBAG_INSTRUMENT_ASSETS) + instrument.folder;
    kb_tone_load_instrument(engine, instrument.timbre, folder.c_str());
  }
  kb_tone_set_timbre(engine, voice, instrument.timbre);
  kb_tone_set_note(engine, voice, kA3);
  return engine;
}

double Rms(const std::vector<float>& mono, double from, double seconds) {
  const size_t begin = Frames(from);
  const size_t end = std::min(mono.size(), begin + Frames(seconds));
  double sum = 0.0;
  for (size_t i = begin; i < end; ++i) sum += double{mono[i]} * mono[i];
  return std::sqrt(sum / static_cast<double>(std::max<size_t>(1, end - begin)));
}

std::vector<float> Held(const Instrument& instrument, int32_t voice, double s) {
  kb_engine* engine = Loaded(instrument, voice);
  if (engine == nullptr) return std::vector<float>(Frames(s));
  kb_tone_start(engine, voice);
  std::vector<float> mono = RenderMono(engine, s);
  kb_engine_destroy(engine);
  return mono;
}

double LevelDb(const Instrument& instrument) {
  constexpr double kStruckFrom = 0.05;
  constexpr double kSustainFrom = 1.0;
  constexpr double kWindow = 0.5;
  kb_engine* engine = Loaded(instrument, kNote);
  if (engine == nullptr) return 0.0;
  kb_tone_set_level(engine, kNote, 1.0);
  kb_tone_start(engine, kNote);
  const std::vector<float> mono = RenderMono(engine, 1.6);
  kb_engine_destroy(engine);
  const double from = instrument.sustained ? kSustainFrom : kStruckFrom;
  return 20.0 * std::log10(Rms(mono, from, kWindow));
}

void TestLevels() {
  constexpr double kTargetDb = -20.0;
  constexpr double kToleranceDb = 1.5;
  for (const Instrument& instrument : kInstruments) {
    const double level = LevelDb(instrument);
    Report(
        std::fabs(level - kTargetDb) <= kToleranceDb,
        "level: %s at full level within 1.5 dB of -20 dBFS RMS (%.2f dB)",
        instrument.name,
        level
    );
  }
}

double OnsetRatio(const Instrument& instrument) {
  constexpr double kOnset = 0.002;
  constexpr double kBody = 0.2;
  const std::vector<float> mono = Held(instrument, kNote, kBody);
  std::vector<float> from_silence = mono;
  from_silence.insert(from_silence.begin(), 0.0F);
  const double onset = MaxStep(from_silence, 0, Frames(kOnset));
  const double body =
      MaxStep(from_silence, Frames(kOnset), from_silence.size());
  return onset / (kStepMargin * body);
}

double StopRatio(const Instrument& instrument, double prime) {
  kb_engine* engine = Loaded(instrument, kDrone);
  if (engine == nullptr) return 1e9;
  kb_tone_start(engine, kDrone);
  RenderMono(engine, 1.0 + prime);
  const Steady steady = SteadyState(engine);
  kb_tone_stop(engine, kDrone);
  const std::vector<float> mono = After(steady, engine);
  kb_engine_destroy(engine);
  return MaxStep(mono, 0, mono.size()) / (kStepMargin * steady.step);
}

void TestClicks(const Instrument& instrument) {
  double stop = 0.0;
  for (const double prime : kPrimeSeconds) {
    stop = std::max(stop, StopRatio(instrument, prime));
  }
  const double onset = OnsetRatio(instrument);
  Report(
      onset <= 1.0,
      "click: sampled %s start within the bound (%.2f of it)",
      instrument.name,
      onset
  );
  Report(
      stop <= 1.0,
      "click: sampled %s stop within the bound (worst %.2f of it)",
      instrument.name,
      stop
  );
}

double PeakSeconds(const Instrument& instrument, int32_t midi) {
  constexpr double kBody = 1.0;
  kb_engine* engine = Loaded(instrument, kNote);
  if (engine == nullptr) return 1e9;
  kb_tone_set_note(engine, kNote, midi);
  kb_tone_start(engine, kNote);
  const std::vector<float> mono = RenderMono(engine, kBody);
  kb_engine_destroy(engine);
  size_t peak_at = 0;
  for (size_t i = 0; i < mono.size(); ++i) {
    if (std::fabs(mono[i]) > std::fabs(mono[peak_at])) peak_at = i;
  }
  return static_cast<double>(peak_at) / kRate;
}

void TestStrikesAtOnce(const Instrument& instrument) {
  constexpr double kStruckPeak = 0.15;
  constexpr int32_t kNotes[] = {44, 59, 80};
  double latest = 0.0;
  for (const int32_t midi : kNotes) {
    latest = std::max(latest, PeakSeconds(instrument, midi));
  }
  Report(
      latest <= kStruckPeak,
      "onset: %s strikes at once (peak by %.3f s)",
      instrument.name,
      latest
  );
}

void TestDecayAndRing(const Instrument& instrument) {
  constexpr double kWindow = 0.05;
  constexpr double kRingFrom = 6.0;
  constexpr double kRingTo = 8.0;
  constexpr double kRingSlack = 0.1;
  const std::vector<float> note = Held(instrument, kNote, 2.1);
  const double early = Rms(note, 0.2, kWindow);
  const double mid = Rms(note, 1.0, kWindow);
  const double late = Rms(note, 2.0, kWindow);
  Report(
      early > mid && mid > late,
      "sample: %s decays while held (1.0 s at %.3f of 0.2 s)",
      instrument.name,
      mid / early
  );
  const std::vector<float> drone = Held(instrument, kDrone, kRingTo + 0.5);
  const double first = Rms(drone, kRingFrom, 0.5);
  const double second = Rms(drone, kRingTo, 0.5);
  Report(
      first > 0.0 && std::fabs(second / first - 1.0) <= kRingSlack,
      "sample: %s drone rings on steadily (8 s at %.3f of 6 s)",
      instrument.name,
      second / first
  );
}

}  // namespace

void RunSampleSoundTests() {
  TestLevels();
  for (const Instrument& instrument : kInstruments) {
    if (instrument.folder == nullptr) continue;
    TestClicks(instrument);
    if (instrument.sustained) continue;
    TestStrikesAtOnce(instrument);
    TestDecayAndRing(instrument);
  }
}

}  // namespace tone_test
