#include "kitbag_api.h"

#include <algorithm>
#include <cstdint>
#include <filesystem>
#include <string>

#include "abi_test_render.h"
#include "check.h"
#include "kitbag_metronome_slot_api.h"
#include "kitbag_song_start_api.h"
#include "metronome/metronome.h"
#include "mixer/mixer.h"
#include "player/player.h"
#include "wav_fixture.h"

namespace abi_test {
namespace {

using kitbag_test::Check;

constexpr int32_t kStandalone = KB_METRONOME_SLOT_STANDALONE;
constexpr auto kMostQueued = static_cast<int>(
    std::max(
        {kitbag::Metronome::kCommandRingSize,
         kitbag::Mixer::kCommandRingSize,
         kitbag::Player::kCommandRingSize}
    ) +
    1
);
constexpr uint32_t kBlockFrames = 480;
constexpr double kBeatFrames = 24000.0;
constexpr int32_t kBeatsPerBar = 4;
constexpr double kQueuedBpm = 97.0;
constexpr double kAnchorBpm = 120.0;
constexpr float kQueuedGain = 0.8F;
constexpr uint64_t kSongFrames = 48000;

struct RefusedStart {
  void (*fill)(kb_engine*);
  void (*start)(kb_engine*);
  void (*undo)(kb_engine*);
  bool (*sounding)(const kb_engine*);
  const char* song = nullptr;
  kb_result (*load)(kb_engine*, const char*) = nullptr;
};

void QueueTempo(kb_engine* engine) {
  kb_metronome_set_tempo(engine, kQueuedBpm);
}
void QueueSlotTempo(kb_engine* engine) {
  kb_metronome_slot_set_tempo(engine, kStandalone, kQueuedBpm);
}
void QueueGain(kb_engine* engine) {
  kb_mixer_set_master_gain(engine, kQueuedGain);
}
void StartAtNow(kb_engine* engine) {
  kb_metronome_start_at(engine, kb_engine_frames_rendered(engine));
}
void AnchorNow(kb_engine* engine) {
  kb_metronome_anchor_external(
      engine,
      0.0,
      kb_engine_frames_rendered(engine),
      kAnchorBpm
  );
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
kb_result LoadMixerTrack(kb_engine* engine, const char* path) {
  return kb_mixer_load_track(engine, 0, path);
}
void QueueSeek(kb_engine* engine) {
  kb_player_seek(engine, 0);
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
bool PlayerPlaying(const kb_engine* engine) {
  return kb_player_is_playing(engine) != 0;
}

void Recover(kb_engine* engine) {
  Render(engine, kBlockFrames);
}

kb_engine* CreateEngine() {
  kb_engine* engine = nullptr;
  if (kb_engine_create(&engine) == KB_OK) return engine;
  Check(false, "refused start: the engine creates");
  return nullptr;
}

// The device stays down, so nothing drains the ring until the offline pull.
bool StartSoundsAfterUndo(
    kb_engine* engine,
    const RefusedStart& path,
    int queued
) {
  for (int i = 0; i < queued; ++i) path.fill(engine);
  path.start(engine);
  path.undo(engine);
  Recover(engine);
  const bool sounded = path.sounding(engine);
  path.undo(engine);
  Recover(engine);
  return sounded;
}

bool StartSoundsAfterFullRingUndo(kb_engine* engine, const RefusedStart& path) {
  for (int i = 0; i < kMostQueued; ++i) path.fill(engine);
  path.undo(engine);
  Recover(engine);
  path.start(engine);
  Recover(engine);
  const bool sounded = path.sounding(engine);
  path.undo(engine);
  Recover(engine);
  return sounded;
}

struct Labels {
  const char* starts;
  const char* stays;
  const char* restarts;
};

void ExpectNoSurprise(const RefusedStart& path, const Labels& labels) {
  kb_engine* engine = CreateEngine();
  if (engine == nullptr) return;
  if (path.load != nullptr) path.load(engine, path.song);
  path.start(engine);
  Recover(engine);
  Check(path.sounding(engine), labels.starts);
  path.undo(engine);
  Recover(engine);
  bool sounded = false;
  for (int queued = 0; queued <= kMostQueued && !sounded; ++queued) {
    sounded = StartSoundsAfterUndo(engine, path, queued);
  }
  Check(!sounded, labels.stays);
  Check(StartSoundsAfterFullRingUndo(engine, path), labels.restarts);
  kb_engine_destroy(engine);
}

void ExpectFillsShareTheStartsSlot() {
  kb_engine* engine = CreateEngine();
  if (engine == nullptr) return;
  Check(
      kb_metronome_selected_slot(engine) == kStandalone,
      "refused start: selected-slot calls reach the standalone slot by default"
  );
  kb_engine_destroy(engine);
}

void RunMetronomeRefusals() {
  ExpectNoSurprise(
      {QueueTempo, kb_metronome_start, kb_metronome_stop, ClickRunning},
      {"refused start: start plays once recovered",
       "refused start: a full ring never loses start's stop",
       "refused start: start after a cancelled start still plays"}
  );
  ExpectNoSurprise(
      {QueueTempo, StartAtNow, kb_metronome_stop, ClickRunning},
      {"refused start: start_at plays once recovered",
       "refused start: a full ring never loses start_at's stop",
       "refused start: start_at after a cancelled start still plays"}
  );
  ExpectNoSurprise(
      {QueueTempo, AnchorNow, kb_metronome_stop, ClickRunning},
      {"refused start: an external anchor plays once recovered",
       "refused start: a full ring never loses an anchor's stop",
       "refused start: an anchor after a cancelled one still plays"}
  );
}

void RunSlotRefusals() {
  ExpectNoSurprise(
      {QueueSlotTempo, SlotStartAtNow, SlotPause, ClickRunning},
      {"refused start: slot start_at plays once recovered",
       "refused start: a full ring never loses a slot start's pause",
       "refused start: slot start_at after a cancelled one still plays"}
  );
  ExpectNoSurprise(
      {QueueSlotTempo, CountInNow, SlotStop, ClickRunning},
      {"refused start: a count-in plays once recovered",
       "refused start: a full ring never loses a count-in's stop",
       "refused start: a count-in after a cancelled one still plays"}
  );
}

struct HaltLabels {
  const char* silences;
  const char* resumes;
};

void ExpectDroppedHaltSilences(
    const RefusedStart& path,
    const HaltLabels& labels
) {
  kb_engine* engine = CreateEngine();
  if (engine == nullptr) return;
  if (path.load != nullptr) path.load(engine, path.song);
  path.start(engine);
  Recover(engine);
  const bool started = path.sounding(engine);
  for (int i = 0; i < kMostQueued; ++i) path.fill(engine);
  path.undo(engine);
  Recover(engine);
  Check(started && !path.sounding(engine), labels.silences);
  path.undo(engine);
  path.start(engine);
  Recover(engine);
  Check(path.sounding(engine), labels.resumes);
  kb_engine_destroy(engine);
}

struct CountIns {
  bool first = false;
  bool again = false;
};

CountIns CountInsAroundDropped(void (*undo)(kb_engine*)) {
  CountIns counts;
  kb_engine* engine = CreateEngine();
  if (engine == nullptr) return counts;
  kb_metronome_set_count_in(engine, 1, 0, 0);
  kb_metronome_start(engine);
  Recover(engine);
  counts.first = kb_metronome_counting_in(engine) != 0;
  for (int i = 0; i < kMostQueued; ++i) QueueTempo(engine);
  undo(engine);
  Recover(engine);
  kb_metronome_start(engine);
  Recover(engine);
  counts.again = kb_metronome_counting_in(engine) != 0;
  kb_engine_destroy(engine);
  return counts;
}

void ExpectDroppedStopKeepsItsKind() {
  const CountIns stopped = CountInsAroundDropped(kb_metronome_stop);
  Check(
      stopped.first && stopped.again,
      "refused start: a dropped stop re-arms the count-in"
  );
  const CountIns paused = CountInsAroundDropped(kb_metronome_pause);
  Check(
      paused.first && !paused.again,
      "refused start: a dropped pause leaves the count-in spent"
  );
}

void RunRunningMetronomeRefusals() {
  ExpectDroppedStopKeepsItsKind();
  ExpectDroppedHaltSilences(
      {QueueTempo, kb_metronome_start, kb_metronome_stop, ClickRunning},
      {"refused start: a full ring never loses a running click's stop",
       "refused start: stop then start in one block runs the click"}
  );
  ExpectDroppedHaltSilences(
      {QueueTempo, kb_metronome_start, kb_metronome_pause, ClickRunning},
      {"refused start: a full ring never loses a running click's pause",
       "refused start: pause then start in one block runs the click"}
  );
}

void ExpectDroppedMixerPauseSilences(const std::string& song) {
  ExpectDroppedHaltSilences(
      {QueueGain,
       kb_mixer_play,
       kb_mixer_pause,
       MixerPlaying,
       song.c_str(),
       LoadMixerTrack},
      {"refused start: a full ring never loses a playing mixer's pause",
       "refused start: pause then play in one block plays the mixer"}
  );
}

void ExpectDroppedMixerStopSilences(const std::string& song) {
  ExpectDroppedHaltSilences(
      {QueueGain,
       PlayAtNow,
       kb_mixer_stop,
       MixerPlaying,
       song.c_str(),
       LoadMixerTrack},
      {"refused start: a full ring never loses a playing mixer's stop",
       "refused start: stop then play_at in one block plays the mixer"}
  );
}

void ExpectMixerPlayNoSurprise(const std::string& song) {
  ExpectNoSurprise(
      {QueueGain,
       kb_mixer_play,
       kb_mixer_pause,
       MixerPlaying,
       song.c_str(),
       LoadMixerTrack},
      {"refused start: mixer play plays once recovered",
       "refused start: a full ring never loses mixer play's pause",
       "refused start: mixer play after a cancelled one still plays"}
  );
}

void ExpectMixerPlayAtNoSurprise(const std::string& song) {
  ExpectNoSurprise(
      {QueueGain,
       PlayAtNow,
       kb_mixer_pause,
       MixerPlaying,
       song.c_str(),
       LoadMixerTrack},
      {"refused start: mixer play_at plays once recovered",
       "refused start: a full ring never loses play_at's pause",
       "refused start: play_at after a cancelled one still plays"}
  );
}

void RunMixerRefusals(const std::string& song) {
  ExpectDroppedMixerPauseSilences(song);
  ExpectDroppedMixerStopSilences(song);
  ExpectMixerPlayNoSurprise(song);
  ExpectMixerPlayAtNoSurprise(song);
}

void RunPlayerRefusals(const std::string& song) {
  ExpectDroppedHaltSilences(
      {QueueSeek,
       kb_player_play,
       kb_player_pause,
       PlayerPlaying,
       song.c_str(),
       kb_player_load},
      {"refused start: a full ring never loses a playing player's pause",
       "refused start: pause then play in one block plays the player"}
  );
  ExpectNoSurprise(
      {QueueSeek,
       kb_player_play,
       kb_player_pause,
       PlayerPlaying,
       song.c_str(),
       kb_player_load},
      {"refused start: player play plays once recovered",
       "refused start: a full ring never loses player play's pause",
       "refused start: player play after a cancelled one still plays"}
  );
}

}  // namespace

void RunRefusedStartAbiTests() {
  ExpectFillsShareTheStartsSlot();
  RunMetronomeRefusals();
  RunSlotRefusals();
  RunRunningMetronomeRefusals();
  const std::string song = media_test::UniqueTempPath("kitbag_abi_refused");
  media_test::WriteWav(song, kSongFrames);
  RunMixerRefusals(song);
  RunPlayerRefusals(song);
  std::filesystem::remove(song);
}

}  // namespace abi_test
