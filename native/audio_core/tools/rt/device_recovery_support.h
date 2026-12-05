#ifndef KITBAG_TOOLS_RT_DEVICE_RECOVERY_SUPPORT_H
#define KITBAG_TOOLS_RT_DEVICE_RECOVERY_SUPPORT_H

#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <memory>
#include <thread>
#include <vector>

#include "check.h"
#include "click_take.h"
#include "engine.h"
#include "rt/fake_audio_server.h"
#include "rt/monotonic_clock.h"

namespace recovery_test {

using fake_server::FakeAudioServer;
using fake_server::Threading;
using kitbag::BeatGrid;
using kitbag::Engine;
using Clock = std::chrono::steady_clock;
using Ms = std::chrono::milliseconds;

constexpr double kBpm = 137.0;
constexpr uint64_t kStartFrame = 1234;
constexpr uint64_t kFramesPerSecond = Engine::kSampleRate;
constexpr size_t kCaptureFrames = 60 * kFramesPerSecond;
constexpr Ms kPoll{1};
constexpr int64_t kClickTolerance = 1;
constexpr int kGridBeats = 64;
constexpr double kGridBeatSec = 60.0 / kBpm;
constexpr double kSaltSec = 1e-4;
constexpr uint64_t kWarmFrames = kFramesPerSecond / 2;
constexpr Ms kRecoverWithin{2000};

struct Rig {
  explicit Rig(Threading threading = Threading::kWorker)
      : server(kCaptureFrames, threading) {}
  FakeAudioServer server;
  Engine engine;
  bool ok = server.ok() && engine.Init(server.context());
};

struct ClockWatch {
  uint64_t last = 0;
  bool monotonic = true;
};

template <typename Done>
inline bool WaitFor(Done done, Ms within) {
  const auto deadline = Clock::now() + within;
  while (Clock::now() < deadline) {
    if (done()) return true;
    std::this_thread::sleep_for(kPoll);
  }
  return false;
}

inline bool WaitRendered(
    const Engine& engine,
    uint64_t frames,
    Ms within,
    ClockWatch* clock_watch
) {
  return WaitFor(
      [&] {
        const uint64_t now = engine.frames_rendered();
        clock_watch->monotonic =
            clock_watch->monotonic && now >= clock_watch->last;
        clock_watch->last = now;
        return engine.is_running() && now >= frames;
      },
      within
  );
}

inline void StartClick(Engine* engine) {
  engine->metronome().SetTempo(kBpm);
  engine->metronome().StartAt(kStartFrame);
}

inline uint64_t Warm(Rig* rig, ClockWatch* clock_watch) {
  StartClick(&rig->engine);
  rig->engine.Start();
  kitbag_test::Check(
      WaitRendered(rig->engine, kWarmFrames, kRecoverWithin, clock_watch),
      "warm: the first stream renders before any fault"
  );
  return rig->engine.frames_rendered();
}

inline std::vector<int64_t> ReferenceClicks(size_t frames) {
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

inline std::vector<int64_t>
ClicksBefore(const std::vector<int64_t>& clicks, int64_t end) {
  std::vector<int64_t> kept;
  for (int64_t click : clicks) {
    if (click < end) kept.push_back(click);
  }
  return kept;
}

inline bool OnGrid(int64_t click, const std::vector<int64_t>& grid) {
  for (int64_t beat : grid) {
    if (std::llabs(click - beat) <= kClickTolerance) return true;
  }
  std::printf(
      "  click at %lld is off the grid\n",
      static_cast<long long>(click)
  );
  return false;
}

void TestStopWaitsForCallback();

inline std::unique_ptr<BeatGrid> MakeGrid(int salt) {
  auto grid = std::make_unique<BeatGrid>();
  for (int i = 0; i < kGridBeats; ++i) {
    grid->beat_times_sec.push_back(kGridBeatSec * i + kSaltSec * salt);
  }
  return grid;
}

}  // namespace recovery_test

#endif  // KITBAG_TOOLS_RT_DEVICE_RECOVERY_SUPPORT_H
