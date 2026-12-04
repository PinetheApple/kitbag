#include <algorithm>
#include <cmath>
#include <limits>
#include <vector>

#include "tone_test_support.h"

// Mirrors scripts/instrument_samples/pitch.py, which sets the corrections this checks.
namespace tone_test {

namespace {

constexpr double kWindowSeconds = 0.1;
constexpr double kHopSeconds = 0.05;
constexpr double kBaselineSeconds = 0.025;
constexpr double kSearchCents = 100.0;
constexpr double kRefineShare = 0.125;
constexpr long kMinRefineSpan = 2;
constexpr double kNoLag = std::numeric_limits<double>::quiet_NaN();

double Difference(const float* x, size_t width, long lag) {
  double sum = 0.0;
  for (size_t n = 0; n < width; ++n) {
    const double step = double{x[n]} - double{x[n + lag]};
    sum += step * step;
  }
  return sum;
}

double LagAtMinimum(const float* x, size_t width, long lo, long hi) {
  std::vector<double> d;
  for (long lag = lo; lag <= hi; ++lag) d.push_back(Difference(x, width, lag));
  const auto low = std::min_element(d.begin(), d.end());
  const auto i = static_cast<size_t>(low - d.begin());
  if (i == 0 || i + 1 == d.size()) return kNoLag;
  const double curve = d[i - 1] - 2.0 * d[i] + d[i + 1];
  const double shift = curve > 0.0 ? 0.5 * (d[i - 1] - d[i + 1]) / curve : 0.0;
  return static_cast<double>(lo) + static_cast<double>(i) + shift;
}

// The lag spans several periods so the parabola's error is divided by them.
double WindowHz(const float* x, size_t width, double hz) {
  const double period = kRate / hz;
  const double spread = std::exp2(kSearchCents / kCentsPerOctave);
  const double one = LagAtMinimum(
      x,
      width,
      static_cast<long>(std::floor(period / spread)) - 1,
      static_cast<long>(std::ceil(period * spread)) + 1
  );
  const long periods = std::max(1L, std::lround(kBaselineSeconds * hz));
  if (periods == 1 || !std::isfinite(one)) return kRate / one;
  const long guess = std::lround(one * static_cast<double>(periods));
  const long span = std::max(kMinRefineSpan, std::lround(one * kRefineShare));
  const double many = LagAtMinimum(x, width, guess - span, guess + span);
  return static_cast<double>(periods) * kRate / many;
}

}  // namespace

double MeanPeriodHz(
    const std::vector<float>& mono,
    size_t from,
    size_t to,
    double expected_hz
) {
  const size_t width = Frames(kWindowSeconds);
  const double reach = std::lround(kBaselineSeconds * expected_hz) + 2.0;
  const auto needed = width + static_cast<size_t>(reach * kRate / expected_hz);
  double sum = 0.0;
  size_t count = 0;
  for (size_t s = from; s + needed <= std::min(to, mono.size());
       s += Frames(kHopSeconds)) {
    const double hz = WindowHz(mono.data() + s, width, expected_hz);
    if (!std::isfinite(hz)) continue;
    sum += hz;
    ++count;
  }
  return count == 0 ? 0.0 : sum / static_cast<double>(count);
}

}  // namespace tone_test
