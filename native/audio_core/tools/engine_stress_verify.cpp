#include "kitbag_api.h"

#include <cstdio>
#include <memory>

#include "abi_test_engine_hold.h"
#include "check.h"
#include "engine.h"
#include "miniaudio.h"

namespace {

using kitbag_test::Check;
using kitbag_test::g_checks;
using kitbag_test::g_failures;

constexpr int kExpectedChecks = 6;
constexpr int kExitFailed = 1;

// Thousands of stream opens exhaust a desktop audio server's descriptors when
// runs overlap, so the stress drives miniaudio's null backend instead.
void RunOnNullBackend(ma_context* context) {
  auto engine = std::make_unique<kitbag::Engine>();
  const bool opened = engine->Init(context);
  Check(opened, "stress: an engine opens on the null backend");
  if (opened) {
    abi_test::RunEngineLifecycleStress(
        reinterpret_cast<kb_engine*>(engine.get())
    );
  }
}

int Report() {
  if (g_checks != kExpectedChecks) {
    std::fprintf(
        stderr,
        "engine_stress_verify: ran %d checks, expected %d\n",
        g_checks,
        kExpectedChecks
    );
    return kExitFailed;
  }
  if (g_failures > 0) {
    std::fprintf(stderr, "engine_stress_verify: %d failed\n", g_failures);
    return kExitFailed;
  }
  std::printf("engine_stress_verify: all checks passed\n");
  return 0;
}

}  // namespace

int main() {
  ma_context context{};
  const ma_backend backends[] = {ma_backend_null};
  if (ma_context_init(backends, 1, nullptr, &context) != MA_SUCCESS) {
    std::fprintf(stderr, "engine_stress_verify: no null backend\n");
    return kExitFailed;
  }
  RunOnNullBackend(&context);
  ma_context_uninit(&context);
  return Report();
}
