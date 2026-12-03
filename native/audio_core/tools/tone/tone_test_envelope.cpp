#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <iterator>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

using kitbag_test::Check;

constexpr int32_t kA5 = 81;
constexpr double kHoldSeconds = 1.5;
constexpr double kRenderSeconds = 2.5;
constexpr double kWindowSeconds = 0.00125;
constexpr double kHopSeconds = 0.00025;
constexpr double kNone = 0.0;
constexpr size_t kWholeCycles = 600;
constexpr double kTau = 6.283185307179586;
constexpr double kShortAttack = 0.01;
constexpr double kHalfWindow = 0.00625;

struct Shape {
  int32_t timbre;
  const char* name;
  double rise_low;
  double rise_high;
  double tau_low;
  double tau_high;
  double sustain;
  double release;
};

const Shape kShapes[] = {
    {KB_TONE_TIMBRE_PIANO, "Piano", 0.0008, 0.0026, kNone, kNone, 1.0, 0.3},
    {KB_TONE_TIMBRE_PAD, "Pad", 0.34, 0.46, kNone, kNone, 1.0, 0.8},
    {KB_TONE_TIMBRE_GUITAR, "Guitar", 0.0008, 0.0026, kNone, kNone, 1.0, 0.25},
    {KB_TONE_TIMBRE_STRINGS, "Strings", 0.034, 0.046, 0.3, 0.5, 0.9, 0.35},
};

void Report(bool ok, const char* format, const char* name, double value) {
  char message[160];
  std::snprintf(message, sizeof message, format, name, value);
  Check(ok, message);
}

struct Envelope {
  std::vector<double> level;
  double At(double seconds) const {
    const auto i = static_cast<size_t>(std::lround(seconds / kHopSeconds));
    return level[std::min(i, level.size() - 1)];
  }
};

double Fundamental(const std::vector<float>& mono, size_t center) {
  constexpr double kA5Hz = 880.0;
  const size_t half = kWholeCycles / 2;
  const double step = -kTau * kA5Hz / kRate;
  double re = 0.0;
  double im = 0.0;
  for (size_t n = 0; n < kWholeCycles; ++n) {
    const size_t i = center + n;
    if (i < half || i - half >= mono.size()) continue;
    re += mono[i - half] * std::cos(step * static_cast<double>(n));
    im += mono[i - half] * std::sin(step * static_cast<double>(n));
  }
  return std::hypot(re, im);
}

// The fundamental over whole cycles, centred on each hop: overtones, and the
// pad's detuned copies of them, do not leak in.
Envelope Smooth(const std::vector<float>& mono) {
  Envelope envelope;
  const size_t hop = Frames(kHopSeconds);
  for (size_t center = 0; center < mono.size(); center += hop) {
    envelope.level.push_back(Fundamental(mono, center));
  }
  const double top =
      *std::max_element(envelope.level.begin(), envelope.level.end());
  for (double& level : envelope.level) level /= top;
  return envelope;
}

Envelope Trace(const std::vector<float>& mono) {
  Envelope envelope;
  const size_t window = Frames(kWindowSeconds);
  const size_t hop = Frames(kHopSeconds);
  for (size_t from = 0; from + window <= mono.size(); from += hop) {
    envelope.level.push_back(Peak(mono, from, from + window));
  }
  const double top =
      *std::max_element(envelope.level.begin(), envelope.level.end());
  for (double& level : envelope.level) level /= top;
  return envelope;
}

std::vector<float> PlayNote(int32_t timbre, int32_t midi) {
  kb_engine* engine = NewEngine();
  if (engine == nullptr) return {};
  kb_tone_set_timbre(engine, kNote, timbre);
  kb_tone_set_note(engine, kNote, midi);
  kb_tone_play(engine, kNote, kHoldSeconds * 1000.0);
  std::vector<float> mono = RenderMono(engine, kRenderSeconds);
  mono.push_back(static_cast<float>(kb_tone_is_sounding(engine, kNote)));
  kb_engine_destroy(engine);
  return mono;
}

double FirstReach(const Envelope& envelope, double fraction) {
  for (size_t i = 0; i < envelope.level.size(); ++i) {
    if (envelope.level[i] >= fraction) {
      return static_cast<double>(i) * kHopSeconds;
    }
  }
  return 1e9;
}

void CheckAttack(const Shape& shape, const Envelope& envelope) {
  const double rise = FirstReach(envelope, 0.9) - FirstReach(envelope, 0.1);
  Report(
      rise >= shape.rise_low && rise <= shape.rise_high,
      "envelope: %s rises 10-90%% in range (%.4f s)",
      shape.name,
      rise
  );
}

void CheckMonotone(const Shape& shape, const Envelope& envelope) {
  constexpr double kJitter = 0.005;
  const auto top = static_cast<size_t>(
      std::max_element(envelope.level.begin(), envelope.level.end()) -
      envelope.level.begin()
  );
  const auto end = static_cast<size_t>(kHoldSeconds / kHopSeconds);
  double worst_rise = 0.0;
  for (size_t i = top + 1; i < end; ++i) {
    worst_rise =
        std::max(worst_rise, envelope.level[i] - envelope.level[i - 1]);
  }
  Report(
      worst_rise <= kJitter,
      "envelope: %s decays monotonically after its attack (worst rise %.4f)",
      shape.name,
      worst_rise
  );
}

void CheckDecay(const Shape& shape, const Envelope& envelope) {
  constexpr double kEarly = 0.15;
  constexpr double kLate = 0.5;
  CheckMonotone(shape, envelope);
  const double tau =
      (kLate - kEarly) / std::log(
                             (envelope.At(kEarly) - shape.sustain) /
                             (envelope.At(kLate) - shape.sustain)
                         );
  Report(
      tau >= shape.tau_low && tau <= shape.tau_high,
      "envelope: %s decay time constant in range (%.3f s)",
      shape.name,
      tau
  );
}

void CheckSustain(const Shape& shape, const Envelope& envelope) {
  constexpr double kFrom = 1.0;
  constexpr double kTo = 1.4;
  constexpr double kLevelSlack = 0.02;
  constexpr double kSpreadSlack = 0.01;
  double low = 1e9;
  double high = 0.0;
  const auto from = static_cast<size_t>(kFrom / kHopSeconds);
  const auto to = static_cast<size_t>(kTo / kHopSeconds);
  for (size_t i = from; i < to; ++i) {
    low = std::min(low, envelope.level[i]);
    high = std::max(high, envelope.level[i]);
  }
  Report(
      std::fabs((low + high) / 2.0 - shape.sustain) <= kLevelSlack,
      "envelope: %s sustains at its level (%.3f)",
      shape.name,
      (low + high) / 2.0
  );
  Report(
      high - low <= kSpreadSlack,
      "envelope: %s sustain is steady (spread %.4f)",
      shape.name,
      high - low
  );
}

void CheckRelease(const Shape& shape, const std::vector<float>& mono) {
  constexpr double kSettle = 0.02;
  const Envelope envelope = Smooth(mono);
  const double held = envelope.At(kHoldSeconds - kHalfWindow);
  const double half = kHoldSeconds + held * shape.release / 2.0;
  const double ratio = envelope.At(half) / held;
  Report(
      ratio >= 0.35 && ratio <= 0.65,
      "envelope: %s releases linearly (%.3f left halfway)",
      shape.name,
      ratio
  );
  const size_t silent = Frames(kHoldSeconds + held * shape.release + kSettle);
  const bool idle = mono.back() == 0.0F;
  Report(
      idle && Peak(mono, silent, mono.size() - 1) == 0.0,
      "envelope: %s release reaches silence (idle %.0f)",
      shape.name,
      idle ? 1.0 : 0.0
  );
}

void TestShapes() {
  for (const Shape& shape : kShapes) {
    const std::vector<float> mono = PlayNote(shape.timbre, kA5);
    if (mono.empty()) return;
    CheckAttack(
        shape,
        shape.rise_high < kShortAttack ? Trace(mono) : Smooth(mono)
    );
    if (shape.tau_high > 0.0) CheckDecay(shape, Smooth(mono));
    CheckSustain(shape, Smooth(mono));
    CheckRelease(shape, mono);
  }
}

}  // namespace

void RunEnvelopeShapeTests() {
  TestShapes();
}

}  // namespace tone_test
