#ifndef KITBAG_TONE_TONE_TABLES_H
#define KITBAG_TONE_TONE_TABLES_H

#include <array>
#include <cstdint>
#include <numbers>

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

constexpr double kMatchedRms = 0.1;
constexpr Partials kSinePartials = {kMatchedRms * std::numbers::sqrt2};
constexpr Partials kSoftPartials = {1.0, 0.3, 0.1, 0.04};
constexpr Partials kReedPartials = {1.0, 0.7, 0.55, 0.4, 0.3, 0.22, 0.15, 0.1};
constexpr Partials kOrganPartials = {1.0, 0.6, 0.3, 0.5, 0.0, 0.2, 0.0, 0.3};

// Unloaded recorded timbres sound these stand-ins; Pad never plays partials,
// so its row only keeps the table full.
constexpr Partials kPianoStandIn = kSoftPartials;
constexpr Partials kGuitarStandIn = kReedPartials;
constexpr Partials kStringsStandIn = kReedPartials;

constexpr std::array<int32_t, kTimbres> kSampled = KB_TONE_TIMBRE_SAMPLED;

constexpr bool IsSampled(int32_t timbre) {
  return timbre >= 0 && timbre < kTimbres && kSampled[timbre] != 0;
}

constexpr std::array<Partials, kTimbres> MakeTimbres() {
  std::array<Partials, kTimbres> timbres{};
  timbres[KB_TONE_TIMBRE_SINE] = kSinePartials;
  timbres[KB_TONE_TIMBRE_SOFT] = Normalised(kSoftPartials);
  timbres[KB_TONE_TIMBRE_REED] = Normalised(kReedPartials);
  timbres[KB_TONE_TIMBRE_ORGAN] = Normalised(kOrganPartials);
  timbres[KB_TONE_TIMBRE_PIANO] = Normalised(kPianoStandIn);
  timbres[KB_TONE_TIMBRE_PAD] = kSinePartials;
  timbres[KB_TONE_TIMBRE_GUITAR] = Normalised(kGuitarStandIn);
  timbres[KB_TONE_TIMBRE_STRINGS] = Normalised(kStringsStandIn);
  return timbres;
}

constexpr std::array<Partials, kTimbres> kTimbreTable = MakeTimbres();

struct Envelope {
  double attack_seconds;
  double decay_seconds;
  double sustain;
  double release_seconds;
};

constexpr Envelope kToneEnvelope = {0.015, 1.0, 1.0, 0.06};
constexpr Envelope kPianoEnvelope = {0.002, 1.0, 1.0, 0.3};
constexpr Envelope kPadEnvelope = {0.5, 0.3, 1.0, 0.8};
constexpr Envelope kGuitarEnvelope = {0.002, 1.0, 1.0, 0.25};
constexpr Envelope kStringsEnvelope = {0.05, 0.4, 0.9, 0.35};

constexpr std::array<Envelope, kTimbres> MakeEnvelopes() {
  std::array<Envelope, kTimbres> envelopes{};
  envelopes.fill(kToneEnvelope);
  envelopes[KB_TONE_TIMBRE_PIANO] = kPianoEnvelope;
  envelopes[KB_TONE_TIMBRE_PAD] = kPadEnvelope;
  envelopes[KB_TONE_TIMBRE_GUITAR] = kGuitarEnvelope;
  envelopes[KB_TONE_TIMBRE_STRINGS] = kStringsEnvelope;
  return envelopes;
}

constexpr std::array<Envelope, kTimbres> kEnvelopeTable = MakeEnvelopes();

}  // namespace kitbag::tone

#endif  // KITBAG_TONE_TONE_TABLES_H
