#include <cmath>
#include <cstdio>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr double kA4Hz = 442.0;
constexpr double kSettleSeconds = 0.8;
constexpr double kCaptureSeconds = 1.6;

std::vector<float> HeldPad(int32_t midi, double fine, double detune) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return {};
  kb_tuner_set_a4(engine, kA4Hz);
  kb_tone_set_timbre(engine, kDrone, KB_TONE_TIMBRE_PAD);
  kb_tone_set_note(engine, kDrone, midi);
  kb_tone_set_fine_cents(engine, kDrone, fine);
  kb_tone_set_detune_cents(engine, kDrone, detune);
  kb_tone_start(engine, kDrone);
  RenderMono(engine, kSettleSeconds);
  std::vector<float> mono = RenderMono(engine, kCaptureSeconds);
  kb_engine_destroy(engine);
  return mono;
}

void TestPitch() {
  struct Case {
    int32_t midi;
    double fine;
    double detune;
    const char* what;
  };
  const Case cases[] = {
      {36, 0.0, 0.0, "Pad C2"},
      {57, 0.0, 0.0, "Pad A3"},
      {84, 0.0, 0.0, "Pad C6"},
      {57, 13.7, -31.3, "Pad A3 fine +13.7, detune -31.3"},
      {45, 0.0, 47.9, "Pad A2 detune +47.9"},
  };
  for (const Case& c : cases) {
    const std::vector<float> mono = HeldPad(c.midi, c.fine, c.detune);
    CheckPitch(mono, ExpectedHz(kA4Hz, c.midi, 1.0, c.fine + c.detune), c.what);
  }
}

void TestSpectrum() {
  constexpr int32_t kA5 = 81;
  constexpr double kSideCents = 7.0;
  constexpr double kWindow = 1.0;
  const std::vector<float> mono = HeldPad(kA5, 0.0, 0.0);
  const double f0 = ExpectedHz(kA4Hz, kA5, 1.0, 0.0);
  const double second = MagnitudeAt(mono, 0, kWindow, 2.0 * f0);
  const double sharp =
      MagnitudeAt(mono, 0, kWindow, 2.0 * f0 * std::exp2(kSideCents / 1200.0));
  const double flat_fundamental =
      MagnitudeAt(mono, 0, kWindow, f0 * std::exp2(-kSideCents / 1200.0));
  const double fundamental = MagnitudeAt(mono, 0, kWindow, f0);
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "pad: overtones carry detuned copies, the fundamental none "
      "(%.2f, %.3f of centre)",
      sharp / second,
      flat_fundamental / fundamental
  );
  Check(sharp / second > 0.3 && flat_fundamental / fundamental < 0.05, message);
  const double eighth = MagnitudeAt(mono, 0, kWindow, 8.0 * f0) * 8.0;
  std::snprintf(
      message,
      sizeof message,
      "pad: overtones roll off faster than a saw (8th at %.3f of a saw's)",
      eighth / fundamental
  );
  Check(eighth / fundamental < 0.25, message);
}

}  // namespace

void RunPadTests() {
  TestPitch();
  TestSpectrum();
}

}  // namespace tone_test
