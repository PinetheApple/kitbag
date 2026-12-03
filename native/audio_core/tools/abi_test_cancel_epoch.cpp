#include <cstdint>

#include "abi_test_metronome.h"
#include "check.h"
#include "rt/cancel_epoch.h"

namespace abi_test {
namespace {

using kitbag::Admission;
using kitbag::CancelEpoch;
using kitbag::Halt;
using kitbag_test::Check;

struct HaltLog {
  int calls = 0;
  Halt kind = Halt::kStop;
  bool before_command = false;
  bool command_ran = false;
};

Halt Other(Halt halt) {
  return halt == Halt::kStop ? Halt::kPause : Halt::kStop;
}

uint32_t DropHaltAfterStart(CancelEpoch* stops, Halt halt) {
  stops->Acknowledge(stops->epoch());
  return stops->Cancel(halt);
}

struct DroppedHaltLabels {
  const char* admission;
  const char* halts_first;
  const char* take_stop;
};

void ExpectDroppedHaltRunsFirst(Halt halt, const DroppedHaltLabels& labels) {
  CancelEpoch admitted;
  const uint32_t admitted_stamp = DropHaltAfterStart(&admitted, halt);
  Check(
      admitted.Admit(admitted_stamp) == Admission::kAdmittedAfterStop,
      labels.admission
  );
  CancelEpoch stops;
  const uint32_t stamp = DropHaltAfterStart(&stops, halt);
  HaltLog log{.kind = Other(halt)};
  const auto on_halt = [&log](Halt kind) {
    ++log.calls;
    log.kind = kind;
    log.before_command = !log.command_ran;
  };
  log.command_ran = stops.AdmitAfterHalt(stamp, on_halt);
  Check(
      log.command_ran && log.calls == 1 && log.kind == halt &&
          log.before_command,
      labels.halts_first
  );
  stops.TakeStop(on_halt);
  Check(log.calls == 1, labels.take_stop);
}

void ExpectNoHaltWithoutStop() {
  CancelEpoch stops;
  const uint32_t stamp = stops.epoch();
  stops.Acknowledge(stamp);
  int calls = 0;
  const auto on_halt = [&calls](Halt) { ++calls; };
  const bool ran = stops.AdmitAfterHalt(stamp, on_halt);
  stops.TakeStop(on_halt);
  CancelEpoch plain;
  plain.Acknowledge(plain.epoch());
  Check(
      ran && calls == 0 && plain.Admit(plain.epoch()) == Admission::kAdmitted,
      "cancel epoch: a start with no stop before it is kAdmitted, no halt"
  );
}

void ExpectStaleStampRejected() {
  CancelEpoch stops;
  const uint32_t stale = stops.epoch();
  stops.Acknowledge(stale);
  stops.Cancel(Halt::kStop);
  Check(
      stops.Admit(stale) == Admission::kRejected,
      "cancel epoch: a start stamped before a stop is kRejected"
  );
}

}  // namespace

void RunCancelEpochTests() {
  ExpectDroppedHaltRunsFirst(
      Halt::kStop,
      {"cancel epoch: a start after a dropped stop is kAdmittedAfterStop",
       "cancel epoch: a dropped stop halts once, as a stop, before the start",
       "cancel epoch: TakeStop after that start halts nothing"}
  );
  ExpectDroppedHaltRunsFirst(
      Halt::kPause,
      {"cancel epoch: a start after a dropped pause is kAdmittedAfterStop",
       "cancel epoch: a dropped pause halts once, as a pause, before the start",
       "cancel epoch: TakeStop after a start past a pause halts nothing"}
  );
  ExpectNoHaltWithoutStop();
  ExpectStaleStampRejected();
}

}  // namespace abi_test
