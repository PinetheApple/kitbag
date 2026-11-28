#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>

#include "check.h"
#include "click_take.h"
#include "engine.h"
#include "rt/fake_audio_server.h"
#include "rt/monotonic_clock.h"

namespace {

using fake_server::FakeAudioServer;
using kitbag::Engine;
using kitbag_test::Check;
using Clock = std::chrono::steady_clock;
using Ms = std::chrono::milliseconds;

constexpr int kExpectedChecks = 22;
constexpr double kBpm = 137.0;
constexpr uint64_t kStartFrame = 1234;
constexpr uint64_t kSecond = Engine::kSampleRate;
constexpr uint64_t kWarmFrames = kSecond / 2;
constexpr size_t kCaptureFrames = 60 * kSecond;
constexpr Ms kRecoverWithin{2000};
constexpr Ms kStallRecoverWithin{3500};
constexpr Ms kSettle{300};
constexpr Ms kStableFor{1000};
constexpr Ms kPoll{1};
constexpr uint32_t kIdleGraceMs = 50;
constexpr int64_t kClickTolerance = 1;
constexpr size_t kMinClicksAfterKill = 2;

struct Rig {
  FakeAudioServer server{kCaptureFrames};
  Engine engine;
  bool ok = server.ok() && engine.Init(server.context());
};

struct Watch {
  uint64_t last = 0;
  bool monotonic = true;
};

template <typename Done>
bool WaitFor(Done done, Ms within) {
  const auto deadline = Clock::now() + within;
  while (Clock::now() < deadline) {
    if (done()) return true;
    std::this_thread::sleep_for(kPoll);
  }
  return false;
}

bool WaitRendered(const Engine& engine, uint64_t frames, Ms within, Watch* w) {
  return WaitFor(
      [&] {
        const uint64_t now = engine.frames_rendered();
        w->monotonic = w->monotonic && now >= w->last;
        w->last = now;
        return engine.is_running() && now >= frames;
      },
      within
  );
}

void StartClick(Engine* engine) {
  engine->metronome().SetTempo(kBpm);
  engine->metronome().StartAt(kStartFrame);
}

uint64_t Warm(Rig* rig, Watch* watch) {
  StartClick(&rig->engine);
  rig->engine.Start();
  WaitRendered(rig->engine, kWarmFrames, kRecoverWithin, watch);
  return rig->engine.frames_rendered();
}

std::vector<int64_t> ReferenceClicks(size_t frames) {
  constexpr uint32_t kBlock = fake_server::kPeriodFrames;
  Engine reference;
  StartClick(&reference);
  std::vector<float> block(static_cast<size_t>(kBlock) * Engine::kChannelCount);
  std::vector<float> left;
  left.reserve(frames + kBlock);
  while (left.size() < frames) {
    reference.RenderOffline(block.data(), kBlock, kitbag::MonotonicNs());
    for (uint32_t i = 0; i < kBlock; ++i) {
      left.push_back(block[static_cast<size_t>(i) * Engine::kChannelCount]);
    }
  }
  return click_take::DetectClicks(left);
}

std::vector<int64_t> Before(const std::vector<int64_t>& clicks, int64_t end) {
  std::vector<int64_t> kept;
  for (int64_t click : clicks) {
    if (click < end) kept.push_back(click);
  }
  return kept;
}

bool OnGrid(int64_t click, const std::vector<int64_t>& grid) {
  for (int64_t beat : grid) {
    if (std::llabs(click - beat) <= kClickTolerance) return true;
  }
  std::printf(
      "  click at %lld is off the grid\n",
      static_cast<long long>(click)
  );
  return false;
}

bool ClicksOnGrid(const std::vector<float>& capture, uint64_t kill_frame) {
  const int64_t end =
      static_cast<int64_t>(capture.size()) - fake_server::kPeriodFrames;
  const std::vector<int64_t> heard =
      Before(click_take::DetectClicks(capture), end);
  const std::vector<int64_t> grid =
      Before(ReferenceClicks(capture.size()), end);
  size_t after_kill = 0;
  for (int64_t click : heard) {
    if (!OnGrid(click, grid)) return false;
    if (click > static_cast<int64_t>(kill_frame)) ++after_kill;
  }
  const bool at_most_one_dropped = heard.size() + 1 >= grid.size();
  return at_most_one_dropped && after_kill >= kMinClicksAfterKill;
}

bool ClockCarriedOn(Rig* rig, const Watch& watch) {
  return watch.monotonic && !rig->server.went_backwards() &&
         rig->server.largest_skip() <= fake_server::kPeriodFrames;
}

void TestKilledStreamReopens() {
  Rig rig;
  Check(rig.ok, "kill: the engine opens on the fake server");
  Watch watch;
  const uint64_t kill_frame = Warm(&rig, &watch);
  rig.server.Kill();
  Check(
      WaitRendered(rig.engine, kill_frame + kSecond, kRecoverWithin, &watch),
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
  Check(
      ClicksOnGrid(rig.server.Capture(), kill_frame),
      "kill: clicks after the reopen land on the original grid"
  );
}

void TestSilentDeathReopens() {
  Rig rig;
  Watch watch;
  const uint64_t kill_frame = Warm(&rig, &watch);
  rig.server.Kill(true);
  Check(
      WaitRendered(
          rig.engine,
          kill_frame + kSecond,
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
  Watch watch;
  Check(
      WaitRendered(rig.engine, frames + kSecond, kRecoverWithin, &watch),
      "idle: and the new stream renders"
  );
  rig.engine.Stop();
}

void TestServerDownThenBack() {
  Rig rig;
  Watch watch;
  Warm(&rig, &watch);
  rig.server.set_down(true);
  rig.server.Kill();
  std::this_thread::sleep_for(kSettle);
  Check(!rig.engine.is_running(), "down: no stream while the server is down");
  rig.server.set_down(false);
  uint64_t frames = rig.engine.frames_rendered();
  Check(
      WaitRendered(rig.engine, frames + kSecond, kStallRecoverWithin, &watch),
      "down: the watchdog reopens once the server is back"
  );
  rig.server.set_down(true);
  rig.server.Kill();
  std::this_thread::sleep_for(kSettle);
  Check(!rig.engine.Start(), "down: Start reports failure while it is down");
  rig.server.set_down(false);
  Check(rig.engine.Start(), "down: Start succeeds once it is back");
  frames = rig.engine.frames_rendered();
  Check(
      WaitRendered(rig.engine, frames + kSecond, kRecoverWithin, &watch),
      "down: and renders"
  );
  rig.engine.Stop();
}

void TestWiderStreamAfterReopen() {
  Rig rig;
  const uint32_t width = rig.engine.device_callback_frames();
  Watch watch;
  const uint64_t kill_frame = Warm(&rig, &watch);
  rig.server.set_wide(true);
  rig.server.Kill();
  Check(
      WaitRendered(rig.engine, kill_frame + kSecond, kRecoverWithin, &watch),
      "wide: a stream reopened with a wider period renders"
  );
  rig.engine.Stop();
  Check(
      rig.engine.device_callback_frames() == width,
      "wide: callbacks keep the width the read-ahead was sized for"
  );
  Check(ClockCarriedOn(&rig, watch), "wide: no frame lost or repeated");
  Check(
      ClicksOnGrid(rig.server.Capture(), kill_frame),
      "wide: clicks stay on the original grid"
  );
  Check(
      rig.server.callback_allocations() == 0,
      "wide: the callback allocated nothing across the reopen"
  );
}

void TestDroppedStreamRestarts() {
  Rig rig;
  Watch watch;
  const uint64_t frames = Warm(&rig, &watch);
  rig.server.DropStream();
  Check(
      WaitRendered(rig.engine, frames + kSecond, kRecoverWithin, &watch),
      "control: a stream stopped with the server alive restarts"
  );
  Check(rig.server.inits() == 1, "control: and needs no new stream");
  rig.engine.Stop();
}

}  // namespace

int main() {
  TestKilledStreamReopens();
  TestSilentDeathReopens();
  TestStartAfterIdleStop();
  TestServerDownThenBack();
  TestWiderStreamAfterReopen();
  TestDroppedStreamRestarts();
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
