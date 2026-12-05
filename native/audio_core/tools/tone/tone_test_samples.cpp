#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

#include "check.h"
#include "tone_test_support.h"
#include "tuner/tuning_rules.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr double kMaxCents = 5.0;
constexpr double kCaptureSeconds = 1.6;
constexpr std::array<int32_t, 4> kHarmonics = {1, 2, 3, 4};

struct Instrument {
  int32_t timbre;
  const char* name;
};

const Instrument kSampled[] = {
    {KB_TONE_TIMBRE_PIANO, "Piano"},
    {KB_TONE_TIMBRE_GUITAR, "Guitar"},
    {KB_TONE_TIMBRE_STRINGS, "Strings"},
};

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
      InstrumentFolder(instrument.timbre).c_str()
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

int32_t PlayedRoot(int32_t timbre, int32_t midi) {
  int32_t root = -1;
  double best = 0.0;
  for (const Zone& zone : Zones(timbre)) {
    const double away = std::fabs(
        zone.root + zone.cents / kitbag::tuning_rules::kCentsPerSemitone - midi
    );
    if (root < 0 || away < best) {
      root = zone.root;
      best = away;
    }
  }
  return root;
}

bool MeasuresFundamental(int32_t timbre, int32_t midi) {
  return timbre == KB_TONE_TIMBRE_PIANO &&
         PlayedRoot(timbre, midi) >= kPianoFundamentalFromMidi;
}

struct Note {
  int32_t midi;
  double fine;
  double detune;
  double a4;
};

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
  const bool fundamental = MeasuresFundamental(instrument.timbre, note.midi);
  return MedianOverStarts(mono, [&](const std::vector<float>& part) {
    const double hz =
        fundamental ? MeasureHz(part, want) : MedianHarmonicHz(part, want);
    return CentsBetween(hz, want);
  });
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

double SeamRatio(const Instrument& instrument, const Zone& zone) {
  constexpr size_t kAround = 240;
  const ZoneRender render = RenderZone(
      instrument.timbre,
      zone,
      static_cast<double>(kAround) * 2 / kRate
  );
  if (render.mono.empty()) return 1e9;
  const std::vector<float>& mono = render.mono;
  const size_t wrap = render.wrap;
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
  for (const Zone& zone : Zones(instrument.timbre)) {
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
    const std::string folder = InstrumentFolder(instrument.timbre);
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
