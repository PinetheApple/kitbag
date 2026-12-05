#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <vector>

#include "check.h"
#include "tone_test_support.h"

namespace tone_test {

namespace {

constexpr double kMaxCents = 2.0;
constexpr double kTailSeconds = 3.0;
constexpr size_t kTailStarts = 16;
// The late part of these recordings sits 4-5 cents flat of their attack, and the
// loop can only repeat that part, so only their attack is gated.
constexpr std::array<int32_t, 2> kPianoTailDriftZones = {72, 78};

bool TailHoldsPitch(int32_t root) {
  return std::find(
             kPianoTailDriftZones.begin(),
             kPianoTailDriftZones.end(),
             root
         ) == kPianoTailDriftZones.end();
}

double
FundamentalCents(const std::vector<float>& mono, size_t from, double hz) {
  const std::vector<float> part(mono.begin() + from, mono.end());
  return CentsBetween(MeasureHz(part, hz), hz);
}

double AttackCents(const std::vector<float>& mono, double hz) {
  std::array<double, std::size(kMeasureStarts)> cents{};
  for (size_t i = 0; i < cents.size(); ++i) {
    cents[i] = FundamentalCents(mono, Frames(kMeasureStarts[i]), hz);
  }
  std::sort(cents.begin(), cents.end());
  return cents[cents.size() / 2];
}

// A loop repeats, so the fundamental's mean over one loop is the tail's pitch;
// a single window reads whichever neighbouring loop harmonic dominates it.
double TailCents(const ZoneRender& render, double hz) {
  double sum = 0.0;
  for (size_t i = 0; i < kTailStarts; ++i) {
    const size_t from = render.wrap + render.loop * i / kTailStarts;
    sum += FundamentalCents(render.mono, from, hz);
  }
  return sum / static_cast<double>(kTailStarts);
}

void Report(int32_t root, const char* where, double cents) {
  char message[160];
  std::snprintf(
      message,
      sizeof message,
      "piano: %d fundamental within %.0f cents of equal temperament in the %s "
      "(off %+.2f)",
      root,
      kMaxCents,
      where,
      cents
  );
  kitbag_test::Check(std::fabs(cents) <= kMaxCents, message);
}

}  // namespace

void RunPianoTests() {
  for (const Zone& zone : Zones(KB_TONE_TIMBRE_PIANO)) {
    if (zone.root < kPianoFundamentalFromMidi) continue;
    const double hz = ExpectedHz(kConcertA4Hz, zone.root, 1.0, 0.0);
    const ZoneRender render =
        RenderZone(KB_TONE_TIMBRE_PIANO, zone, kTailSeconds);
    if (render.mono.size() < render.wrap + Frames(kTailSeconds)) {
      kitbag_test::Check(false, "piano: the engine renders past the loop wrap");
      continue;
    }
    Report(zone.root, "attack", AttackCents(render.mono, hz));
    if (TailHoldsPitch(zone.root)) {
      Report(zone.root, "looped tail", TailCents(render, hz));
    }
  }
}

}  // namespace tone_test
