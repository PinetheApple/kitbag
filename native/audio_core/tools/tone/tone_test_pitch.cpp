#include <array>
#include <cmath>
#include <cstdio>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr double kSettleSeconds = 0.5;
constexpr double kCaptureSeconds = 1.6;
constexpr double kSharedA4 = 442.0;

const double kPureRatios[] = {
    1.0 / 1.0,
    16.0 / 15.0,
    9.0 / 8.0,
    6.0 / 5.0,
    5.0 / 4.0,
    4.0 / 3.0,
    45.0 / 32.0,
    3.0 / 2.0,
    8.0 / 5.0,
    5.0 / 3.0,
    16.0 / 9.0,
    15.0 / 8.0,
    2.0 / 1.0
};

struct VoicingCase {
  int32_t voicing;
  size_t tones;
  std::array<double, 3> ratios;
  const char* name;
};

const VoicingCase kVoicingCases[] = {
    {KB_TONE_VOICING_ROOT, 1, {1.0}, "root"},
    {KB_TONE_VOICING_ROOT_FIFTH, 2, {1.0, 3.0 / 2.0}, "root + fifth"},
    {KB_TONE_VOICING_MAJOR, 3, {1.0, 5.0 / 4.0, 3.0 / 2.0}, "major"},
    {KB_TONE_VOICING_MINOR, 3, {1.0, 6.0 / 5.0, 3.0 / 2.0}, "minor"},
    {KB_TONE_VOICING_DIMINISHED,
     3,
     {1.0, 6.0 / 5.0, 45.0 / 32.0},
     "diminished"},
};

const char* const kTimbreLabels[] = KB_TONE_TIMBRE_NAMES;

std::vector<float> Settled(kb_engine* engine) {
  RenderMono(engine, kSettleSeconds);
  return RenderMono(engine, kCaptureSeconds);
}

void TestVoicingsAndTimbres(kb_engine* engine) {
  constexpr int32_t kD3 = 50;
  kb_tone_set_note(engine, kDrone, kD3);
  kb_tone_start(engine, kDrone);
  for (int32_t timbre = 0; timbre < KB_TONE_TIMBRES; ++timbre) {
    kb_tone_set_timbre(engine, kDrone, timbre);
    for (const VoicingCase& c : kVoicingCases) {
      kb_tone_set_voicing(engine, kDrone, c.voicing);
      const std::vector<float> mono = Settled(engine);
      for (size_t t = 0; t < c.tones; ++t) {
        char what[96];
        std::snprintf(
            what,
            sizeof what,
            "%s %s tone %zu over D3",
            kTimbreLabels[timbre],
            c.name,
            t
        );
        CheckPitch(mono, ExpectedHz(kSharedA4, kD3, c.ratios[t], 0.0), what);
      }
    }
  }
  kb_tone_stop(engine, kDrone);
}

void TestIntervals(kb_engine* engine) {
  constexpr int32_t kA3 = 57;
  kb_tone_set_note(engine, kNote, kA3);
  kb_tone_start(engine, kNote);
  for (int32_t interval = 0; interval < KB_TONE_INTERVALS; ++interval) {
    kb_tone_set_interval(engine, kNote, interval);
    char what[64];
    std::snprintf(what, sizeof what, "interval %d over A3", interval);
    const double want = ExpectedHz(kSharedA4, kA3, kPureRatios[interval], 0.0);
    CheckPitch(Settled(engine), want, what);
  }
  kb_tone_stop(engine, kNote);
  RenderMono(engine, kSettleSeconds);
}

void TestFineAndDetune(kb_engine* engine) {
  constexpr int32_t kE3 = 52;
  constexpr double kFine = 13.7;
  constexpr double kDetune = -31.3;
  kb_tone_set_note(engine, kNote, kE3);
  kb_tone_set_interval(engine, kNote, 0);
  kb_tone_set_voicing(engine, kNote, KB_TONE_VOICING_ROOT_FIFTH);
  kb_tone_set_timbre(engine, kNote, KB_TONE_TIMBRE_ORGAN);
  kb_tone_set_fine_cents(engine, kNote, kFine);
  kb_tone_set_detune_cents(engine, kNote, kDetune);
  kb_tone_start(engine, kNote);
  const std::vector<float> mono = Settled(engine);
  const double cents = kFine + kDetune;
  CheckPitch(
      mono,
      ExpectedHz(kSharedA4, kE3, 1.0, cents),
      "fine + detune root"
  );
  CheckPitch(mono, ExpectedHz(kSharedA4, kE3, 1.5, cents), "fine + detune 5th");
  kb_tone_stop(engine, kNote);
  RenderMono(engine, kSettleSeconds);
}

void TestTuneByEarPair(kb_engine* engine) {
  constexpr int32_t kA3 = 57;
  constexpr double kDetune = -17.3;
  kb_tone_set_note(engine, kDrone, kA3);
  kb_tone_set_voicing(engine, kDrone, KB_TONE_VOICING_ROOT);
  kb_tone_set_timbre(engine, kDrone, KB_TONE_TIMBRE_SINE);
  kb_tone_set_note(engine, kNote, kA3);
  kb_tone_set_voicing(engine, kNote, KB_TONE_VOICING_ROOT);
  kb_tone_set_fine_cents(engine, kNote, 0.0);
  kb_tone_set_interval(engine, kNote, 7);
  kb_tone_set_detune_cents(engine, kNote, kDetune);
  kb_tone_start(engine, kDrone);
  kb_tone_start(engine, kNote);
  const std::vector<float> mono = Settled(engine);
  CheckPitch(
      mono,
      ExpectedHz(kSharedA4, kA3, 1.0, 0.0),
      "drone under a target"
  );
  CheckPitch(mono, ExpectedHz(kSharedA4, kA3, 1.5, kDetune), "detuned target");
  kb_tone_stop(engine, kDrone);
  kb_tone_stop(engine, kNote);
}

void TestA4(kb_engine* engine) {
  constexpr int32_t kA4 = 69;
  constexpr double kAboveRange = 500.0;
  constexpr double kMaxA4 = 466.0;
  kb_tone_set_note(engine, kDrone, kA4);
  kb_tone_start(engine, kDrone);
  CheckPitch(Settled(engine), 440.0, "A4 before kb_tuner_set_a4");
  kb_tuner_set_a4(engine, kAboveRange);
  CheckPitch(Settled(engine), kMaxA4, "A4 clamped like the tuner's");
  kb_tone_stop(engine, kDrone);
  RenderMono(engine, kSettleSeconds);
}

}  // namespace

void RunPitchTests() {
  kb_engine* engine = NewEngine();
  Check(engine != nullptr, "pitch: engine created");
  if (engine == nullptr) return;
  TestA4(engine);
  Check(kb_tuner_set_a4(engine, kSharedA4) == KB_OK, "pitch: A4 set to 442");
  TestVoicingsAndTimbres(engine);
  TestIntervals(engine);
  TestFineAndDetune(engine);
  TestTuneByEarPair(engine);
  kb_engine_destroy(engine);
}

}  // namespace tone_test
