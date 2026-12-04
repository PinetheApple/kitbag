#include <algorithm>
#include <cmath>
#include <cstdio>
#include <iterator>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr int32_t kA2 = 45;
constexpr int32_t kE3 = 52;

kb_engine* Drone(int32_t timbre, int32_t voicing) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return nullptr;
  kb_tone_set_note(engine, kDrone, kA2);
  kb_tone_set_timbre(engine, kDrone, timbre);
  kb_tone_set_voicing(engine, kDrone, voicing);
  return engine;
}

void TestStart() {
  kb_engine* engine = Drone(KB_TONE_TIMBRE_REED, KB_TONE_VOICING_MAJOR);
  if (engine == nullptr) return;
  const Steady silence = SteadyState(engine);
  kb_tone_start(engine, kDrone);
  const std::vector<float> mono = After(silence, engine);
  const double steady = SteadyStep(engine);
  const std::vector<float> settled = RenderMono(engine, kSteadySeconds);
  CheckStep(MaxStep(mono, 0, mono.size()), kStepMargin * steady, "start");
  const double first_ms = Peak(mono, 1, Frames(0.001));
  Check(
      first_ms < 0.25 * Peak(settled, 0, settled.size()),
      "click: start ramps in over more than its first millisecond"
  );
  kb_engine_destroy(engine);
}

void TestStop() {
  kb_engine* engine = Drone(KB_TONE_TIMBRE_SINE, KB_TONE_VOICING_ROOT);
  if (engine == nullptr) return;
  kb_tone_start(engine, kDrone);
  const std::vector<float> held = RenderMono(engine, kSteadySeconds);
  const double full = Peak(held, 0, held.size());
  const Steady steady = SteadyState(engine);
  kb_tone_stop(engine, kDrone);
  const std::vector<float> mono = After(steady, engine);
  CheckStep(MaxStep(mono, 0, mono.size()), kStepMargin * steady.step, "stop");
  Check(
      Peak(mono, Frames(0.005), Frames(0.015)) > 0.5 * full,
      "click: stop fades out rather than cutting"
  );
  Check(
      Peak(mono, Frames(0.2), mono.size()) == 0.0,
      "click: stop is silent once the release has ended"
  );
  kb_engine_destroy(engine);
}

void ToE3(kb_engine* engine) {
  kb_tone_set_note(engine, kDrone, kE3);
}
void ToMajor(kb_engine* engine) {
  kb_tone_set_voicing(engine, kDrone, KB_TONE_VOICING_MAJOR);
}
void ToRootFifth(kb_engine* engine) {
  kb_tone_set_voicing(engine, kDrone, KB_TONE_VOICING_ROOT_FIFTH);
}
void ToMinor(kb_engine* engine) {
  kb_tone_set_voicing(engine, kDrone, KB_TONE_VOICING_MINOR);
}
void ToDiminished(kb_engine* engine) {
  kb_tone_set_voicing(engine, kDrone, KB_TONE_VOICING_DIMINISHED);
}
void ToRoot(kb_engine* engine) {
  kb_tone_set_voicing(engine, kDrone, KB_TONE_VOICING_ROOT);
}
void ToOrgan(kb_engine* engine) {
  kb_tone_set_timbre(engine, kDrone, KB_TONE_TIMBRE_ORGAN);
}
void ToQuieter(kb_engine* engine) {
  kb_tone_set_level(engine, kDrone, 0.2);
}
void ToFineSharp(kb_engine* engine) {
  kb_tone_set_fine_cents(engine, kDrone, 37.0);
}
void Restart(kb_engine* engine) {
  kb_tone_start(engine, kDrone);
}

struct Link {
  void (*change)(kb_engine*);
  const char* name;
};

const Link kChain[] = {
    {ToE3, "note change"},
    {ToMajor, "voicing root to major"},
    {ToRootFifth, "voicing major to root + fifth"},
    {ToMinor, "voicing root + fifth to minor"},
    {ToDiminished, "voicing minor to diminished"},
    {ToRoot, "voicing diminished to root"},
    {ToOrgan, "timbre change"},
    {ToQuieter, "level change"},
    {ToFineSharp, "fine-tune change"},
    {Restart, "start while sounding"},
};
constexpr int kTrials = 4;

double StepOverBound(size_t link, int trial) {
  kb_engine* engine = Drone(KB_TONE_TIMBRE_SINE, KB_TONE_VOICING_ROOT);
  if (engine == nullptr) return 1e9;
  for (size_t i = 0; i < link; ++i) kChain[i].change(engine);
  kb_tone_start(engine, kDrone);
  RenderMono(engine, trial * 0.01);
  const Steady before = SteadyState(engine);
  kChain[link].change(engine);
  const std::vector<float> mono = After(before, engine);
  const double bound = kStepMargin * std::max(before.step, SteadyStep(engine));
  kb_engine_destroy(engine);
  return MaxStep(mono, 0, mono.size()) / bound;
}

// Each change lands at four phases: one landing near a zero crossing can hide a
// jump.
void TestLiveChanges() {
  for (size_t link = 0; link < std::size(kChain); ++link) {
    double worst = 0.0;
    for (int trial = 0; trial < kTrials; ++trial) {
      worst = std::max(worst, StepOverBound(link, trial));
    }
    char message[128];
    std::snprintf(
        message,
        sizeof message,
        "click: %s steps within the bound at every phase (worst %.2f of it)",
        kChain[link].name,
        worst
    );
    Check(worst <= 1.0, message);
  }
}

}  // namespace

void RunClickTests() {
  TestStart();
  TestStop();
  TestLiveChanges();
}

}  // namespace tone_test
