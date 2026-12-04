#ifndef KITBAG_TONE_TONE_CROSSFADE_H
#define KITBAG_TONE_TONE_CROSSFADE_H

#include <algorithm>
#include <array>
#include <cstddef>

namespace kitbag::tone {

template <size_t Size>
struct Crossfade {
  std::array<double, Size> from{};
  std::array<double, Size> to{};
  std::array<double, Size> now{};
  double progress = 1.0;

  void Retarget(const std::array<double, Size>& target) {
    from = now;
    to = target;
    progress = 0.0;
  }

  void Step(double step) {
    if (progress >= 1.0) return;
    progress = std::min(1.0, progress + step);
    for (size_t i = 0; i < Size; ++i) {
      now[i] = from[i] + (to[i] - from[i]) * progress;
    }
  }

  void Finish() {
    now = to;
    progress = 1.0;
  }
};

}  // namespace kitbag::tone

#endif  // KITBAG_TONE_TONE_CROSSFADE_H
