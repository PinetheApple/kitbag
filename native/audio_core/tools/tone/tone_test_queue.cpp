#include <chrono>
#include <cstdint>
#include <thread>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr int kFlood = 3 * KB_TONE_QUEUE_CALLS;
constexpr int kRetries = 1000;

void TestStoppedFlood() {
  constexpr int32_t kD4 = 62;
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  bool all_ok = true;
  for (int i = 0; i < kFlood; ++i) {
    all_ok &= kb_tuner_set_a4(engine, 440.0 + i % 5) == KB_OK;
    all_ok &= kb_tone_set_note(engine, kDrone, 40 + i % 30) == KB_OK;
    all_ok &= kb_tone_set_level(engine, kDrone, 0.3) == KB_OK;
  }
  Check(all_ok, "queue: setters past the queue size succeed while stopped");
  all_ok &= kb_tuner_set_a4(engine, 442.0) == KB_OK;
  all_ok &= kb_tone_set_note(engine, kDrone, kD4) == KB_OK;
  Check(kb_tone_start(engine, kDrone) == KB_OK, "queue: start after a flood");
  Check(
      kb_tone_get_note(engine, kDrone) == kD4,
      "queue: applied before render"
  );
  RenderMono(engine, kSteadySeconds);
  CheckPitch(
      RenderMono(engine, 1.6),
      ExpectedHz(442.0, kD4, 1.0, 0.0),
      "the last of a stopped flood"
  );
  kb_engine_destroy(engine);
}

kb_result Retry(kb_engine* engine, int32_t note) {
  kb_result result = KB_ERROR_BUSY;
  for (int i = 0; i < kRetries && result == KB_ERROR_BUSY; ++i) {
    result = kb_tone_set_note(engine, kDrone, note);
    if (result == KB_ERROR_BUSY) {
      std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
  }
  return result;
}

bool SendNotes(kb_engine* engine, int32_t first, int count) {
  bool all_ok = true;
  for (int i = 0; i < count; ++i) {
    all_ok &= Retry(engine, first + i % 24) == KB_OK;
  }
  return all_ok;
}

void TestDeviceInterleave() {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  bool all_ok = SendNotes(engine, 40, kFlood);
  Check(kb_engine_start(engine) == KB_OK, "order: the device starts");
  all_ok &= SendNotes(engine, 41, kFlood);
  kb_engine_stop(engine);
  const int32_t last_running = 41 + (kFlood - 1) % 24;
  Check(
      kb_tone_get_note(engine, kDrone) == last_running,
      "order: a stop applies what the callback had not"
  );
  all_ok &= SendNotes(engine, 43, 5);
  kb_engine_start(engine);
  all_ok &= SendNotes(engine, 50, 7);
  kb_engine_stop(engine);
  Check(all_ok, "order: every setter across starts and stops lands");
  Check(kb_tone_get_note(engine, kDrone) == 56, "order: the last one wins");
  kb_engine_destroy(engine);
}

void TestReadbackEdges() {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  Check(
      kb_tone_get_note(engine, kNote) == KB_TONE_DEFAULT_NOTE &&
          kb_tone_get_level(engine, kNote) == KB_TONE_DEFAULT_LEVEL,
      "readback: defaults"
  );
  Check(
      kb_tone_get_note(engine, KB_TONE_VOICES) == KB_TONE_NO_SETTING &&
          kb_tone_get_timbre(nullptr, kNote) == KB_TONE_NO_SETTING &&
          kb_tone_get_level(nullptr, kNote) == 0.0,
      "readback: bad voice and null engine"
  );
  kb_engine_destroy(engine);
}

void TestReadbacks() {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return;
  kb_tone_set_note(engine, kNote, 64);
  kb_tone_set_interval(engine, kNote, 9);
  kb_tone_set_voicing(engine, kNote, KB_TONE_VOICING_MINOR);
  kb_tone_set_timbre(engine, kNote, KB_TONE_TIMBRE_REED);
  kb_tone_set_level(engine, kNote, 1.7);
  Check(kb_tone_get_note(engine, kNote) == 64, "readback: note");
  Check(kb_tone_get_interval(engine, kNote) == 9, "readback: interval");
  Check(
      kb_tone_get_voicing(engine, kNote) == KB_TONE_VOICING_MINOR,
      "readback: voicing"
  );
  Check(
      kb_tone_get_timbre(engine, kNote) == KB_TONE_TIMBRE_REED,
      "readback: timbre"
  );
  Check(kb_tone_get_level(engine, kNote) == 1.0, "readback: clamped level");
  Check(
      kb_tone_get_note(engine, kDrone) == KB_TONE_DEFAULT_NOTE,
      "readback: per voice"
  );
  kb_engine_destroy(engine);
}

}  // namespace

void RunQueueTests() {
  TestStoppedFlood();
  TestDeviceInterleave();
  TestReadbacks();
  TestReadbackEdges();
}

}  // namespace tone_test
