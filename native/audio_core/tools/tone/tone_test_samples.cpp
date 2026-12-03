#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <fstream>
#include <string>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr double kMaxCents = 5.0;
constexpr double kCaptureSeconds = 1.6;
constexpr double kMeasureStarts[] =
    {0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0};
constexpr std::array<int32_t, 4> kHarmonics = {1, 2, 3, 4};

struct Instrument {
  int32_t timbre;
  const char* name;
  const char* folder;
};

const Instrument kSampled[] = {
    {KB_TONE_TIMBRE_PIANO, "Piano", "/piano"},
    {KB_TONE_TIMBRE_GUITAR, "Guitar", "/guitar"},
    {KB_TONE_TIMBRE_STRINGS, "Strings", "/strings"},
};

std::string Folder(const Instrument& instrument) {
  return std::string(KITBAG_INSTRUMENT_ASSETS) + instrument.folder;
}

void Report(bool ok, const char* format, const char* name, double value) {
  char message[200];
  std::snprintf(message, sizeof message, format, name, value);
  Check(ok, message);
}

kb_engine* Loaded(const Instrument& instrument, int32_t voice) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return nullptr;
  kb_tone_load_instrument(
      engine,
      instrument.timbre,
      Folder(instrument).c_str()
  );
  kb_tone_set_timbre(engine, voice, instrument.timbre);
  return engine;
}

double MedianHarmonicHz(const std::vector<float>& mono, double expected_hz) {
  std::array<double, kHarmonics.size()> estimates{};
  for (size_t i = 0; i < kHarmonics.size(); ++i) {
    estimates[i] = MeasureHz(mono, kHarmonics[i] * expected_hz) / kHarmonics[i];
  }
  std::sort(estimates.begin(), estimates.end());
  return (estimates[1] + estimates[2]) / 2.0;
}

struct Note {
  int32_t midi;
  double fine;
  double detune;
  double a4;
};

// Recordings drift by a few cents within a note, so the pitch is the median
// over the starts the asset pipeline calibrated with.
double CentsOff(const Instrument& instrument, const Note& note) {
  kb_engine* engine = Loaded(instrument, kNote);
  if (engine == nullptr) return 1e9;
  kb_tuner_set_a4(engine, note.a4);
  kb_tone_set_note(engine, kNote, note.midi);
  kb_tone_set_fine_cents(engine, kNote, note.fine);
  kb_tone_set_detune_cents(engine, kNote, note.detune);
  kb_tone_start(engine, kNote);
  const std::vector<float> mono = RenderMono(engine, 1.0 + kCaptureSeconds);
  kb_engine_destroy(engine);
  const double want =
      ExpectedHz(note.a4, note.midi, 1.0, note.fine + note.detune);
  std::array<double, std::size(kMeasureStarts)> cents{};
  for (size_t i = 0; i < cents.size(); ++i) {
    const std::vector<float> part(
        mono.begin() + Frames(kMeasureStarts[i]),
        mono.end()
    );
    cents[i] = CentsBetween(MedianHarmonicHz(part, want), want);
  }
  std::sort(cents.begin(), cents.end());
  return cents[cents.size() / 2];
}

void TestPitch(const Instrument& instrument) {
  struct Case {
    Note note;
    const char* what;
  };
  const Case cases[] = {
      {{44, 0.0, 0.0, 440.0}, "low G#2 between roots"},
      {{59, 0.0, 0.0, 440.0}, "mid B3 between roots"},
      {{80, 0.0, 0.0, 440.0}, "high G#5 between roots"},
      {{59, 0.0, 0.0, 442.0}, "B3 at A4 442"},
  };
  for (const Case& c : cases) {
    const double cents = CentsOff(instrument, c.note);
    char message[200];
    std::snprintf(
        message,
        sizeof message,
        "sample: %s %s within %.0f cents (off %+.3f)",
        instrument.name,
        c.what,
        kMaxCents,
        cents
    );
    Check(std::fabs(cents) <= kMaxCents, message);
  }
}

struct Zone {
  int32_t root;
  double cents;
  double loop_end;
};

std::vector<Zone> Zones(const Instrument& instrument) {
  std::ifstream index(Folder(instrument) + "/instrument.txt");
  std::string word;
  std::string file;
  double rate = 0.0;
  int version = 0;
  index >> word >> version >> word >> rate;
  std::vector<Zone> zones;
  Zone zone{};
  double loop_start = 0.0;
  while (index >> word >> zone.root >> zone.cents >> loop_start >>
         zone.loop_end >> file) {
    zone.loop_end *= kRate / rate;
    zones.push_back(zone);
  }
  return zones;
}

// A root note plays at 2^(-cents/1200) of the recording's speed, so its first
// loop wrap lands at a frame the test can compute.
double SeamRatio(const Instrument& instrument, const Zone& zone) {
  constexpr size_t kAround = 240;
  kb_engine* engine = Loaded(instrument, kDrone);
  if (engine == nullptr) return 1e9;
  kb_tone_set_note(engine, kDrone, zone.root);
  kb_tone_start(engine, kDrone);
  const double speed = std::exp2(-zone.cents / 1200.0);
  const auto wrap = static_cast<size_t>(std::ceil(zone.loop_end / speed));
  const std::vector<float> mono =
      RenderMono(engine, static_cast<double>(wrap + kAround * 2) / kRate);
  kb_engine_destroy(engine);
  const double seam = MaxStep(mono, wrap - 1, wrap + 2);
  const double around = std::max(
      MaxStep(mono, wrap - kAround, wrap - 2),
      MaxStep(mono, wrap + 3, wrap + kAround)
  );
  return seam / around;
}

void TestSeams(const Instrument& instrument) {
  constexpr double kMaxRatio = 1.5;
  double worst = 0.0;
  for (const Zone& zone : Zones(instrument)) {
    worst = std::max(worst, SeamRatio(instrument, zone));
  }
  Report(
      worst <= kMaxRatio,
      "sample: %s loop seams step no more than the audio around them "
      "(worst %.2f)",
      instrument.name,
      worst
  );
}

}  // namespace

void RunSamplePitchTests() {
  for (const Instrument& instrument : kSampled) {
    kb_engine* engine = NewEngine();
    const std::string folder = Folder(instrument);
    const bool loaded =
        engine != nullptr &&
        kb_tone_instrument_loaded(engine, instrument.timbre) == 0 &&
        kb_tone_load_instrument(engine, instrument.timbre, folder.c_str()) ==
            KB_OK &&
        kb_tone_instrument_loaded(engine, instrument.timbre) == 1 &&
        kb_tone_load_instrument(engine, instrument.timbre, "/nonexistent") ==
            KB_OK;
    Report(loaded, "sample: %s loads once (%.0f)", instrument.name, loaded);
    kb_engine_destroy(engine);
    TestPitch(instrument);
    TestSeams(instrument);
  }
}

}  // namespace tone_test
