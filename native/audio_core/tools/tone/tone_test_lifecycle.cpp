#include <cmath>
#include <limits>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr double kNoteMs = 250.0;

void TestShortNote() {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  kb_tone_set_level(engine, kNote, KB_TONE_DEFAULT_LEVEL);
  Check(kb_tone_play(engine, kNote, kNoteMs) == KB_OK, "note: play accepted");
  const std::vector<float> mono = RenderMono(engine, 0.5);
  Check(Peak(mono, Frames(0.05), Frames(0.1)) > 0.45, "note: full level");
  Check(Peak(mono, Frames(0.235), Frames(0.245)) > 0.45, "note: lasts 250 ms");
  Check(Peak(mono, Frames(0.27), Frames(0.28)) < 0.45, "note: then releases");
  Check(Peak(mono, Frames(0.27), Frames(0.28)) > 0.1, "note: over a fade");
  Check(Peak(mono, Frames(0.35), mono.size()) == 0.0, "note: silent after");
  Check(kb_tone_is_sounding(engine, kNote) == 0, "note: mirror reads ended");
  Check(kb_engine_idle(engine) == 1, "note: lets the stream go idle");
  kb_engine_destroy(engine);
}

void TestStreamHold() {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  Check(kb_engine_idle(engine) == 1, "hold: idle before any tone");
  kb_tone_start(engine, kDrone);
  Check(kb_engine_idle(engine) == 0, "hold: start holds before the callback");
  RenderMono(engine, 0.1);
  Check(kb_tone_is_sounding(engine, kDrone) == 1, "hold: mirror reads on");
  kb_tone_stop(engine, kDrone);
  Check(kb_engine_idle(engine) == 0, "hold: the release still holds");
  RenderMono(engine, 0.2);
  Check(kb_engine_idle(engine) == 1, "hold: released after the release");
  kb_tone_play(engine, kNote, kNoteMs);
  Check(kb_engine_idle(engine) == 0, "hold: a short note holds");
  RenderMono(engine, 0.5);
  Check(kb_engine_idle(engine) == 1, "hold: and lets go when it ends");
  kb_engine_destroy(engine);
}

void TestRejectedIndices(kb_engine* engine) {
  constexpr kb_result kBad = KB_ERROR_INVALID_ARGUMENT;
  Check(kb_tone_start(engine, -1) == kBad, "reject: voice -1");
  Check(
      kb_tone_start(engine, KB_TONE_VOICES) == kBad,
      "reject: voice past end"
  );
  Check(kb_tone_set_note(engine, kDrone, 128) == kBad, "reject: note 128");
  Check(kb_tone_set_note(engine, kDrone, -1) == kBad, "reject: note -1");
  Check(
      kb_tone_set_interval(engine, kDrone, KB_TONE_INTERVALS) == kBad,
      "reject: interval"
  );
  Check(
      kb_tone_set_voicing(engine, kDrone, KB_TONE_VOICINGS) == kBad,
      "reject: voicing"
  );
  Check(
      kb_tone_set_timbre(engine, kDrone, KB_TONE_TIMBRES) == kBad,
      "reject: timbre"
  );
}

void TestRejectedAmounts(kb_engine* engine) {
  const double nan = std::numeric_limits<double>::quiet_NaN();
  constexpr kb_result kBad = KB_ERROR_INVALID_ARGUMENT;
  Check(
      kb_tone_set_fine_cents(engine, kDrone, KB_TONE_MAX_CENTS + 0.1) == kBad,
      "reject: fine"
  );
  Check(
      kb_tone_set_detune_cents(
          engine,
          kDrone,
          -KB_TONE_MAX_DETUNE_CENTS - 0.1
      ) == kBad,
      "reject: det"
  );
  Check(kb_tone_set_detune_cents(engine, kDrone, nan) == kBad, "reject: NaN");
  Check(kb_tone_set_level(engine, kDrone, nan) == kBad, "reject: NaN level");
  Check(kb_tone_play(engine, kNote, 0.0) == kBad, "reject: empty note");
  Check(
      kb_tone_play(engine, kNote, KB_TONE_MAX_NOTE_MS + 1.0) == kBad,
      "reject: long note"
  );
  Check(kb_tuner_set_a4(engine, nan) == kBad, "reject: NaN A4");
  Check(kb_tone_start(nullptr, kDrone) == kBad, "reject: null engine");
  Check(kb_tone_is_sounding(nullptr, kDrone) == 0, "reject: null mirror");
  Check(kb_engine_idle(engine) == 1, "reject: nothing was started");
}

void TestQueueFull(kb_engine* engine) {
  int accepted = 0;
  while (accepted < 1000 && kb_tone_set_level(engine, kDrone, 0.3) == KB_OK) {
    ++accepted;
  }
  Check(accepted == KB_TONE_QUEUE_CALLS, "queue: holds its documented calls");
  Check(kb_tone_start(engine, kDrone) == KB_ERROR_BUSY, "queue: full is busy");
  Check(kb_engine_idle(engine) == 1, "queue: a busy start sets no intent");
  RenderMono(engine, 0.01);
  Check(kb_tone_start(engine, kDrone) == KB_OK, "queue: drained by a block");
}

}  // namespace

void RunLifecycleTests() {
  TestShortNote();
  TestStreamHold();
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  TestRejectedIndices(engine);
  TestRejectedAmounts(engine);
  TestQueueFull(engine);
  kb_engine_destroy(engine);
}

}  // namespace tone_test
