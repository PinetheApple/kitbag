#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr double kMaxZoneCents = 2.0;
constexpr double kMinSeamSimilarity = 0.9;
constexpr double kSeamWindowSeconds = 0.01;
constexpr double kLagSlack = 0.25;
constexpr double kCentsPerOctave = 1200.0;
constexpr double kTailSeconds = 0.1;
constexpr int32_t kA4Midi = 69;
constexpr double kA4Hz = 440.0;
constexpr double kSemitones = 12.0;
constexpr double kEnergyFloor = 1e-30;

struct Looped {
  std::vector<float> mono;
  size_t wrap;
  size_t loop;
};

// A root note plays at 2^(-cents/1200) of the recording's speed, so its loop
// wraps land on frames the test can compute.
Looped Render(int32_t timbre, const Zone& zone) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return {};
  LoadInstrument(engine, timbre);
  kb_tone_set_timbre(engine, kDrone, timbre);
  kb_tone_set_note(engine, kDrone, zone.root);
  kb_tone_start(engine, kDrone);
  const double speed = std::exp2(-zone.cents / kCentsPerOctave);
  const auto wrap = static_cast<size_t>(std::ceil(zone.loop_end / speed));
  const auto loop =
      static_cast<size_t>((zone.loop_end - zone.loop_start) / speed);
  const double seconds =
      static_cast<double>(wrap + loop) / kRate + kTailSeconds;
  Looped out{RenderMono(engine, seconds), wrap, loop};
  kb_engine_destroy(engine);
  return out;
}

double Normalised(const float* a, const float* b, size_t n) {
  double ab = 0.0;
  double aa = 0.0;
  double bb = 0.0;
  for (size_t i = 0; i < n; ++i) {
    ab += double{a[i]} * b[i];
    aa += double{a[i]} * a[i];
    bb += double{b[i]} * b[i];
  }
  return ab / std::sqrt(aa * bb + kEnergyFloor);
}

// The audio just after the wrap is compared with the audio whole periods
// before it; a jump at the seam breaks that match where a continuous wave keeps it.
double SeamSimilarity(const Looped& looped, double hz) {
  const double period = kRate / hz;
  const size_t width = Frames(kSeamWindowSeconds);
  const double periods =
      std::ceil((static_cast<double>(width) + period * kLagSlack) / period);
  const auto lo = static_cast<size_t>(period * (periods - kLagSlack));
  const auto hi = static_cast<size_t>(period * (periods + kLagSlack)) + 1;
  const float* after = looped.mono.data() + looped.wrap;
  double best = -1.0;
  for (size_t lag = lo; lag <= hi; ++lag) {
    best = std::max(best, Normalised(after, after - lag, width));
  }
  return best;
}

void CheckZone(int32_t timbre, const char* name, const Zone& zone) {
  const double hz = kA4Hz * std::exp2((zone.root - kA4Midi) / kSemitones);
  const Looped looped = Render(timbre, zone);
  const double measured =
      MeanPeriodHz(looped.mono, looped.wrap, looped.wrap + looped.loop, hz);
  const double cents = CentsBetween(measured, hz);
  char message[200];
  std::snprintf(
      message,
      sizeof message,
      "zone: %s %d plays its loop within %.0f cents of its note (off %+.2f)",
      name,
      zone.root,
      kMaxZoneCents,
      cents
  );
  Check(std::fabs(cents) <= kMaxZoneCents, message);
  const double similarity = SeamSimilarity(looped, hz);
  std::snprintf(
      message,
      sizeof message,
      "zone: %s %d loop seam keeps the waveform (similarity %.3f, min %.2f)",
      name,
      zone.root,
      similarity,
      kMinSeamSimilarity
  );
  Check(similarity >= kMinSeamSimilarity, message);
}

}  // namespace

void RunZoneTests() {
  for (const Zone& zone : Zones(KB_TONE_TIMBRE_STRINGS)) {
    CheckZone(KB_TONE_TIMBRE_STRINGS, "Strings", zone);
  }
}

}  // namespace tone_test
