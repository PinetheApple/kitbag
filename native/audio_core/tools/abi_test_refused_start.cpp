#include "kitbag_api.h"

#include <cstdint>
#include <filesystem>
#include <string>

#include "abi_test_render.h"
#include "check.h"
#include "kitbag_metronome_slot_api.h"
#include "kitbag_song_start_api.h"
#include "wav_fixture.h"

namespace abi_test {
namespace {

using kitbag_test::Check;

constexpr int32_t kStandalone = KB_METRONOME_SLOT_STANDALONE;
constexpr int kMostQueued = 200;
constexpr uint32_t kBlockFrames = 480;
constexpr double kBeatFrames = 24000.0;
constexpr int32_t kBeatsPerBar = 4;
constexpr double kQueuedBpm = 97.0;
constexpr float kQueuedGain = 0.8F;
constexpr uint64_t kSongFrames = 48000;

struct RefusedStart {
  void (*fill)(kb_engine*);
  void (*start)(kb_engine*);
  void (*undo)(kb_engine*);
  bool (*sounding)(const kb_engine*);
  const char* song = nullptr;
};

void QueueTempo(kb_engine* engine) {
  kb_metronome_slot_set_tempo(engine, kStandalone, kQueuedBpm);
}
void QueueGain(kb_engine* engine) {
  kb_mixer_set_master_gain(engine, kQueuedGain);
}
void StartAtNow(kb_engine* engine) {
  kb_metronome_start_at(engine, kb_engine_frames_rendered(engine));
}
void SlotStartAtNow(kb_engine* engine) {
  kb_metronome_slot_start_at(
      engine,
      kStandalone,
      kb_engine_frames_rendered(engine)
  );
}
void CountInNow(kb_engine* engine) {
  kb_metronome_slot_count_in_at(
      engine,
      kStandalone,
      kb_engine_frames_rendered(engine),
      kBeatFrames,
      kBeatsPerBar,
      1
  );
}
void PlayAtNow(kb_engine* engine) {
  kb_mixer_play_at(engine, kb_engine_frames_rendered(engine));
}
void SlotStop(kb_engine* engine) {
  kb_metronome_slot_stop(engine, kStandalone);
}
void SlotPause(kb_engine* engine) {
  kb_metronome_slot_pause(engine, kStandalone);
}
bool ClickRunning(const kb_engine* engine) {
  return kb_metronome_is_running(engine) != 0;
}
bool MixerPlaying(const kb_engine* engine) {
  return kb_mixer_is_playing(engine) != 0;
}

void Recover(kb_engine* engine) {
  Render(engine, kBlockFrames);
}

// The device stays down, so nothing drains the ring until the offline pull.
bool SurprisesAfterQueuing(
    kb_engine* engine,
    const RefusedStart& path,
    int queued
) {
  for (int i = 0; i < queued; ++i) path.fill(engine);
  path.start(engine);
  path.undo(engine);
  Recover(engine);
  const bool surprised = path.sounding(engine);
  path.undo(engine);
  Recover(engine);
  return surprised;
}

void ExpectNoSurprise(
    const RefusedStart& path,
    const char* starts,
    const char* stays
) {
  kb_engine* engine = nullptr;
  if (kb_engine_create(&engine) != KB_OK) return;
  if (path.song != nullptr) kb_mixer_load_track(engine, 0, path.song);
  path.start(engine);
  Recover(engine);
  Check(path.sounding(engine), starts);
  path.undo(engine);
  Recover(engine);
  bool surprised = false;
  for (int queued = 0; queued <= kMostQueued && !surprised; ++queued) {
    surprised = SurprisesAfterQueuing(engine, path, queued);
  }
  Check(!surprised, stays);
  kb_engine_destroy(engine);
}

}  // namespace

void RunRefusedStartAbiTests() {
  ExpectNoSurprise(
      {QueueTempo, StartAtNow, kb_metronome_stop, ClickRunning},
      "refused start: start_at plays once recovered",
      "refused start: a full ring never loses start_at's stop"
  );
  ExpectNoSurprise(
      {QueueTempo, SlotStartAtNow, SlotPause, ClickRunning},
      "refused start: slot start_at plays once recovered",
      "refused start: a full ring never loses a slot start's pause"
  );
  ExpectNoSurprise(
      {QueueTempo, CountInNow, SlotStop, ClickRunning},
      "refused start: a count-in plays once recovered",
      "refused start: a full ring never loses a count-in's stop"
  );
  const std::string song = media_test::UniqueTempPath("kitbag_abi_refused");
  media_test::WriteWav(song, kSongFrames);
  ExpectNoSurprise(
      {QueueGain, kb_mixer_play, kb_mixer_pause, MixerPlaying, song.c_str()},
      "refused start: mixer play plays once recovered",
      "refused start: a full ring never loses mixer play's pause"
  );
  ExpectNoSurprise(
      {QueueGain, PlayAtNow, kb_mixer_pause, MixerPlaying, song.c_str()},
      "refused start: mixer play_at plays once recovered",
      "refused start: a full ring never loses play_at's pause"
  );
  std::filesystem::remove(song);
}

}  // namespace abi_test
