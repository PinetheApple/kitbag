#include "tone/tone_pad.h"

#include <cmath>

#include "tone/tone_math.h"
#include "tone/tone_tables.h"

namespace kitbag {

namespace {

constexpr double kDetuneCents = 7.0;
constexpr double kCentsPerOctave = 1200.0;
constexpr double kSideWeight = 0.5;
constexpr double kCutoffHz = 1500.0;
constexpr int32_t kSharp = 1;
constexpr int32_t kFlat = 2;
const double kSpread = std::exp2(kDetuneCents / kCentsPerOctave);

}  // namespace

void PadTone::Tune(double hz, double sample_rate) {
  increment_ = {
      hz / sample_rate,
      hz * kSpread / sample_rate,
      hz / kSpread / sample_rate
  };
  limit_ = tone::PartialsBelowNyquist(hz * kSpread, sample_rate, kPadPartials);
  Weigh(hz);
}

// Every partial of every copy sits at its own frequency, so their powers add:
// the scale sets the long-term RMS at full level to tone::kMatchedRms.
void PadTone::Weigh(double hz) {
  double power = 0.0;
  for (int32_t k = 0; k < limit_; ++k) {
    const double harmonic = k + 1.0;
    const double ratio = harmonic * hz / kCutoffHz;
    weights_[k] = 1.0 / (harmonic * (1.0 + ratio * ratio));
    side_weights_[k] = k == 0 ? 0.0 : weights_[k] * kSideWeight;
    power += (weights_[k] * weights_[k] +
              2.0 * side_weights_[k] * side_weights_[k]) /
             2.0;
  }
  const double scale = power > 0.0 ? tone::kMatchedRms / std::sqrt(power) : 0.0;
  for (int32_t k = 0; k < limit_; ++k) {
    weights_[k] *= scale;
    side_weights_[k] *= scale;
  }
}

double PadTone::Next() {
  const double sum =
      tone::HarmonicSum(phase_[0], weights_.data(), limit_) +
      tone::HarmonicSum(phase_[kSharp], side_weights_.data(), limit_) +
      tone::HarmonicSum(phase_[kFlat], side_weights_.data(), limit_);
  for (int32_t c = 0; c < kCopies; ++c) {
    tone::AdvancePhase(phase_[c], increment_[c]);
  }
  return sum;
}

}  // namespace kitbag
