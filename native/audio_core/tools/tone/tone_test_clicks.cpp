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

constexpr double kSteadySeconds = 0.3;
constexpr double kChangeSeconds = 0.3;
constexpr double kStepMargin = 1.5;
constexpr int32_t kA2 = 45;
constexpr int32_t kE3 = 52;

struct Steady {
  double step;
  float last;
};

Steady SteadyState(kb_engine* engine) {
  RenderMono(engine, kSteadySeconds);
  const std::vector<float> steady = RenderMono(engine, kSteadySeconds);
  return {MaxStep(steady, 0, steady.size()), steady.back()};
}

double SteadyStep(kb_engine* engine) {
  return SteadyState(engine).step;
}

// A change lands on a block's first sample, so the step into it is measured
// from the last sample rendered before it.
std::vector<float> After(const Steady& before, kb_engine* engine) {
  std::vector<float> mono = RenderMono(engine, kChangeSeconds);
  mono.insert(mono.begin(), before.last);
  return mono;
}

void CheckStep(double step, double bound, const char* what) {
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "click: %s steps at most %.4f (largest %.4f)",
      what,
      bound,
      step
  );
  Check(step <= bound, message);
}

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
  const Steady steady = SteadyState(engine);
  kb_tone_stop(engine, kDrone);
  const std::vector<float> mono = After(steady, engine);
  CheckStep(MaxStep(mono, 0, mono.size()), kStepMargin * steady.step, "stop");
  Check(
      Peak(mono, Frames(0.005), Frames(0.015)) > 0.25,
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

using Change = void (*)(kb_engine*);

const Change kChain[] =
    {ToE3, ToMajor, ToOrgan, ToQuieter, ToFineSharp, Restart};
const char* const kChainNames[] = {
    "note change",
    "voicing change",
    "timbre change",
    "level change",
    "fine-tune change",
    "start while sounding"
};
constexpr int kTrials = 4;

double StepOverBound(size_t link, int trial) {
  kb_engine* engine = Drone(KB_TONE_TIMBRE_SINE, KB_TONE_VOICING_ROOT);
  if (engine == nullptr) return 1e9;
  for (size_t i = 0; i < link; ++i) kChain[i](engine);
  kb_tone_start(engine, kDrone);
  RenderMono(engine, trial * 0.01);
  const Steady before = SteadyState(engine);
  kChain[link](engine);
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
        kChainNames[link],
        worst
    );
    Check(worst <= 1.0, message);
  }
}

double CycleHzAt(const std::vector<float>& mono, size_t from) {
  size_t first = 0;
  double crossings[2] = {0.0, 0.0};
  for (size_t i = std::max<size_t>(from, 1); i < mono.size() && first < 2;
       ++i) {
    if (mono[i - 1] < 0.0F && mono[i] >= 0.0F) {
      const double fraction = mono[i - 1] / (mono[i - 1] - mono[i]);
      crossings[first++] = static_cast<double>(i - 1) + fraction;
    }
  }
  return first < 2 ? 0.0 : kRate / (crossings[1] - crossings[0]);
}

void TestDetuneGlides() {
  constexpr int32_t kA4 = 69;
  constexpr double kDetune = 40.0;
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  kb_tone_set_note(engine, kNote, kA4);
  kb_tone_start(engine, kNote);
  const Steady before = SteadyState(engine);
  kb_tone_set_detune_cents(engine, kNote, kDetune);
  const std::vector<float> mono = After(before, engine);
  CheckStep(MaxStep(mono, 0, mono.size()), kStepMargin * before.step, "detune");
  const double mid = CentsBetween(CycleHzAt(mono, Frames(0.02)), 440.0);
  const double end = CentsBetween(CycleHzAt(mono, Frames(0.2)), 440.0);
  Check(mid > 10.0 && mid < 30.0, "click: detune is part-way 20 ms in");
  Check(std::fabs(end - kDetune) < 0.5, "click: detune arrives within 0.2 s");
  kb_tone_stop(engine, kNote);
  RenderMono(engine, kSteadySeconds);
  kb_tone_set_detune_cents(engine, kNote, -kDetune);
  kb_tone_start(engine, kNote);
  const std::vector<float> fresh = RenderMono(engine, kChangeSeconds);
  const double first = CentsBetween(CycleHzAt(fresh, Frames(0.005)), 440.0);
  Check(
      std::fabs(first + kDetune) < 0.5,
      "click: a silent voice starts on its detune, not gliding to it"
  );
  kb_engine_destroy(engine);
}

}  // namespace

void RunClickTests() {
  TestStart();
  TestStop();
  TestLiveChanges();
  TestDetuneGlides();
}

}  // namespace tone_test
