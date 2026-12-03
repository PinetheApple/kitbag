#include <cstdio>
#include <iterator>
#include <vector>

#include "check.h"
#include "counting_allocator.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

constexpr int32_t kSwitchEvery = 10;
constexpr int32_t kCycle[] = {
    KB_TONE_TIMBRE_PIANO,
    KB_TONE_TIMBRE_GUITAR,
    KB_TONE_TIMBRE_STRINGS,
    KB_TONE_TIMBRE_PAD,
    KB_TONE_TIMBRE_SINE,
};

void Sound(kb_engine* engine) {
  kb_tone_set_voicing(engine, kDrone, KB_TONE_VOICING_MAJOR);
  kb_tone_load_instrument(
      engine,
      KB_TONE_TIMBRE_PIANO,
      KITBAG_INSTRUMENT_ASSETS "/piano"
  );
  kb_tone_load_instrument(
      engine,
      KB_TONE_TIMBRE_GUITAR,
      KITBAG_INSTRUMENT_ASSETS "/guitar"
  );
  kb_tone_load_instrument(
      engine,
      KB_TONE_TIMBRE_STRINGS,
      KITBAG_INSTRUMENT_ASSETS "/strings"
  );
  kb_tone_set_timbre(engine, kNote, KB_TONE_TIMBRE_PAD);
  kb_tone_set_timbre(engine, kDrone, KB_TONE_TIMBRE_PIANO);
  kb_tone_start(engine, kDrone);
  kb_tone_play(engine, kNote, 100.0);
}

}  // namespace

void RunAllocationTests() {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  Sound(engine);
  std::vector<float> block(static_cast<size_t>(kBlockFrames) * 2);
  const size_t before = kitbag_test::t_allocations;
  for (int i = 0; i < 100; ++i) {
    kb_tone_set_detune_cents(engine, kNote, i % 2 == 0 ? 20.0 : -20.0);
    if (i % kSwitchEvery == 0) {
      const int32_t timbre = kCycle[(i / kSwitchEvery) % std::size(kCycle)];
      kb_tone_set_timbre(engine, kDrone, timbre);
      kb_tone_set_note(engine, kDrone, KB_TONE_DEFAULT_NOTE + i / kSwitchEvery);
    }
    kb_engine_render(engine, block.data(), kBlockFrames);
  }
  kitbag_test::Check(
      kitbag_test::t_allocations == before,
      "alloc: rendering, switching instruments and moving zones allocates "
      "nothing"
  );
  void* volatile probe = ::operator new(1);
  ::operator delete(probe);
  kitbag_test::Check(
      kitbag_test::t_allocations > before,
      "alloc: the counter sees operator new"
  );
  kb_engine_destroy(engine);
}

}  // namespace tone_test

namespace {

constexpr int kExpectedChecks = 308;

void RunAll() {
  tone_test::RunPitchTests();
  tone_test::RunClickTests();
  tone_test::RunLifecycleTests();
  tone_test::RunDetuneTests();
  tone_test::RunArticulationTests();
  tone_test::RunQueueTests();
  tone_test::RunAllocationTests();
  tone_test::RunEnvelopeShapeTests();
  tone_test::RunInstrumentTests();
  tone_test::RunPadTests();
  tone_test::RunSamplePitchTests();
  tone_test::RunSampleSoundTests();
  tone_test::RunSampleExactTests();
  tone_test::RunSampleRejectTests();
  tone_test::RunSourceTests();
}

}  // namespace

int main() {
  using kitbag_test::g_checks;
  using kitbag_test::g_failures;
  RunAll();
  std::printf(
      "tone_verify: worst pitch error %.6f cents\n",
      tone_test::WorstPitchCents()
  );
  if (g_checks != kExpectedChecks) {
    std::fprintf(
        stderr,
        "tone_verify: ran %d checks, expected %d\n",
        g_checks,
        kExpectedChecks
    );
    return 1;
  }
  if (g_failures != 0) {
    std::fprintf(stderr, "tone_verify: %d failure(s)\n", g_failures);
    return 1;
  }
  std::printf("tone_verify: all %d checks passed\n", g_checks);
  return 0;
}
