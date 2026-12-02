#include <atomic>
#include <cmath>
#include <thread>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr int32_t kA4 = 69;
constexpr double kA4Hz = 440.0;

kb_engine* NoteAtA4() {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return nullptr;
  kb_tone_set_note(engine, kNote, kA4);
  return engine;
}

void TestDetuneGlides() {
  constexpr double kDetune = 40.0;
  kb_engine* engine = NoteAtA4();
  if (engine == nullptr) return;
  kb_tone_start(engine, kNote);
  const Steady before = SteadyState(engine);
  kb_tone_set_detune_cents(engine, kNote, kDetune);
  const std::vector<float> mono = After(before, engine);
  CheckStep(MaxStep(mono, 0, mono.size()), kStepMargin * before.step, "detune");
  const double mid = CentsBetween(CycleHzAt(mono, Frames(0.02)), kA4Hz);
  const double end = CentsBetween(CycleHzAt(mono, Frames(0.2)), kA4Hz);
  Check(mid > 10.0 && mid < 30.0, "detune: part-way 20 ms in");
  Check(std::fabs(end - kDetune) < 0.5, "detune: arrives within 0.2 s");
  kb_tone_stop(engine, kNote);
  RenderMono(engine, kSteadySeconds);
  kb_tone_set_detune_cents(engine, kNote, -kDetune);
  kb_tone_play(engine, kNote, 1000.0);
  const std::vector<float> fresh = RenderMono(engine, kChangeSeconds);
  const double first = CentsBetween(CycleHzAt(fresh, Frames(0.005)), kA4Hz);
  Check(
      std::fabs(first + kDetune) < 0.5,
      "detune: a silent voice starts on its detune, not gliding to it"
  );
  kb_engine_destroy(engine);
}

void TestDetuneReachesLimit() {
  kb_engine* engine = NoteAtA4();
  if (engine == nullptr) return;
  Check(
      kb_tone_set_detune_cents(engine, kNote, -KB_TONE_MAX_DETUNE_CENTS) ==
          KB_OK,
      "detune: the full range is accepted"
  );
  kb_tone_start(engine, kNote);
  RenderMono(engine, kSteadySeconds);
  const double want = kA4Hz * std::exp2(-KB_TONE_MAX_DETUNE_CENTS / 1200.0);
  CheckPitch(RenderMono(engine, 1.6), want, "detune at its limit");
  kb_engine_destroy(engine);
}

void Sweep(kb_engine* engine, const std::atomic<bool>* stop, double final) {
  constexpr double kSpan = 0.8 * KB_TONE_MAX_DETUNE_CENTS;
  for (int i = 0; !stop->load(); ++i) {
    const double cents = (i % 2 == 0 ? kSpan : -kSpan) * ((i % 7) / 7.0);
    kb_tone_set_detune_cents(engine, kNote, cents);
  }
  kb_tone_set_detune_cents(engine, kNote, final);
}

void TestDetuneFromAnotherThread() {
  constexpr double kFinal = -63.7;
  kb_engine* engine = NoteAtA4();
  if (engine == nullptr) return;
  kb_tone_start(engine, kNote);
  kb_tone_set_detune_cents(engine, kNote, KB_TONE_MAX_DETUNE_CENTS);
  const Steady top = SteadyState(engine);
  std::atomic<bool> stop{false};
  std::thread writer(Sweep, engine, &stop, kFinal);
  const std::vector<float> during = RenderMono(engine, 1.0);
  stop.store(true);
  writer.join();
  const std::vector<float> after = RenderMono(engine, 0.5);
  CheckStep(
      MaxStep(during, 0, during.size()),
      kStepMargin * top.step,
      "racing detune"
  );
  const double arrived = CentsBetween(CycleHzAt(after, Frames(0.4)), kA4Hz);
  Check(
      std::fabs(arrived - kFinal) < 0.5,
      "detune: a value written from another thread arrives"
  );
  kb_engine_destroy(engine);
}

}  // namespace

void RunDetuneTests() {
  TestDetuneGlides();
  TestDetuneReachesLimit();
  TestDetuneFromAnotherThread();
}

}  // namespace tone_test
