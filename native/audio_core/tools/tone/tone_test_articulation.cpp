#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr int32_t kA4 = 69;
constexpr int32_t kC5 = 72;
constexpr double kA4Hz = 440.0;
constexpr double kC5Hz = 523.2511306011972;
constexpr double kNoteMs = 300.0;
constexpr int kTrials = 4;

double QuietestWindow(const std::vector<float>& mono, size_t span) {
  const size_t window = Frames(0.002);
  const size_t hop = Frames(0.0005);
  double quietest = 1e9;
  for (size_t from = 1; from + window <= span; from += hop) {
    quietest = std::min(quietest, Peak(mono, from, from + window));
  }
  return quietest;
}

struct Replay {
  double step_ratio;
  double dip_peak;
  double start_cents;
  double new_cents;
};

// held_seconds past kNoteMs leaves the first note releasing when the second
// arrives.
Replay ReplayOver(double held_seconds) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return {1e9, 1e9, 1e9, 1e9};
  kb_tone_set_note(engine, kNote, kA4);
  kb_tone_play(engine, kNote, kNoteMs);
  RenderMono(engine, held_seconds - 0.03);
  const std::vector<float> steady = RenderMono(engine, 0.03);
  kb_tone_set_note(engine, kNote, kC5);
  kb_tone_play(engine, kNote, kNoteMs);
  std::vector<float> mono = RenderMono(engine, 0.2);
  mono.insert(mono.begin(), steady.back());
  kb_engine_destroy(engine);
  const double bound = kStepMargin * MaxStep(steady, 0, steady.size());
  return {
      MaxStep(mono, 0, mono.size()) / bound,
      QuietestWindow(mono, Frames(0.01)),
      CentsBetween(CycleHzAt(mono, 1), kA4Hz),
      CentsBetween(CycleHzAt(mono, Frames(0.1)), kC5Hz)
  };
}

void CheckAtMost(
    const char* what,
    const char* claim,
    double value,
    double limit
) {
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "replay %s: %s (%.3f, limit %.3f)",
      what,
      claim,
      value,
      limit
  );
  Check(value <= limit, message);
}

void CheckReplay(double held_seconds, const char* what) {
  Replay worst{0.0, 0.0, 0.0, 0.0};
  for (int trial = 0; trial < kTrials; ++trial) {
    const Replay r = ReplayOver(held_seconds + trial * 0.003);
    worst.step_ratio = std::max(worst.step_ratio, r.step_ratio);
    worst.dip_peak = std::max(worst.dip_peak, r.dip_peak);
    worst.start_cents = std::max(worst.start_cents, std::fabs(r.start_cents));
    worst.new_cents = std::max(worst.new_cents, std::fabs(r.new_cents));
  }
  CheckAtMost(what, "click-free, ratio to the bound", worst.step_ratio, 1.0);
  CheckAtMost(what, "fresh attack, quietest 2 ms", worst.dip_peak, 0.15);
  CheckAtMost(what, "old note unbent, cents", worst.start_cents, 20.0);
  CheckAtMost(what, "new note in tune, cents", worst.new_cents, 0.5);
}

void TestFadingToneKeepsPitch() {
  constexpr double kFifthHz = kA4Hz * 1.5;
  constexpr double kWindow = 0.02;
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  kb_tone_set_note(engine, kDrone, kA4);
  kb_tone_set_voicing(engine, kDrone, KB_TONE_VOICING_ROOT_FIFTH);
  kb_tone_start(engine, kDrone);
  RenderMono(engine, kSteadySeconds);
  const std::vector<float> steady = RenderMono(engine, kWindow);
  const double before = MagnitudeAt(steady, 0, kWindow, kFifthHz);
  kb_tone_set_voicing(engine, kDrone, KB_TONE_VOICING_ROOT);
  const std::vector<float> fade = RenderMono(engine, kWindow);
  const double during = MagnitudeAt(fade, 0, kWindow, kFifthHz);
  char message[128];
  std::snprintf(
      message,
      sizeof message,
      "fade: a dropped fifth fades at its own pitch (%.2f of before)",
      during / before
  );
  Check(during > 0.4 * before && during < 0.95 * before, message);
  kb_engine_destroy(engine);
}

}  // namespace

void RunArticulationTests() {
  CheckReplay(0.15, "over a held note");
  CheckReplay(0.32, "over a release");
  TestFadingToneKeepsPitch();
}

}  // namespace tone_test
