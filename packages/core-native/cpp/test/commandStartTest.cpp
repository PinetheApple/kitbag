#include <cstdint>
#include <cstdio>
#include <string>

#include "KitbagCommands.h"
#include "KitbagEngine.h"
#include "kitbag_api.h"

namespace {

char engineStorage;
int failures = 0;
std::string calls;
kb_result startResult = KB_OK;
uint64_t metronomeStartedAt = 0;
constexpr double kAnchorFrame = 152965.0;
constexpr uint64_t kRenderedFrames = 96000;

void expectStart(int32_t (*command)(), const char* what, int32_t want,
                 const std::string& wantCalls) {
  calls.clear();
  const int32_t got = command();
  if (got != want || calls != wantCalls) {
    std::fprintf(stderr, "%s: %d, calls '%s'\n", what, got, calls.c_str());
    ++failures;
  }
}

int32_t metronomeStartAtAnchor() { return kitbag::commandMetronomeStart(kAnchorFrame); }

void expectStartsReported() {
  expectStart(kitbag::commandStandaloneStartNow, "service start", KB_OK, "start-at start ");
  expectStart(metronomeStartAtAnchor, "metronome start", KB_OK, "metronome-start-at start ");
  if (static_cast<double>(metronomeStartedAt) != kAnchorFrame) {
    std::fprintf(stderr, "metronome start frame %g\n", static_cast<double>(metronomeStartedAt));
    ++failures;
  }
  expectStart(kitbag::commandMixerPlay, "mixer play", KB_OK, "mixer-play start ");
}

void expectRefusedStartsUndone() {
  startResult = KB_ERROR_DEVICE_START_FAILED;
  expectStart(kitbag::commandStandaloneStartNow, "refused service start",
              KB_ERROR_DEVICE_START_FAILED, "start-at start click-pause ");
  expectStart(metronomeStartAtAnchor, "refused metronome start", KB_ERROR_DEVICE_START_FAILED,
              "metronome-start-at start metronome-stop ");
  expectStart(kitbag::commandMixerPlay, "refused mixer play", KB_ERROR_DEVICE_START_FAILED,
              "mixer-play start pause ");
  startResult = KB_OK;
}

}  // namespace

namespace kitbag {
kb_engine* kitbagEngine() { return reinterpret_cast<kb_engine*>(&engineStorage); }
}  // namespace kitbag

extern "C" uint64_t kb_engine_frames_rendered(const kb_engine*) { return kRenderedFrames; }
extern "C" void kb_metronome_slot_start_at(kb_engine*, int32_t slot, uint64_t frame) {
  calls += slot == KB_METRONOME_SLOT_STANDALONE && frame == kRenderedFrames ? "start-at "
                                                                            : "wrong-start-at ";
}
extern "C" void kb_metronome_slot_pause(kb_engine*, int32_t slot) {
  calls += slot == KB_METRONOME_SLOT_STANDALONE ? "click-pause " : "wrong-slot ";
}
extern "C" void kb_metronome_start_at(kb_engine*, uint64_t frame) {
  calls += "metronome-start-at ";
  metronomeStartedAt = frame;
}
extern "C" void kb_metronome_stop(kb_engine*) { calls += "metronome-stop "; }
extern "C" void kb_mixer_play(kb_engine*) { calls += "mixer-play "; }
extern "C" void kb_mixer_pause(kb_engine*) { calls += "pause "; }
extern "C" kb_result kb_engine_start(kb_engine*) {
  calls += "start ";
  return startResult;
}

int main() {
  expectStartsReported();
  expectRefusedStartsUndone();
  return failures == 0 ? 0 : 1;
}
