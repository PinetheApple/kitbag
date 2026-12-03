#ifndef KITBAG_TONE_TONE_MATH_H
#define KITBAG_TONE_TONE_MATH_H

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <numbers>

namespace kitbag::tone {

// Sums weights[k] * sin((k + 1) * theta) by the Chebyshev recurrence: one sine
// and one cosine per call, whatever the count.
inline double HarmonicSum(double phase, const double* weights, int32_t count) {
  if (count == 0) return 0.0;
  const double theta = 2.0 * std::numbers::pi * phase;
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

inline int32_t
PartialsBelowNyquist(double hz, double sample_rate, int32_t cap) {
  const double below = std::floor(sample_rate / 2.0 / hz);
  return static_cast<int32_t>(std::clamp(below, 0.0, static_cast<double>(cap)));
}

inline void AdvancePhase(double& phase, double increment) {
  phase += increment;
  if (phase >= 1.0) phase -= 1.0;
}

}  // namespace kitbag::tone

#endif  // KITBAG_TONE_TONE_MATH_H
