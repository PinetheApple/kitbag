#ifndef KITBAG_TONE_TONE_TABLES_H
#define KITBAG_TONE_TONE_TABLES_H

#include <array>
#include <cstdint>

#include "kitbag_tone_api.h"

namespace kitbag::tone {

constexpr int32_t kIntervals = KB_TONE_INTERVALS;
constexpr int32_t kVoicings = KB_TONE_VOICINGS;
constexpr int32_t kTimbres = KB_TONE_TIMBRES;
constexpr int32_t kMaxChordTones = 3;
constexpr int32_t kPartials = 8;

constexpr std::array<int32_t, kIntervals> kIntervalNumerators =
    KB_TONE_INTERVAL_NUMERATORS;
constexpr std::array<int32_t, kIntervals> kIntervalDenominators =
    KB_TONE_INTERVAL_DENOMINATORS;

constexpr double IntervalRatio(int32_t interval) {
  return static_cast<double>(kIntervalNumerators[interval]) /
         kIntervalDenominators[interval];
}

constexpr int32_t kUnison = 0;
constexpr int32_t kMinorThird = 3;
constexpr int32_t kMajorThird = 4;
constexpr int32_t kTritone = 6;
constexpr int32_t kFifth = 7;

struct Voicing {
  int32_t tones;
  std::array<int32_t, kMaxChordTones> intervals;
};

constexpr std::array<Voicing, kVoicings> MakeVoicings() {
  std::array<Voicing, kVoicings> voicings{};
  voicings[KB_TONE_VOICING_ROOT] = {1, {kUnison, kUnison, kUnison}};
  voicings[KB_TONE_VOICING_ROOT_FIFTH] = {2, {kUnison, kFifth, kUnison}};
  voicings[KB_TONE_VOICING_MAJOR] = {3, {kUnison, kMajorThird, kFifth}};
  voicings[KB_TONE_VOICING_MINOR] = {3, {kUnison, kMinorThird, kFifth}};
  voicings[KB_TONE_VOICING_DIMINISHED] = {3, {kUnison, kMinorThird, kTritone}};
  return voicings;
}

constexpr std::array<Voicing, kVoicings> kVoicingTable = MakeVoicings();

using Partials = std::array<double, kPartials>;

constexpr Partials Normalised(Partials weights) {
  double sum = 0.0;
  for (const double weight : weights) sum += weight;
  for (double& weight : weights) weight /= sum;
  return weights;
}

constexpr Partials kSinePartials = {1.0};
constexpr Partials kSoftPartials = {1.0, 0.3, 0.1, 0.04};
constexpr Partials kReedPartials = {1.0, 0.7, 0.55, 0.4, 0.3, 0.22, 0.15, 0.1};
constexpr Partials kOrganPartials = {1.0, 0.6, 0.3, 0.5, 0.0, 0.2, 0.0, 0.3};

constexpr std::array<Partials, kTimbres> MakeTimbres() {
  std::array<Partials, kTimbres> timbres{};
  timbres[KB_TONE_TIMBRE_SINE] = Normalised(kSinePartials);
  timbres[KB_TONE_TIMBRE_SOFT] = Normalised(kSoftPartials);
  timbres[KB_TONE_TIMBRE_REED] = Normalised(kReedPartials);
  timbres[KB_TONE_TIMBRE_ORGAN] = Normalised(kOrganPartials);
  return timbres;
}

constexpr std::array<Partials, kTimbres> kTimbreTable = MakeTimbres();

}  // namespace kitbag::tone

#endif  // KITBAG_TONE_TONE_TABLES_H
