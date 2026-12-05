#include <atomic>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <memory>
#include <string>
#include <thread>
#include <vector>

#include "check.h"
#include "counting_allocator.h"
#include "engine.h"
#include "rt/device_recovery_support.h"
#include "rt/fake_audio_server.h"

namespace {

using kitbag_test::Check;
using recovery_test::ClicksBefore;
using recovery_test::ClockWatch;
using recovery_test::Engine;
using recovery_test::FakeAudioServer;
using recovery_test::kFramesPerSecond;
using recovery_test::MakeGrid;
using recovery_test::Ms;
using recovery_test::OnGrid;
using recovery_test::ReferenceClicks;
using recovery_test::Rig;
using recovery_test::StartClick;
using recovery_test::WaitFor;
using recovery_test::WaitRendered;

constexpr int kExpectedChecks = 44;
constexpr uint64_t kWarmFrames = kFramesPerSecond / 2;
constexpr int kKillCycles = 40;
constexpr Ms kRecoverWithin{2000};
constexpr Ms kStallRecoverWithin{3500};
constexpr Ms kSettle{300};
constexpr Ms kStableFor{1000};
constexpr uint32_t kIdleGraceMs = 50;
constexpr size_t kMinClicksAfterKill = 2;

uint64_t Warm(Rig* rig, ClockWatch* clock_watch) {
  StartClick(&rig->engine);
  rig->engine.Start();
  Check(
      WaitRendered(rig->engine, kWarmFrames, kRecoverWithin, clock_watch),
      "warm: the first stream renders before any fault"
  );
  return rig->engine.frames_rendered();
}

void CheckClicks(
    const std::vector<float>& capture,
    uint64_t kill_frame,
    const std::string& label
) {
  const int64_t end =
      static_cast<int64_t>(capture.size()) - fake_server::kPeriodFrames;
  const std::vector<int64_t> heard =
      ClicksBefore(click_take::DetectClicks(capture), end);
  const std::vector<int64_t> grid =
      ClicksBefore(ReferenceClicks(capture.size()), end);
  bool on_grid = true;
  size_t after_kill = 0;
  for (int64_t click : heard) {
    on_grid = on_grid && OnGrid(click, grid);
    if (click > static_cast<int64_t>(kill_frame)) ++after_kill;
  }
  Check(
      on_grid,
      (label + ": every click heard is on the original grid").c_str()
  );
  Check(
      heard.size() + 1 >= grid.size(),
      (label + ": at most the click in the dropped block goes unheard").c_str()
  );
  Check(
      after_kill >= kMinClicksAfterKill,
      (label + ": clicks are heard after the reopen").c_str()
  );
}

bool ClockCarriedOn(Rig* rig, const ClockWatch& watch) {
  return watch.monotonic && !rig->server.went_backwards() &&
         rig->server.largest_skip() <= fake_server::kPeriodFrames;
}

void TestKilledStreamReopens() {
  Rig rig;
  Check(rig.ok, "kill: the engine opens on the fake server");
  ClockWatch watch;
  const uint64_t kill_frame = Warm(&rig, &watch);
  rig.server.Kill();
  Check(
      WaitRendered(
          rig.engine,
          kill_frame + kFramesPerSecond,
          kRecoverWithin,
          &watch
      ),
      "kill: a stream the server killed is replaced and renders on"
  );
  Check(
      rig.server.inits() == 2,
      "kill: recovery opened a new stream rather than restarting the dead one"
  );
  rig.engine.Stop();
  Check(
      ClockCarriedOn(&rig, watch),
      "kill: the frame clock carries on across the reopen"
  );
  CheckClicks(rig.server.Capture(), kill_frame, "kill");
  Check(
      rig.server.reader_absent_pulls() == 0,
      "kill: the callback never ran while publishers were told it could not"
  );
}

void TestSilentDeathReopens() {
  Rig rig;
  Check(rig.ok, "silent: the engine opens on the fake server");
  ClockWatch watch;
  const uint64_t kill_frame = Warm(&rig, &watch);
  rig.server.Freeze();
  Check(
      WaitRendered(
          rig.engine,
          kill_frame + kFramesPerSecond,
          kStallRecoverWithin,
          &watch
      ),
      "silent: a stream that stalls without a stop is replaced"
  );
  const int starts = rig.server.starts();
  std::this_thread::sleep_for(kStableFor);
  Check(
      rig.server.inits() == 2 && rig.server.starts() == starts,
      "silent: one reopen and no restart loop after it"
  );
  rig.engine.Stop();
}

void TestStartAfterIdleStop() {
  Rig rig;
  rig.engine.set_idle_grace_ms(kIdleGraceMs);
  rig.engine.Start();
  const Engine& engine = rig.engine;
  Check(
      WaitFor([&] { return !engine.is_running(); }, kRecoverWithin),
      "idle: the idle engine stopped its stream"
  );
  rig.server.Kill();
  const uint64_t frames = rig.engine.frames_rendered();
  StartClick(&rig.engine);
  Check(rig.engine.Start(), "idle: Start after a server restart succeeds");
  ClockWatch watch;
  Check(
      WaitRendered(
          rig.engine,
          frames + kFramesPerSecond,
          kRecoverWithin,
          &watch
      ),
      "idle: and the new stream renders"
  );
  rig.engine.Stop();
}

void TakeServerDown(Rig* rig) {
  rig->server.set_down(true);
  rig->server.Kill();
  std::this_thread::sleep_for(kSettle);
}

void TestWatchdogReopensWhenServerReturns() {
  Rig rig;
  ClockWatch watch;
  Warm(&rig, &watch);
  TakeServerDown(&rig);
  Check(!rig.engine.is_running(), "down: no stream while the server is down");
  rig.server.set_down(false);
  const uint64_t frames = rig.engine.frames_rendered();
  Check(
      WaitRendered(
          rig.engine,
          frames + kFramesPerSecond,
          kStallRecoverWithin,
          &watch
      ),
      "down: the watchdog reopens once the server is back"
  );
  rig.engine.Stop();
}

void TestStartWhileServerDown() {
  Rig rig;
  ClockWatch watch;
  Warm(&rig, &watch);
  TakeServerDown(&rig);
  Check(!rig.engine.Start(), "down: Start reports failure while it is down");
  rig.server.set_down(false);
  Check(rig.engine.Start(), "down: Start succeeds once it is back");
  const uint64_t frames = rig.engine.frames_rendered();
  Check(
      WaitRendered(
          rig.engine,
          frames + kFramesPerSecond,
          kRecoverWithin,
          &watch
      ),
      "down: and renders"
  );
  rig.engine.Stop();
}

void TestWiderStreamAfterReopen() {
  Rig rig;
  const uint32_t width = rig.engine.device_callback_frames();
  ClockWatch watch;
  const uint64_t kill_frame = Warm(&rig, &watch);
  rig.server.set_wide(true);
  rig.server.Kill();
  Check(
      WaitRendered(
          rig.engine,
          kill_frame + kFramesPerSecond,
          kRecoverWithin,
          &watch
      ),
      "wide: a stream reopened with a wider period renders"
  );
  rig.engine.Stop();
  Check(
      rig.engine.device_callback_frames() == width,
      "wide: callbacks keep the width the read-ahead was sized for"
  );
  Check(ClockCarriedOn(&rig, watch), "wide: no frame lost or repeated");
  CheckClicks(rig.server.Capture(), kill_frame, "wide");
  Check(
      rig.server.callback_allocations() == 0,
      "wide: the callback allocated nothing across the reopen"
  );
}

void TestDroppedStreamRestarts() {
  Rig rig;
  ClockWatch watch;
  const uint64_t frames = Warm(&rig, &watch);
  rig.server.DropStream();
  Check(
      WaitRendered(
          rig.engine,
          frames + kFramesPerSecond,
          kRecoverWithin,
          &watch
      ),
      "control: a stream stopped with the server alive restarts"
  );
  Check(
      rig.server.inits() == 2,
      "control: a worker-thread stream that stopped itself is replaced"
  );
  rig.engine.Stop();
}

bool Recovered(Rig* rig, int inits_before, Ms within) {
  const Engine& engine = rig->engine;
  const FakeAudioServer& server = rig->server;
  return WaitFor(
      [&] { return server.inits() > inits_before && engine.is_running(); },
      within
  );
}

void PublishUntil(Engine* engine, const std::atomic<bool>* done) {
  for (int salt = 0; !done->load(); ++salt) {
    engine->metronome()
        .SetGrid(MakeGrid(salt), engine->frame_clock(), engine->is_running());
  }
}

bool FaultRepeatedly(Rig* rig) {
  bool all_recovered = true;
  for (int cycle = 0; cycle < kKillCycles; ++cycle) {
    const int inits = rig->server.inits();
    rig->server.Kill();
    all_recovered = Recovered(rig, inits, kRecoverWithin) && all_recovered;
  }
  const int inits = rig->server.inits();
  rig->server.Freeze();
  return Recovered(rig, inits, kStallRecoverWithin) && all_recovered;
}

void TestPublishDuringRecovery() {
  Rig rig;
  ClockWatch watch;
  Warm(&rig, &watch);
  std::atomic<bool> done{false};
  std::thread publisher(PublishUntil, &rig.engine, &done);
  const bool all_recovered = FaultRepeatedly(&rig);
  done.store(true);
  publisher.join();
  rig.engine.Stop();
  Check(
      all_recovered,
      "publish: every fault recovered while grids were swapped"
  );
  Check(
      rig.server.reader_absent_pulls() == 0,
      "publish: no payload was freed under a callback that could run"
  );
}

// A setter queued while the callback is frozen must be applied when the
// reopen fails, not left for the next setter.
void TestFailedReopenDrainsTone() {
  constexpr int32_t kNote = 64;
  Rig rig;
  ClockWatch watch;
  Warm(&rig, &watch);
  rig.server.Freeze();
  rig.engine.SendTone([](kitbag::Tone& tone) {
    return tone.SetNote(KB_TONE_VOICE_DRONE, kNote);
  });
  const kitbag::Tone& tone = rig.engine.tone();
  Check(
      tone.note(KB_TONE_VOICE_DRONE) == KB_TONE_DEFAULT_NOTE,
      "tone: a frozen callback leaves the setter queued"
  );
  TakeServerDown(&rig);
  Check(
      WaitFor(
          [&] {
            return !rig.engine.is_running() &&
                   tone.note(KB_TONE_VOICE_DRONE) == kNote;
          },
          kStallRecoverWithin
      ),
      "tone: a failed reopen applies the queued setter"
  );
  rig.engine.Stop();
}

}  // namespace

int main() {
  TestKilledStreamReopens();
  TestSilentDeathReopens();
  TestStartAfterIdleStop();
  TestWatchdogReopensWhenServerReturns();
  TestStartWhileServerDown();
  TestWiderStreamAfterReopen();
  TestDroppedStreamRestarts();
  TestPublishDuringRecovery();
  TestFailedReopenDrainsTone();
  recovery_test::TestStopAfterSelfStop();
  if (kitbag_test::g_checks != kExpectedChecks) {
    std::fprintf(
        stderr,
        "device_recovery_verify: ran %d checks, expected %d\n",
        kitbag_test::g_checks,
        kExpectedChecks
    );
    return 1;
  }
  if (kitbag_test::g_failures == 0) {
    std::printf("device_recovery_verify: all checks passed\n");
    return 0;
  }
  std::fprintf(
      stderr,
      "device_recovery_verify: %d failure(s)\n",
      kitbag_test::g_failures
  );
  return 1;
}
