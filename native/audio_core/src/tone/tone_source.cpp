#include "tone/tone_source.h"

#include <algorithm>
#include <cmath>

namespace kitbag {

void ToneSources::Init(double sample_rate) {
  sample_rate_ = sample_rate;
  for (SamplePlayer& player : players_) player.Init(sample_rate);
  SetTimbre(KB_TONE_TIMBRE_SINE);
  Snap();
}

// A timbre whose recordings have not loaded sounds its additive placeholder.
ToneSources::Kind ToneSources::KindOf(int32_t timbre) const {
  if (timbre == KB_TONE_TIMBRE_PAD) return Kind::kPad;
  return banks_[timbre] != nullptr ? Kind::kSample : Kind::kAdditive;
}

void ToneSources::UseBanks(const Banks& banks) {
  banks_ = banks;
  wanted_ = KindOf(timbre_);
}

void ToneSources::Strike(int32_t tone) {
  players_[tone].Strike();
}

void ToneSources::StrikeAll() {
  for (SamplePlayer& player : players_) player.Strike();
}

bool ToneSources::AdditiveAudible() const {
  return kind_ == Kind::kAdditive ||
         (blend_ < 1.0 && fading_ == Kind::kAdditive);
}

void ToneSources::SetTimbre(int32_t timbre) {
  timbre_ = timbre;
  wanted_ = KindOf(timbre);
  partials_.Retarget(tone::kTimbreTable[timbre]);
  if (!AdditiveAudible()) partials_.Finish();
}

void ToneSources::Snap() {
  partials_.Finish();
  kind_ = wanted_;
  blend_ = 1.0;
  StrikeAll();
}

void ToneSources::Tune(int32_t tone, double hz) {
  increment_[tone] = hz / sample_rate_;
  const double below_nyquist = std::floor(sample_rate_ / 2.0 / hz);
  partial_limit_[tone] = static_cast<int32_t>(
      std::clamp(below_nyquist, 0.0, static_cast<double>(tone::kPartials))
  );
  pads_[tone].Tune(hz, sample_rate_);
  players_[tone].Tune(hz);
}

void ToneSources::Step(double ramp_step) {
  partials_.Step(ramp_step);
  if (blend_ < 1.0) {
    blend_ = std::min(1.0, blend_ + ramp_step);
  } else if (wanted_ != kind_) {
    fading_ = kind_;
    kind_ = wanted_;
    blend_ = 0.0;
    if (kind_ == Kind::kSample) StrikeAll();
  }
}

double ToneSources::Sample(int32_t tone) {
  if (blend_ >= 1.0) return Render(kind_, tone);
  return Render(fading_, tone) * (1.0 - blend_) + Render(kind_, tone) * blend_;
}

double ToneSources::Render(Kind kind, int32_t tone) {
  switch (kind) {
    case Kind::kPad:
      return pads_[tone].Next();
    case Kind::kSample:
      return players_[tone].Next(banks_[timbre_]);
    case Kind::kAdditive:
      return Additive(tone);
  }
  return 0.0;
}

double ToneSources::Additive(int32_t tone) {
  const double sum =
      HarmonicSum(phase_[tone], partials_.now.data(), partial_limit_[tone]);
  phase_[tone] += increment_[tone];
  if (phase_[tone] >= 1.0) phase_[tone] -= 1.0;
  return sum;
}

}  // namespace kitbag
