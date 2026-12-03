#ifndef KITBAG_TONE_TONE_PAD_H
#define KITBAG_TONE_TONE_PAD_H

#include <array>
#include <cstdint>

namespace kitbag {

double HarmonicSum(double phase, const double* weights, int32_t count);

// A lowpassed band-limited saw, with two detuned copies of its overtones. The
// fundamental has no detuned copy, so the pitch stays exact and never beats.
class PadTone {
 public:
  static constexpr int32_t kPartials = 16;

  void Tune(double hz, double sample_rate);
  double Next();

 private:
  static constexpr int32_t kCopies = 3;

  void Weigh(double hz);

  std::array<double, kPartials> weights_{};
  std::array<double, kPartials> side_weights_{};
  std::array<double, kCopies> phase_{};
  std::array<double, kCopies> increment_{};
  int32_t limit_ = 0;
};

}  // namespace kitbag

#endif  // KITBAG_TONE_TONE_PAD_H
