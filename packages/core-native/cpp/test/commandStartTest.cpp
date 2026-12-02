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
constexpr double kSongPos = 83.25;
constexpr double kSongBpm = 121.5;
constexpr double kSongRate = 1.25;
constexpr double kFractionalFrame = kAnchorFrame + 0.5;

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
int32_t selectPlayAlong() { return kitbag::commandMetronomeSelectSlot(KB_METRONOME_SLOT_PLAY_ALONG); }
int32_t anchorExternal() {
  return kitbag::commandMetronomeAnchorExternal(kSongPos, kAnchorFrame, kSongBpm);
}
int32_t anchorGrid() { return kitbag::commandMetronomeAnchorGrid(kSongPos, kAnchorFrame, kSongRate); }
int32_t anchorFractionalFrame() {
  return kitbag::commandMetronomeAnchorExternal(kSongPos, kFractionalFrame, kSongBpm);
}

void expectPlayAlongStarts(int32_t want, const std::string& undo) {
  const char* refused = want == KB_OK ? "" : "refused ";
  expectStart(selectPlayAlong, (std::string(refused) + "select").c_str(), want,
              "select start " + undo);
  expectStart(anchorExternal, (std::string(refused) + "anchor").c_str(), want,
              "anchor start " + undo);
  expectStart(anchorGrid, (std::string(refused) + "grid anchor").c_str(), want,
              "grid-anchor start " + undo);
}

void expectStartsReported() {
  expectStart(kitbag::commandStandaloneStartNow, "service start", KB_OK, "start-at start ");
  expectStart(metronomeStartAtAnchor, "metronome start", KB_OK, "metronome-start-at start ");
  if (static_cast<double>(metronomeStartedAt) != kAnchorFrame) {
    std::fprintf(stderr, "metronome start frame %g\n", static_cast<double>(metronomeStartedAt));
    ++failures;
  }
  expectStart(kitbag::commandMixerPlay, "mixer play", KB_OK, "mixer-play start ");
  expectPlayAlongStarts(KB_OK, "");
  expectStart(anchorFractionalFrame, "rejected anchor", KB_ERROR_INVALID_ARGUMENT, "");
}

void expectRefusedStartsUndone() {
  startResult = KB_ERROR_DEVICE_START_FAILED;
  expectStart(kitbag::commandStandaloneStartNow, "refused service start",
              KB_ERROR_DEVICE_START_FAILED, "start-at start click-pause ");
  expectStart(metronomeStartAtAnchor, "refused metronome start", KB_ERROR_DEVICE_START_FAILED,
              "metronome-start-at start metronome-stop ");
  expectStart(kitbag::commandMixerPlay, "refused mixer play", KB_ERROR_DEVICE_START_FAILED,
              "mixer-play start pause ");
  expectPlayAlongStarts(KB_ERROR_DEVICE_START_FAILED, "selected-pause ");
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
extern "C" void kb_metronome_pause(kb_engine*) { calls += "selected-pause "; }
extern "C" void kb_metronome_select_slot(kb_engine*, int32_t slot) {
  calls += slot == KB_METRONOME_SLOT_PLAY_ALONG ? "select " : "wrong-select ";
}
extern "C" int32_t kb_metronome_intends_to_play(const kb_engine*) { return 1; }
extern "C" void kb_metronome_anchor_external(kb_engine*, double songPos, uint64_t frame,
                                             double bpm) {
  const bool exact = songPos == kSongPos && bpm == kSongBpm && frame == kAnchorFrame;
  calls += exact ? "anchor " : "wrong-anchor ";
}
extern "C" void kb_metronome_anchor_grid(kb_engine*, double songPos, uint64_t frame, double rate) {
  const bool exact = songPos == kSongPos && rate == kSongRate && frame == kAnchorFrame;
  calls += exact ? "grid-anchor " : "wrong-grid-anchor ";
}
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
