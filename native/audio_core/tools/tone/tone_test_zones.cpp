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
constexpr double kTailSeconds = 0.1;
constexpr double kMaxDetectorCents = 0.2;
constexpr double kDetectorSeconds = 1.0;
constexpr int32_t kDetectorHarmonics = 12;
constexpr double kEnergyFloor = 1e-30;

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
double SeamSimilarity(const ZoneRender& looped, double hz) {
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

void Report(
    const char* format,
    const char* name,
    const Zone& zone,
    double value,
    double limit,
    bool ok
) {
  char message[200];
  std::snprintf(message, sizeof message, format, name, zone.root, limit, value);
  Check(ok, message);
}

void CheckZone(int32_t timbre, const char* name, const Zone& zone) {
  const double hz = ExpectedHz(kConcertA4Hz, zone.root, 1.0, 0.0);
  const double past_wrap =
      (zone.loop_end - zone.loop_start) / kRate + kTailSeconds;
  const ZoneRender looped = RenderZone(timbre, zone, past_wrap);
  if (looped.mono.size() < looped.wrap + looped.loop) {
    Check(false, "zone: the engine renders past the loop wrap");
    return;
  }
  const double cents = CentsBetween(
      MeanPeriodHz(looped.mono, looped.wrap, looped.wrap + looped.loop, hz),
      hz
  );
  Report(
      "zone: %s %d plays its loop within %.0f cents of its note (off %+.2f)",
      name,
      zone,
      cents,
      kMaxZoneCents,
      std::fabs(cents) <= kMaxZoneCents
  );
  const double similarity = SeamSimilarity(looped, hz);
  Report(
      "zone: %s %d loop seam keeps the waveform (min %.2f, similarity %.3f)",
      name,
      zone,
      similarity,
      kMinSeamSimilarity,
      similarity >= kMinSeamSimilarity
  );
}

std::vector<float> HarmonicTone(double hz) {
  std::vector<float> mono(Frames(kDetectorSeconds));
  for (size_t n = 0; n < mono.size(); ++n) {
    double sum = 0.0;
    for (int32_t k = 1; k <= kDetectorHarmonics; ++k) {
      sum += std::sin(kTau * k * hz * static_cast<double>(n) / kRate) / k;
    }
    mono[n] = static_cast<float>(sum / kDetectorHarmonics);
  }
  return mono;
}

void CheckDetector(int32_t midi, double cents) {
  const double hz = ExpectedHz(kConcertA4Hz, midi, 1.0, 0.0);
  const std::vector<float> tone =
      HarmonicTone(hz * std::exp2(cents / kCentsPerOctave));
  const double read = CentsBetween(MeanPeriodHz(tone, 0, tone.size(), hz), hz);
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "zone: the period detector reads a %+.1f cent tone at MIDI %d as %+.3f",
      cents,
      midi,
      read
  );
  Check(std::fabs(read - cents) <= kMaxDetectorCents, message);
}

}  // namespace

void RunZoneTests() {
  constexpr int32_t kLowA = 45;
  constexpr int32_t kHighC = 84;
  CheckDetector(kLowA, 5.0);
  CheckDetector(kHighC, -7.3);
  for (const Zone& zone : Zones(KB_TONE_TIMBRE_STRINGS)) {
    CheckZone(KB_TONE_TIMBRE_STRINGS, "Strings", zone);
  }
}

}  // namespace tone_test
