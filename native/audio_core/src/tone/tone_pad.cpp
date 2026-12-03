#include "tone/tone_pad.h"

#include <algorithm>
#include <cmath>
#include <numbers>

namespace kitbag {

namespace {

constexpr double kTau = 2.0 * std::numbers::pi;
constexpr double kDetuneCents = 7.0;
constexpr double kCentsPerOctave = 1200.0;
constexpr double kSideWeight = 0.5;
constexpr double kCutoffHz = 1500.0;
constexpr double kMatchedGain = 0.46;
constexpr int32_t kSharp = 1;
constexpr int32_t kFlat = 2;

}  // namespace

double HarmonicSum(double phase, const double* weights, int32_t count) {
  if (count == 0) return 0.0;
  const double theta = kTau * phase;
  const double sine = std::sin(theta);
  const double twice_cos = 2.0 * std::cos(theta);
  double previous = 0.0;
  double current = sine;
  double sum = weights[0] * sine;
  for (int32_t k = 1; k < count; ++k) {
    const double next = twice_cos * current - previous;
    previous = current;
    current = next;
    sum += weights[k] * current;
  }
  return sum;
}

void PadTone::Tune(double hz, double sample_rate) {
  const double spread = std::exp2(kDetuneCents / kCentsPerOctave);
  increment_ = {
      hz / sample_rate,
      hz * spread / sample_rate,
      hz / spread / sample_rate
  };
  const double below_nyquist = std::floor(sample_rate / 2.0 / (hz * spread));
  limit_ = static_cast<int32_t>(
      std::clamp(below_nyquist, 0.0, static_cast<double>(kPartials))
  );
  Weigh(hz);
}

// Weights sum to one across all three copies, so the pad never peaks above
// its gain.
void PadTone::Weigh(double hz) {
  double total = 0.0;
  for (int32_t k = 0; k < limit_; ++k) {
    const double harmonic = k + 1.0;
    const double ratio = harmonic * hz / kCutoffHz;
    weights_[k] = 1.0 / (harmonic * (1.0 + ratio * ratio));
    total += weights_[k] * (k == 0 ? 1.0 : 1.0 + 2.0 * kSideWeight);
  }
  for (int32_t k = 0; k < limit_; ++k) {
    weights_[k] *= kMatchedGain / total;
    side_weights_[k] = k == 0 ? 0.0 : weights_[k] * kSideWeight;
  }
}

double PadTone::Next() {
  const double sum = HarmonicSum(phase_[0], weights_.data(), limit_) +
                     HarmonicSum(phase_[kSharp], side_weights_.data(), limit_) +
                     HarmonicSum(phase_[kFlat], side_weights_.data(), limit_);
  for (int32_t c = 0; c < kCopies; ++c) {
    phase_[c] += increment_[c];
    if (phase_[c] >= 1.0) phase_[c] -= 1.0;
  }
  return sum;
}

}  // namespace kitbag
