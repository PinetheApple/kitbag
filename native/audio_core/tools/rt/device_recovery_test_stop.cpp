#include <string>

#include "check.h"
#include "rt/device_recovery_support.h"

namespace recovery_test {

namespace {

using kitbag_test::Check;

void AwaitStreamExit(const FakeAudioServer& server) {
  WaitFor([&] { return !server.streaming(); }, kRecoverWithin);
}

void CheckStopWaitsForCallback(Rig* rig, const std::string& label) {
  const FakeAudioServer& server = rig->server;
  rig->server.set_slow_write(true);
  Check(
      WaitFor([&] { return server.blocked_in_write(); }, kRecoverWithin),
      (label + ": the stream blocks in a write").c_str()
  );
  rig->engine.Stop();
  Check(
      !server.streaming(),
      (label + ": Stop returns only once the stream's thread has left its loop")
          .c_str()
  );
  AwaitStreamExit(server);
  Check(
      server.reader_absent_pulls() == 0,
      (label + ": no callback ran after publishers were told none could")
          .c_str()
  );
}

void TestStopAfterSelfStop() {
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
      ) && rig.server.starts() == 2,
      "self-stop: the stream the backend stopped is restarted"
  );
  CheckStopWaitsForCallback(&rig, "self-stop");
}

void TestStopAfterRestartInPlace() {
  Rig rig(Threading::kAsync);
  ClockWatch watch;
  Warm(&rig, &watch);
  rig.engine.Stop();
  rig.engine.Start();
  const uint64_t frames = rig.engine.frames_rendered();
  Check(
      WaitRendered(
          rig.engine,
          frames + kFramesPerSecond,
          kRecoverWithin,
          &watch
      ) && rig.server.inits() == 1 &&
          rig.server.starts() == 2,
      "async: a stopped stream restarts in place"
  );
  CheckStopWaitsForCallback(&rig, "async");
}

}  // namespace

void TestStopWaitsForCallback() {
  TestStopAfterSelfStop();
  TestStopAfterRestartInPlace();
}

}  // namespace recovery_test
