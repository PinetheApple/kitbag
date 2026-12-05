#include <algorithm>
#include <array>
#include <cmath>
#include <complex>
#include <cstdio>
#include <iterator>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

constexpr double kWindowSeconds = 1.0;
constexpr double kScanWindowSeconds = 0.25;
constexpr double kHopSeconds = 0.5;
constexpr double kScanCents = 60.0;
constexpr int kScanSteps = 30;
constexpr double kMaxPitchCents = 0.1;

double g_worst_cents = 0.0;

std::vector<double> Hann(double seconds) {
  std::vector<double> w(Frames(seconds));
  for (size_t n = 0; n < w.size(); ++n) {
    w[n] = 0.5 - 0.5 * std::cos(kTau * n / (w.size() - 1));
  }
  return w;
}

const std::vector<double>& HannWindow() {
  static const std::vector<double> kWindow = Hann(kWindowSeconds);
  return kWindow;
}

const std::vector<double>& ScanWindow() {
  static const std::vector<double> kWindow = Hann(kScanWindowSeconds);
  return kWindow;
}

std::complex<double>
Dtft(const float* x, double hz, const std::vector<double>& window) {
  const std::complex<double> rotation = std::polar(1.0, -kTau * hz / kRate);
  std::complex<double> oscillator = 1.0;
  std::complex<double> sum = 0.0;
  for (size_t n = 0; n < window.size(); ++n) {
    sum += window[n] * static_cast<double>(x[n]) * oscillator;
    oscillator *= rotation;
  }
  return sum;
}

double PeakNear(const float* x, double expected_hz) {
  double best_hz = expected_hz;
  double best = -1.0;
  for (int step = -kScanSteps; step <= kScanSteps; ++step) {
    const double cents = kScanCents * step / kScanSteps;
    const double hz = expected_hz * std::exp2(cents / kCentsPerOctave);
    const double magnitude = std::abs(Dtft(x, hz, ScanWindow()));
    if (magnitude > best) {
      best = magnitude;
      best_hz = hz;
    }
  }
  return best_hz;
}

}  // namespace

size_t Frames(double seconds) {
  return static_cast<size_t>(std::lround(seconds * kRate));
}

kb_engine* NewEngine() {
  kb_engine* engine = nullptr;
  if (kb_engine_create(&engine) != KB_OK) return nullptr;
  kb_engine_reserve_render_frames(engine, kBlockFrames);
  return engine;
}

std::vector<float> RenderMono(kb_engine* engine, double seconds) {
  const size_t frames = Frames(seconds);
  std::vector<float> mono(frames);
  std::vector<float> block(static_cast<size_t>(kBlockFrames) * 2);
  for (size_t done = 0; done < frames; done += kBlockFrames) {
    kb_engine_render(engine, block.data(), kBlockFrames);
    const size_t take = std::min<size_t>(kBlockFrames, frames - done);
    for (size_t i = 0; i < take; ++i) mono[done + i] = block[i * 2];
  }
  return mono;
}

double ExpectedHz(double a4_hz, int32_t midi, double ratio, double cents) {
  return a4_hz * std::exp2((midi - 69) / 12.0 + cents / kCentsPerOctave) *
         ratio;
}

double CentsBetween(double hz, double reference_hz) {
  return kCentsPerOctave * std::log2(hz / reference_hz);
}

double MeasureHz(const std::vector<float>& mono, double expected_hz) {
  const size_t hop = Frames(kHopSeconds);
  if (mono.size() < HannWindow().size() + hop) return 0.0;
  const double coarse_hz = PeakNear(mono.data(), expected_hz);
  const std::vector<double>& window = HannWindow();
  const std::complex<double> first = Dtft(mono.data(), coarse_hz, window);
  const std::complex<double> second =
      Dtft(mono.data() + hop, coarse_hz, window);
  const double turned = std::arg(second * std::conj(first));
  const double predicted = kTau * coarse_hz * static_cast<double>(hop) / kRate;
  const double slip = std::remainder(turned - predicted, kTau);
  return coarse_hz + slip * kRate / (kTau * static_cast<double>(hop));
}

// Recordings drift by a few cents within a note, so the pitch is the median
// over the starts the asset pipeline calibrated with.
double MedianOverStarts(
    const std::vector<float>& mono,
    const std::function<double(const std::vector<float>&)>& measure
) {
  std::array<double, std::size(kMeasureStarts)> values{};
  for (size_t i = 0; i < values.size(); ++i) {
    values[i] = measure(
        std::vector<float>(mono.begin() + Frames(kMeasureStarts[i]), mono.end())
    );
  }
  std::sort(values.begin(), values.end());
  return values[values.size() / 2];
}

void CheckPitch(
    const std::vector<float>& mono,
    double want_hz,
    const char* what
) {
  const double cents = CentsBetween(MeasureHz(mono, want_hz), want_hz);
  const double error = std::isfinite(cents) ? std::fabs(cents) : 1e9;
  g_worst_cents = std::max(g_worst_cents, error);
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "pitch: %s within 0.1 cent of %.4f Hz (off %+.4f cents)",
      what,
      want_hz,
      cents
  );
  kitbag_test::Check(error <= kMaxPitchCents, message);
}

Steady SteadyState(kb_engine* engine) {
  RenderMono(engine, kSteadySeconds);
  const std::vector<float> steady = RenderMono(engine, kSteadySeconds);
  return {MaxStep(steady, 0, steady.size()), steady.back()};
}

double SteadyStep(kb_engine* engine) {
  return SteadyState(engine).step;
}

// A change lands on a block's first sample, so the step into it is measured
// from the last sample rendered before it.
std::vector<float> After(const Steady& before, kb_engine* engine) {
  std::vector<float> mono = RenderMono(engine, kChangeSeconds);
  mono.insert(mono.begin(), before.last);
  return mono;
}

void CheckStep(double step, double bound, const char* what) {
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "click: %s steps at most %.4f (largest %.4f)",
      what,
      bound,
      step
  );
  kitbag_test::Check(step <= bound, message);
}

double MagnitudeAt(
    const std::vector<float>& mono,
    size_t from,
    double seconds,
    double hz
) {
  const std::vector<double> window = Hann(seconds);
  if (from + window.size() > mono.size()) return 0.0;
  return std::abs(Dtft(mono.data() + from, hz, window));
}

double CycleHzAt(const std::vector<float>& mono, size_t from) {
  size_t found = 0;
  double crossings[2] = {0.0, 0.0};
  for (size_t i = std::max<size_t>(from, 1); i < mono.size() && found < 2;
       ++i) {
    if (mono[i - 1] < 0.0F && mono[i] >= 0.0F) {
      const double fraction = mono[i - 1] / (mono[i - 1] - mono[i]);
      crossings[found++] = static_cast<double>(i - 1) + fraction;
    }
  }
  return found < 2 ? 0.0 : kRate / (crossings[1] - crossings[0]);
}

double WorstPitchCents() {
  return g_worst_cents;
}

double MaxStep(const std::vector<float>& mono, size_t from, size_t to) {
  double step = 0.0;
  for (size_t i = std::max<size_t>(from, 1); i < std::min(to, mono.size());
       ++i) {
    step = std::max(step, std::fabs(double{mono[i]} - double{mono[i - 1]}));
  }
  return step;
}

double Peak(const std::vector<float>& mono, size_t from, size_t to) {
  double peak = 0.0;
  for (size_t i = from; i < std::min(to, mono.size()); ++i) {
    peak = std::max(peak, std::fabs(double{mono[i]}));
  }
  return peak;
}

}  // namespace tone_test
