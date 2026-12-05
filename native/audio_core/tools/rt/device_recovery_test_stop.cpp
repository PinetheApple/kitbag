#include "check.h"
#include "rt/device_recovery_support.h"

namespace recovery_test {

namespace {

constexpr Ms kWithin{2000};
constexpr uint64_t kWarmFrames = kFramesPerSecond / 2;

void WarmThenSelfStop(Rig* rig, ClockWatch* watch) {
  rig->engine.Start();
  WaitRendered(rig->engine, kWarmFrames, kWithin, watch);
  const uint64_t frames = rig->engine.frames_rendered();
  rig->server.DropStream();
  kitbag_test::Check(
      WaitRendered(rig->engine, frames + kFramesPerSecond, kWithin, watch) &&
          rig->server.starts() == 2,
      "self-stop: the stream the backend stopped is restarted"
  );
}

}  // namespace

// The self-stop leaves miniaudio's stop event signalled, which a later stop
// consumes instead of waiting for the stream's thread.
void TestStopAfterSelfStop() {
  using kitbag_test::Check;
  Rig rig;
  ClockWatch watch;
  WarmThenSelfStop(&rig, &watch);
  const FakeAudioServer& server = rig.server;
  rig.server.set_slow_write(true);
  Check(
      WaitFor([&] { return server.blocked_in_write(); }, kWithin),
      "self-stop: the restarted stream blocks in a write"
  );
  rig.engine.Stop();
  Check(
      !server.streaming(),
      "self-stop: Stop returns only once the stream's thread has left its loop"
  );
  WaitFor([&] { return !server.streaming(); }, kWithin);
  Check(
      server.reader_absent_pulls() == 0,
      "self-stop: no callback ran after publishers were told none could"
  );
}

}  // namespace recovery_test
