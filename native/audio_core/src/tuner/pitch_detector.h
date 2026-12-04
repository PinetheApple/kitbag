#ifndef KITBAG_TUNER_PITCH_DETECTOR_H
#define KITBAG_TUNER_PITCH_DETECTOR_H

// One-frame pitch by the McLeod pitch method (McLeod & Wyvill, "A Smarter Way
// to Find Pitch", ICMC 2005), refined at a multiple of the period.
#include <vector>

namespace kitbag {

class PitchDetector {
 public:
  struct Estimate {
    double hz = 0.0;       // 0 when no period was found
    double clarity = 0.0;  // NSDF peak height, 1 for a perfectly periodic frame
  };

  // Allocates; call before Detect, off any realtime thread. frame_size must be
  // a power of two.
  void Init(int frame_size, double sample_rate);

  // How a pitch near or above max_hz is treated.
  enum class Edge {
    kLag,     // kept while its integer lag reaches ceil(rate / max_hz)
    kPeriod,  // kept while its refined period reaches rate / max_hz
    kFold,    // as kPeriod, else folded whole octaves down (spec §4.4)
  };

  // frame: frame_size samples, oldest first; lags past half the frame are
  // never searched. kLag may report above max_hz by under half a lag; every
  // edge may refine below min_hz, to a period about half a sample past it.
  Estimate Detect(const float* frame, double min_hz, double max_hz, Edge edge);

 private:
  void Autocorrelate(const float* frame);
  void Normalise(const float* frame, int max_lag);
  int PickPeak(int min_lag, int max_lag) const;
  bool IsOctaveFold(const float* frame, int above_lag, double period) const;
  Estimate Fold(
      const float* frame,
      int true_lag,
      double true_period,
      double min_period,
      int max_lag
  ) const;
  double RefinePeriod(const float* frame, int lag) const;
  double InterpolatedPeak(const float* frame, int lag) const;
  double ExactNsdf(const float* frame, int lag) const;

  std::vector<float> spectrum_;  // interleaved complex, 2 x frame_size points
  std::vector<double> nsdf_;
  int frame_size_ = 0;
  double sample_rate_ = 0.0;
};

}  // namespace kitbag

#endif  // KITBAG_TUNER_PITCH_DETECTOR_H
